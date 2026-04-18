'use server'
import prisma from '@lib/prisma'

import {getGenbaScheduleStatus} from 'src/non-common/(chains)/getGenbaScheduleStatus/getGenbaScheduleStatus'
import {GenbaDayProps} from 'src/non-common/(chains)/getGenbaScheduleStatus/chain_sohken_genbaDayUpdateChain'
import {calculateNinkuBySql, calculateNinkuBySqlBatch} from 'src/lib/server-actions/sohken/calculateNinkuBySql'
import {formatDate} from '@class/Days/date-utils/formatters'
import {act} from 'react'

/**
 * calcGenbaDayStatusBatch - 複数genbaIdに対応したバッチ版
 *
 * 1回のSQLと1回のPrismaクエリで複数現場のデータを取得・計算します。
 * N+1問題を解消するためのバッチ処理版です。
 *
 * @param genbaIds - 対象の現場IDリスト
 * @param filterDateFrom - Prismaクエリの日付フィルタ開始日（オプション）
 * @param filterDateTo - Prismaクエリの日付フィルタ終了日（オプション）
 *
 * 注意: 人工計算は累積計算のため、SQLは常に全日程を取得します。
 * 日付フィルタはPrismaクエリ（深いinclude）のみに適用されます。
 */
export const calcGenbaDayStatusBatch = async ({
  genbaIds,
  filterDateFrom,
  filterDateTo,
}: {
  genbaIds: number[]
  filterDateFrom?: Date
  filterDateTo?: Date
}) => {
  if (genbaIds.length === 0) return []

  // 1回のSQLで全genbaIdの計算データを取得（累積計算のため全日程必須）
  const calculatedData = await calculateNinkuBySqlBatch({genbaIds})

  // 1回のPrismaクエリでGenbaDayを取得（日付フィルタ適用可）
  const allGenbaDay = await prisma.genbaDay.findMany({
    where: {
      genbaId: {in: genbaIds},
      ...(filterDateFrom &&
        filterDateTo && {
          date: {gte: filterDateFrom, lte: filterDateTo},
        }),
    },
    include: {
      Genba: {
        include: {
          GenbaDay: {
            include: {
              GenbaDayTaskMidTable: {
                orderBy: {sortOrder: 'asc'},
                include: {GenbaTask: {}},
              },
            },
            orderBy: {date: 'asc'},
          },
        },
      },
      GenbaDayShift: {
        include: {GenbaDay: {}, User: {include: {SohkenCar: {}}}},
      },
      GenbaDaySoukenCar: {include: {SohkenCar: {}}},
      GenbaDayTaskMidTable: {
        orderBy: {sortOrder: 'asc'},
        include: {GenbaTask: {}},
      },
    },
    orderBy: [{genbaId: 'asc'}, {date: 'asc'}],
  })

  // 計算結果をマージ
  const result = allGenbaDay.map(gd => {
    const calcData = calculatedData.find(cd => cd.genba_day_id === gd.id)
    const {status} = getGenbaScheduleStatus({GenbaDay: gd as GenbaDayProps})

    // activeの計算: isLastFullfilledDayより後の日は非アクティブ
    // 注意: calculatedDataは全日程を含むため、日付フィルタの影響を受けない
    // 注意: DBの値（gd.active）は使用しない。計算結果で常に上書きする。
    let active = true
    if (calcData?.is_last_fullfilled_day) {
      active = true
    } else if (calcData) {
      // 同じタスクセットで最後に充足した日より後か確認
      // calculatedDataから同じgenbaIdかつ同じタスクセットを検索
      const gdTaskIds = (calcData.task_details || []).map((t: any) => t.taskId).sort((a: number, b: number) => a - b)
      const gdTaskIdsStr = JSON.stringify(gdTaskIds)

      // 同じgenbaId、同じタスクセットで最後に充足した日を検索
      const lastFullfilledCalcData = calculatedData.find(cd => {
        if (cd.genba_id !== gd.genbaId) return false
        if (!cd.is_last_fullfilled_day) return false

        const cdTaskIds = (cd.task_details || []).map((t: any) => t.taskId).sort((a: number, b: number) => a - b)
        return JSON.stringify(cdTaskIds) === gdTaskIdsStr
      })

      if (lastFullfilledCalcData) {
        const lastFullfilledDate = new Date(lastFullfilledCalcData.date)
        if (gd.date.getTime() > lastFullfilledDate.getTime()) {
          active = false
        }
      }
    }

    return {
      ...gd,
      allRequiredNinku: calcData?.total_required_ninku || 0,
      allAssignedNinkuTillThisDay: calcData?.total_assigned_ninku || 0,
      totalOverNinku: calcData?.total_over_ninku || 0,
      ninkuFullfilled: calcData?.ninku_fullfilled || false,
      isLastFullfilledDay: calcData?.is_last_fullfilled_day || false,
      taskDetails: calcData?.task_details || [],
      status,
      active,
    }
  })

  return result
}

/**
 * calcGenbaDayStatus - 単一genbaId版（既存互換性のため）
 * @deprecated バッチ版 calcGenbaDayStatusBatch の使用を推奨
 */
export const calcGenbaDayStatus = async ({genbaId}) => {
  // 生SQLで計算
  const calculatedData = await calculateNinkuBySql({genbaId})

  // GenbaDayの詳細情報を取得（計算データは含まない）
  const allGenbaDay = await prisma.genbaDay.findMany({
    where: {genbaId: genbaId},
    include: {
      Genba: {
        include: {
          GenbaDay: {
            include: {
              GenbaDayTaskMidTable: {
                orderBy: {sortOrder: 'asc'},
                include: {GenbaTask: {}},
              },
            },
            orderBy: {date: 'asc'},
          },
        },
      },
      GenbaDayShift: {
        include: {GenbaDay: {}, User: {include: {SohkenCar: {}}}},
      },
      GenbaDaySoukenCar: {include: {SohkenCar: {}}},
      GenbaDayTaskMidTable: {
        orderBy: {sortOrder: 'asc'},
        include: {GenbaTask: {}},
      },
    },
    orderBy: {date: 'asc'},
  })

  // 計算結果をマージ
  const result = allGenbaDay.map(gd => {
    const calcData = calculatedData.find(cd => cd.genba_day_id === gd.id)
    const {status} = getGenbaScheduleStatus({GenbaDay: gd as GenbaDayProps})

    // activeの計算: isLastFullfilledDayより後の日は非アクティブ
    // 注意: DBの値（gd.active）は使用しない。計算結果で常に上書きする。
    let active = true
    if (calcData?.is_last_fullfilled_day) {
      active = true
    } else {
      // 同じタスクセットで最後に充足した日より後か確認
      const sameTaskSetDays = allGenbaDay.filter(otherGd => {
        const otherCalcData = calculatedData.find(cd => cd.genba_day_id === otherGd.id)
        if (!otherCalcData || !calcData) return false

        // タスクセットが一致するか確認
        const gdTaskIds = gd.GenbaDayTaskMidTable.map(m => m.genbaTaskId).sort()
        const otherGdTaskIds = otherGd.GenbaDayTaskMidTable.map(m => m.genbaTaskId).sort()
        return JSON.stringify(gdTaskIds) === JSON.stringify(otherGdTaskIds)
      })

      const lastFullfilledDay = sameTaskSetDays.find(d => {
        const dCalcData = calculatedData.find(cd => cd.genba_day_id === d.id)
        return dCalcData?.is_last_fullfilled_day === true
      })

      if (lastFullfilledDay && gd.date.getTime() > lastFullfilledDay.date.getTime()) {
        active = false
      }
    }

    return {
      ...gd,
      allRequiredNinku: calcData?.total_required_ninku || 0,
      allAssignedNinkuTillThisDay: calcData?.total_assigned_ninku || 0,
      totalOverNinku: calcData?.total_over_ninku || 0,
      ninkuFullfilled: calcData?.ninku_fullfilled || false,
      isLastFullfilledDay: calcData?.is_last_fullfilled_day || false,
      taskDetails: calcData?.task_details || [],
      status,
      active,
    }
  })

  return result
}
