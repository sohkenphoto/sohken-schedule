'use server'

import {doTransaction, transactionQuery} from '@lib/server-actions/common-server-actions/doTransaction/doTransaction'
import {calcGenbaDayStatusBatch} from 'src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus'

export type genbaStatusType = '完了' | '不要' | '済' | '未完了'

export type GenbaDayProps = {
  id: any
  Genba: {
    GenbaDay: Array<{
      GenbaDayTaskMidTable: Array<{genbaTaskId: number}>
      finished: boolean
      date: Date
    }>
  }
  status: genbaStatusType
  GenbaDayTaskMidTable: Array<{genbaTaskId: number}>
  date: Date
  finished: boolean
}
export type groupByTaskType = {[key: string]: ({taskName: string} & GenbaDayProps)[]}

/**
 * chain_sohken_genbaDayUpdateChain - 現場日程のステータスを再計算してDBを更新する
 *
 * @param genbaId - 対象の現場ID
 * @param genbaDayId - （オプション）特定の日程IDのみを更新する場合に指定
 *
 * genbaDayIdを指定すると、その日程のみをDB更新します（計算は全日程で行います）。
 * 注意: 人工計算は累積計算のため、genbaDayIdより後の日程の累積値も変わる可能性があります。
 * 確実に全体を更新する場合はgenbaDayIdを省略してください。
 */
export const chain_sohken_genbaDayUpdateChain = async ({genbaId, genbaDayId}: {genbaId: number; genbaDayId?: number}) => {
  // バッチ版を使用して計算（全日程の計算が必要）
  const allGenbaDay = await calcGenbaDayStatusBatch({genbaIds: [genbaId]})

  // genbaDayIdが指定されている場合は、その日程のみを更新対象にする
  const targetDays = genbaDayId ? allGenbaDay.filter(gd => gd.id === genbaDayId) : allGenbaDay

  const transactionQueryList: transactionQuery[] = targetDays.map(gd => ({
    model: `genbaDay`,
    method: `update`,
    queryObject: {
      where: {id: gd.id},
      data: {
        isLastFullfilledDay: gd.isLastFullfilledDay,
        status: gd.status,
        active: gd.active,
        ninkuFullfilled: gd.ninkuFullfilled,
        allAssignedNinkuTillThisDay: Math.round(gd.allAssignedNinkuTillThisDay),
        allRequiredNinku: Math.round(gd.allRequiredNinku),
      },
    },
  }))

  const res = await doTransaction({transactionQueryList})
  return res
}
