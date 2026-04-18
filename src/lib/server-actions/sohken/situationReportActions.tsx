'use server'

import {doStandardPrisma} from '@lib/server-actions/common-server-actions/doStandardPrisma/doStandardPrisma'
import {toUtc} from '@class/Days/date-utils/calculations'

type RemainingWork = {
  content: string
  color: string
}

type SituationReportData = {
  userId: number
  genbaId: number
  date: Date | string
  projectName?: string
  genbaName?: string
  endTime?: string
  companyArrival?: string
  progress?: string
  remainingWorks?: RemainingWork[]
}

// 現場状況報告を取得
export async function getSituationReports(userId: number, date: Date | string) {
  try {
    const dateUtc = typeof date === 'string' ? toUtc(date) : date

    const {result} = await doStandardPrisma('genbaSituationReport', 'findMany', {
      where: {
        userId,
        date: dateUtc,
      },
      include: {
        RemainingWork: {
          orderBy: {sortOrder: 'asc'},
        },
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
          },
        },
      },
      orderBy: {createdAt: 'desc'},
    })

    return {success: true, data: result}
  } catch (error) {
    console.error('報告データ取得エラー:', error)
    return {success: false, error: 'データの取得に失敗しました'}
  }
}

// 現場状況報告を作成または更新
export async function upsertSituationReport(data: SituationReportData) {
  try {
    const {userId, genbaId, date, projectName, genbaName, endTime, companyArrival, remainingWorks, progress} = data
    const dateUtc = typeof date === 'string' ? toUtc(date) : date

    // 既存の報告を確認
    const {result: existingReport} = await doStandardPrisma('genbaSituationReport', 'findFirst', {
      where: {
        userId,
        genbaId,
        date: dateUtc,
      },
    })

    let reportResult

    if (existingReport) {
      // 既存の残工事を削除
      await doStandardPrisma('remainingWork', 'deleteMany', {
        where: {genbaSituationReportId: existingReport.id},
      })

      // 報告を更新
      reportResult = await doStandardPrisma('genbaSituationReport', 'update', {
        where: {id: existingReport.id},
        data: {
          projectName,
          genbaName,
          endTime,
          progress,
          companyArrival,
          RemainingWork: {
            create:
              remainingWorks?.map((work, index) => ({
                content: work.content,
                color: work.color,
                sortOrder: index,
              })) || [],
          },
        },
        include: {
          RemainingWork: {
            orderBy: {sortOrder: 'asc'},
          },
        },
      })
    } else {
      // 新規作成
      reportResult = await doStandardPrisma('genbaSituationReport', 'create', {
        data: {
          userId,
          genbaId,
          date: dateUtc,
          projectName,
          genbaName,
          endTime,
          companyArrival,
          RemainingWork: {
            create:
              remainingWorks?.map((work, index) => ({
                content: work.content,
                color: work.color,
                sortOrder: index,
              })) || [],
          },
        },
        include: {
          RemainingWork: {
            orderBy: {sortOrder: 'asc'},
          },
        },
      })
    }

    return {success: true, data: reportResult.result}
  } catch (error) {
    console.error('報告保存エラー:', error)
    return {success: false, error: '報告の保存に失敗しました'}
  }
}

// 現場状況報告を削除
export async function deleteSituationReport(userId: number, genbaId: number, date: Date | string) {
  try {
    const dateUtc = typeof date === 'string' ? toUtc(date) : date

    const {result} = await doStandardPrisma('genbaSituationReport', 'deleteMany', {
      where: {
        userId,
        genbaId,
        date: dateUtc,
      },
    })

    return {success: true, data: result}
  } catch (error) {
    console.error('報告削除エラー:', error)
    return {success: false, error: '報告の削除に失敗しました'}
  }
}
