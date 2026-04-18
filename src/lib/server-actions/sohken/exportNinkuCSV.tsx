'use server'

import {doStandardPrisma} from '@lib/server-actions/common-server-actions/doStandardPrisma/doStandardPrisma'
import {formatDate} from '@class/Days/date-utils/formatters'

export async function exportNinkuCSV(fromDate: string, toDate: string) {
  try {
    // 日付文字列をDateオブジェクトに変換
    const startDate = new Date(fromDate)
    startDate.setHours(0, 0, 0, 0)
    const endDate = new Date(toDate)
    endDate.setHours(23, 59, 59, 999)

    // 指定期間のGenbaDayShiftデータを取得
    // GenbaDayのdateを使ってフィルタリング
    const {result: shifts} = await doStandardPrisma('genbaDayShift', 'findMany', {
      where: {
        GenbaDay: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
      include: {
        User: {
          select: {
            code: true,
            name: true,
          },
        },
        Genba: {
          select: {
            code: true,
            name: true,
          },
        },
        GenbaDay: {
          select: {
            date: true,
          },
        },
      },
      orderBy: [{Genba: {code: 'asc'}}, {GenbaDay: {date: 'asc'}}, {User: {code: 'asc'}}],
    })

    // CSVヘッダー
    const headers = ['従業員コード', '氏名', '日付', '案件コード', '案件名', '人工']

    // CSVデータ
    const csvData = shifts.map(shift => {
      // 人工計算ロジック：「いつから」「いつまで」が入っている場合は0.5、それ以外は1
      const ninku = shift.from || shift.to ? 0.5 : 1

      // GenbaDayのdateを使用（GenbaDayShift.dateがnullの場合に備える）
      const shiftDate = shift.GenbaDay?.date || shift.date

      return [
        shift.User.code || '',
        shift.User.name || '',
        shiftDate ? formatDate(shiftDate, 'YYYY/MM/DD') : '',
        shift.Genba.code || '',
        shift.Genba.name || '',
        ninku.toString(),
      ]
    })

    // CSV文字列を生成
    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    // BOMを追加（Excel対応）
    const bom = '\uFEFF'
    const csvWithBom = bom + csvContent

    return {
      success: true,
      data: csvWithBom,
      filename: `スタッフ別CSV_${formatDate(startDate, 'YYYY-MM-DD')}_${formatDate(endDate, 'YYYY-MM-DD')}.csv`,
    }
  } catch (error) {
    console.error('CSV出力エラー:', error)
    return {success: false, error: 'CSV出力に失敗しました'}
  }
}



