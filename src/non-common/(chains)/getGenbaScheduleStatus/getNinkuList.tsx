import {GenbaDayTaskMidTable, GenbaTask} from '@prisma/client'

/**
 * GetNinkuList - 人工データを整形する関数
 *
 * 優先順位:
 * 1. calcGenbaDayStatusによって計算されたデータ（taskDetails, totalOverNinku）を使用
 * 2. 上記がない場合は、allRequiredNinkuとallAssignedNinkuTillThisDayから計算
 * 3. どちらもない場合は、0を返す
 */
export const GetNinkuList = ({
  GenbaDay,
  GenbaDayTaskMidTable,
}: {
  GenbaDay: any // 計算済みデータを含む可能性がある
  theDay?: Date // 後方互換性のために残すが使用しない
  GenbaDayTaskMidTable: (GenbaDayTaskMidTable & {GenbaTask: GenbaTask})[]
}) => {
  const result: Record<string, number> = {}
  let overShift = 0

  // ケース1: 詳細なtaskDetailsがある場合（SQLで計算済み）
  if (GenbaDay.taskDetails && Array.isArray(GenbaDay.taskDetails)) {
    GenbaDayTaskMidTable.forEach(mid => {
      const taskName = mid.GenbaTask.name
      if (taskName) {
        const taskDetail = GenbaDay.taskDetails?.find((td: any) => td.taskId === mid.genbaTaskId)
        result[taskName] = taskDetail?.assignedNinku || 0
      }
    })
    overShift = GenbaDay.totalOverNinku || 0
  }
  // ケース2: allAssignedNinkuTillThisDayがある場合（古い計算方法）
  else if (GenbaDay.allAssignedNinkuTillThisDay !== undefined || GenbaDay.allRequiredNinku !== undefined) {
    // タスクごとの割り当てを計算（簡易版）
    const totalRequired = GenbaDay.allRequiredNinku || 0
    const totalAssigned = GenbaDay.allAssignedNinkuTillThisDay || 0

    // タスクをsortOrder順にソート
    const sortedTasks = [...GenbaDayTaskMidTable].sort((a, b) => a.GenbaTask.sortOrder - b.GenbaTask.sortOrder)

    let remainingAssigned = totalAssigned

    sortedTasks.forEach(mid => {
      const taskName = mid.GenbaTask.name
      const requiredNinku = mid.GenbaTask.requiredNinku || 0

      if (taskName) {
        const assignedToThisTask = Math.min(remainingAssigned, requiredNinku)
        result[taskName] = assignedToThisTask
        remainingAssigned -= assignedToThisTask
      }
    })

    overShift = Math.max(totalAssigned - totalRequired, 0)
  }
  // ケース3: データがない場合は0を返す
  else {
    GenbaDayTaskMidTable.forEach(mid => {
      const taskName = mid.GenbaTask.name
      if (taskName) {
        result[taskName] = 0
      }
    })
  }

  // ninkuList は後方互換性のために空配列を返す（使用されていない）
  const ninkuList: number[] = []

  return {ninkuList, result, overShift}
}
