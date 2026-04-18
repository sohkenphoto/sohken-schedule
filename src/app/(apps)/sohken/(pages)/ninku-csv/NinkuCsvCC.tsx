'use client'

import React, {useState} from 'react'
import {C_Stack, R_Stack, FitMargin} from '@components/styles/common-components/common-components'
import {Paper} from '@components/styles/common-components/paper'
import {Head2} from '@components/styles/common-components/heading'
import {Button} from '@components/styles/common-components/Button'
import {exportNinkuCSV} from 'src/lib/server-actions/sohken/exportNinkuCSV'

export default function NinkuCsvCC() {
  const currentDate = new Date()
  // デフォルトは今月の1日から月末まで
  const defaultFromDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
  const defaultToDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)

  const formatDateForInput = (date: Date) => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const [fromDate, setFromDate] = useState(formatDateForInput(defaultFromDate))
  const [toDate, setToDate] = useState(formatDateForInput(defaultToDate))
  const [isExporting, setIsExporting] = useState(false)

  const handleExportCSV = async () => {
    try {
      setIsExporting(true)
      const result = await exportNinkuCSV(fromDate, toDate)

      if (result.success) {
        // CSVファイルをダウンロード（Excel対応のためUTF-8 BOM付き）
        const csvData = result.data || ''
        // UTF-8 BOMを確実に含めるため、TextEncoderを使用
        const bom = new Uint8Array([0xef, 0xbb, 0xbf]) // UTF-8 BOM
        const encoder = new TextEncoder()
        const csvBytes = encoder.encode(csvData.replace(/^\uFEFF/, '')) // 既存のBOMを削除してからエンコード
        const blob = new Blob([bom, csvBytes], {
          type: 'text/csv;charset=utf-8;',
        })
        const link = document.createElement('a')
        const url = URL.createObjectURL(blob)
        link.setAttribute('href', url)
        link.setAttribute('download', result.filename || '')
        link.style.visibility = 'hidden'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      } else {
        alert(result.error || 'CSV出力に失敗しました')
      }
    } catch (error) {
      console.error('CSV出力エラー:', error)
      alert('CSV出力に失敗しました')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <FitMargin className="bg-background pt-4">
      <C_Stack className="gap-6 max-w-4xl mx-auto p-4">
        <Head2>スタッフ別CSV出力</Head2>

        <Paper className="p-6">
          <C_Stack className="gap-6">
            {/* 説明 */}
            <div className="text-sm text-gray-600">
              <p>期間を指定して、スタッフ別CSVデータをダウンロードできます。</p>
            </div>

            {/* 期間選択 */}
            <div>
              <R_Stack className="gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">開始日</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={e => setFromDate(e.target.value)}
                    className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">終了日</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={e => setToDate(e.target.value)}
                    className="block w-48 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 px-3 py-2"
                  />
                </div>
              </R_Stack>
            </div>

            {/* 出力ボタン */}
            <div>
              <Button onClick={handleExportCSV} disabled={isExporting} color="blue" size="lg">
                {isExporting ? 'CSV出力中...' : 'CSVを出力'}
              </Button>
            </div>

            {/* 注意事項 */}
            <div className="text-xs text-gray-500 border-t pt-4">
              <p className="font-medium mb-2">注意事項：</p>
              <ul className="list-disc list-inside space-y-1">
                <li>人工は「いつから」「いつまで」が入っている場合は0.5、それ以外は1として計算されます</li>

                <li>データは案件コード、日付、従業員コードの順にソートされています</li>
              </ul>
            </div>
          </C_Stack>
        </Paper>
      </C_Stack>
    </FitMargin>
  )
}
