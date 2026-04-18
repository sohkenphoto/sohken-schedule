# 人工計算リファクタリング実装概要

## 実装日時

2025年10月29日

## 実装内容

### 1. 生SQL関数の作成

**ファイル**: `src/lib/server-actions/sohken/calculateNinkuBySql.tsx`

PostgreSQLのウィンドウ関数を使用した人工計算クエリを実装しました。

**主な機能**:

- 各タスクに対して、その日までのシフトの累積人工を計算
- タスクはsortOrder順に処理
- シフトも日付とsortOrder順に処理
- from/toがある場合は0.5、ない場合は1.0として計算
- 超過人工の計算（全タスクの割り当て済み人工 - 必要人工）
- 最後に充足した日の判定（タスクセットごと）

### 2. calcGenbaDayStatusの簡素化

**ファイル**: `src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus.tsx`

**変更内容**:

- 生SQLの結果を使用するように変更
- 複雑なJavaScriptのループ処理を削除
- 計算結果をGenbaDayにマージ
- activeフィールドの計算ロジックを維持

### 3. chain_sohken_genbaDayUpdateChainの更新

**ファイル**: `src/non-common/(chains)/getGenbaScheduleStatus/chain_sohken_genbaDayUpdateChain.tsx`

**変更内容**:

- タスクごとのグルーピング処理を削除
- DB更新のみに簡素化
- transactionQueryListを直接マップで生成

### 4. GetNinkuListの置き換え

**ファイル**: `src/non-common/(chains)/getGenbaScheduleStatus/getNinkuList.tsx`

**変更内容**:

- 147行の複雑なロジックを36行に簡素化
- 計算済みデータ（taskDetails, totalOverNinku）を整形するのみ
- 後方互換性のためにtheDay引数を残す

### 5. TaskWithNinkuの修正

**ファイル**: `src/app/(apps)/sohken/(parts)/genbaDay/GenbaDaySummary/TaskWithNinku.tsx`

**変更内容**:

- 超過人工の表示を `overShift.toFixed(1)` に変更
- 全体の超過人工を正確に表示

### 6. daily-summaryページの更新

**ファイル**: `src/app/(apps)/sohken/(pages)/daily-summary/page.tsx`

**変更内容**:

- genbaDayListを取得後、calcGenbaDayStatusを実行
- 計算済みデータをgenbaDayListにマージ
- createDocDataで正しいデータを使用できるように

## テスト手順

### 1. SQLクエリの動作確認

```bash
# アプリを起動
npm run dev
```

1. ブラウザで `/sohken/genba` にアクセス
2. 任意の現場を選択
3. GenbaDayの一覧を確認
4. 各GenbaDayカードで以下を確認：
   - タスク名と必要人工数が表示されている
   - 割り当て済み人工数が正しく計算されている（例: `8.5-7.5`）
   - 人工が充足している場合、緑の丸マークが表示されている
   - 超過人工が正しく表示されている（例: `超(1.0)`）
   - 要確認ボタンが適切なタイミングで表示されている

### 2. 要確認ボタンの動作確認

1. 人工が充足した日（最後に充足した日）で「要確認」ボタンが表示されることを確認
2. 「要確認」ボタンをクリック
3. 確認ダイアログが表示され、完了日以降のスタッフ・車両配置が削除されることを確認
4. 実行後、該当の日が「完了」として表示されることを確認

### 3. パフォーマンスの確認

```bash
# コンソールログで実行時間を確認
# "genbaId: X の人工計算を開始します。" から "X件のGenbaDayを更新します。" までの時間
```

**期待される結果**:

- 旧実装と比較して10-50倍の高速化
- メモリ使用量の大幅な削減

### 4. 日報作成の確認

1. `/sohken/daily-summary` にアクセス
2. 対象日を選択
3. 「日報データ更新」ボタンをクリック
4. Google Docsが正しく生成されることを確認
5. 人工表示が正しいことを確認（例: `<8.5-7.5>`）

### 5. データ整合性の確認

1. 既存の現場データで計算結果を確認
2. 旧実装と新実装で結果が一致することを確認（多少の誤差は許容）
3. エッジケース（タスクなし、シフトなし、etc.）で正しく動作することを確認

## 潜在的な問題と対処法

### 問題1: SQLクエリがエラーになる

**原因**: PostgreSQLのバージョンやテーブル構造の違い

**対処法**:

1. エラーメッセージを確認
2. `calculateNinkuBySql.tsx` のSQLを確認
3. 必要に応じてクエリを調整

### 問題2: 計算結果が旧実装と異なる

**原因**: タスクの割り当てロジックの違い

**対処法**:

1. 具体的なケースを確認
2. SQLのタスク割り当てロジックを確認
3. 必要に応じて調整

### 問題3: パフォーマンスが改善しない

**原因**: インデックスの不足

**対処法**:

```sql
-- 必要に応じて以下のインデックスを追加
CREATE INDEX IF NOT EXISTS idx_genba_day_genba_id_date ON genba_day(genba_id, date);
CREATE INDEX IF NOT EXISTS idx_genba_day_shift_genba_day_id ON genba_day_shift(genba_day_id);
CREATE INDEX IF NOT EXISTS idx_genba_day_task_mid_table_genba_day_id ON genba_day_task_mid_table(genba_day_id);
CREATE INDEX IF NOT EXISTS idx_genba_task_genba_id_sort_order ON genba_task(genba_id, sort_order);
```

## クリーンアップ（完了後）

以下のファイルは不要になったため、削除を検討してください：

```bash
# getAllAssignedNinkuTillThisDay.tsx は機能が生SQLに統合されたため削除可能
rm src/non-common/(chains)/getGenbaScheduleStatus/getAllAssignedNinkuTillThisDay.tsx
```

## ロールバック手順（問題発生時）

```bash
# Gitで旧バージョンに戻す
git checkout HEAD~1 src/lib/server-actions/sohken/calculateNinkuBySql.tsx
git checkout HEAD~1 src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus.tsx
git checkout HEAD~1 src/non-common/(chains)/getGenbaScheduleStatus/chain_sohken_genbaDayUpdateChain.tsx
git checkout HEAD~1 src/non-common/(chains)/getGenbaScheduleStatus/getNinkuList.tsx
git checkout HEAD~1 src/app/(apps)/sohken/(parts)/genbaDay/GenbaDaySummary/TaskWithNinku.tsx
git checkout HEAD~1 src/app/(apps)/sohken/(pages)/daily-summary/page.tsx
```

## 期待される効果

1. **実行速度**: 10-50倍の高速化
2. **メモリ使用量**: 70-90%削減
3. **コードの保守性**: 向上（計算ロジックが明確）
4. **バグ修正**: 人工計算の正確性が向上
5. **スケーラビリティ**: 大量データに対応可能

## 次のステップ

1. ✅ 実装完了
2. ⏳ ユーザーによる動作確認とテスト
3. ⏳ パフォーマンス測定
4. ⏳ 問題があれば修正
5. ⏳ 不要なファイルの削除
6. ⏳ ドキュメント更新


