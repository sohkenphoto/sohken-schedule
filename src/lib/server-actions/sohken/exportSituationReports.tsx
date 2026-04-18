'use server'

import {doStandardPrisma} from '@lib/server-actions/common-server-actions/doStandardPrisma/doStandardPrisma'
import {formatDate} from '@class/Days/date-utils/formatters'
import {toUtc} from '@class/Days/date-utils/calculations'

export async function exportSituationReportsCSV(date: Date | string) {
  try {
    const dateUtc = typeof date === 'string' ? toUtc(date) : date

    const {result: situationReports} = await doStandardPrisma('genbaSituationReport', 'findMany', {
      where: {
        date: dateUtc,
      },
      include: {
        User: {
          select: {
            id: true,
            name: true,
          },
        },
        Genba: {
          select: {
            id: true,
            name: true,
            construction: true,
            PrefCity: {
              select: {
                pref: true,
                city: true,
              },
            },
          },
        },
        RemainingWork: {
          orderBy: {sortOrder: 'asc'},
        },
      },
      orderBy: {createdAt: 'desc'},
    })

    // CSVヘッダー
    const headers = [
      '報告日',
      '現場名',
      '建築種別',
      '都道府県',
      '市区町村',
      '報告者',
      '案件名',
      '終了時間',
      '会社到着時間',
      '進捗',
      '残工事数',
      '残工事詳細',
      '作成日時',
      '更新日時',
    ]

    // CSVデータ
    const csvData = situationReports.map(report => [
      formatDate(dateUtc, 'YYYY-MM-DD'),
      report.Genba.name || '',
      report.Genba.construction || '',
      report.Genba.PrefCity?.pref || '',
      report.Genba.PrefCity?.city || '',
      report.User.name || '',
      report.projectName || '',
      report.endTime || '',
      report.companyArrival || '',
      report.progress || '',
      report.RemainingWork.length.toString(),
      report.RemainingWork.map(work => `[${work.color}] ${work.content}`).join(' / '),
      formatDate(new Date(report.createdAt), 'YYYY-MM-DD HH:mm:ss'),
      formatDate(new Date(report.updatedAt), 'YYYY-MM-DD HH:mm:ss'),
    ])

    // CSV文字列を生成
    const csvContent = [headers, ...csvData].map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')

    // BOMを追加（Excel対応）
    const bom = '\uFEFF'
    const csvWithBom = bom + csvContent

    return {
      success: true,
      data: csvWithBom,
      filename: `現場状況報告_${formatDate(dateUtc, 'YYYY-MM-DD')}.csv`,
    }
  } catch (error) {
    console.error('CSV出力エラー:', error)
    return {success: false, error: 'CSV出力に失敗しました'}
  }
}
