'use server'
import {sql} from '@class/SqlBuilder/SqlBuilder'
import {fetchRawSql} from '@class/Fields/lib/methods'

/**
 * calculateNinkuBySqlBatch - 複数genbaIdに対応したバッチ版人工計算
 *
 * 1回のSQLで複数現場のデータを取得し、JavaScriptで計算を行います。
 * N+1問題を解消するためのバッチ処理版です。
 */
export async function calculateNinkuBySqlBatch({genbaIds}: {genbaIds: number[]}) {
  if (genbaIds.length === 0) return []

  // genbaIdsをPostgreSQL配列リテラル形式に変換
  const genbaIdsArray = `ARRAY[${genbaIds.join(',')}]`

  // ステップ1: SQLで基本データを取得（複数genbaId対応）
  const sqlStr = sql`
    WITH genba_day_tasks AS (
      SELECT
        gd."id" as genba_day_id,
        gd."date",
        gd."genbaId" as genba_id,
        COALESCE(
          json_agg(
            json_build_object(
              'taskId', gt."id",
              'taskName', gt."name",
              'requiredNinku', gt."requiredNinku",
              'taskSortOrder', gt."sortOrder",
              'midSortOrder', gdtm."sortOrder"
            ) ORDER BY gt."sortOrder", gdtm."sortOrder", gt."id"
          ) FILTER (WHERE gt."id" IS NOT NULL),
          '[]'::json
        ) as tasks
      FROM "GenbaDay" gd
      LEFT JOIN "GenbaDayTaskMidTable" gdtm ON gd."id" = gdtm."genbaDayId"
      LEFT JOIN "GenbaTask" gt ON gdtm."genbaTaskId" = gt."id"
      WHERE gd."genbaId" = ANY(${genbaIdsArray})
      GROUP BY gd."id", gd."date", gd."genbaId"
    ),
    genba_day_shifts AS (
      SELECT
        gd."id" as genba_day_id,
        COALESCE(SUM(CASE
          WHEN gds."id" IS NULL THEN NULL
          WHEN (gds."from" IS NOT NULL AND gds."from" != '')
            OR (gds."to" IS NOT NULL AND gds."to" != '') THEN 0.5
          ELSE 1.0
        END), 0) as day_total_ninku
      FROM "GenbaDay" gd
      LEFT JOIN "GenbaDayShift" gds ON gds."genbaDayId" = gd."id"
      WHERE gd."genbaId" = ANY(${genbaIdsArray})
      GROUP BY gd."id"
    )
    SELECT
      gdt.genba_day_id,
      gdt.date,
      gdt.genba_id,
      gdt.tasks,
      COALESCE(gds.day_total_ninku, 0) as day_total_ninku
    FROM genba_day_tasks gdt
    LEFT JOIN genba_day_shifts gds ON gdt.genba_day_id = gds.genba_day_id
    ORDER BY gdt.genba_id, gdt.date
  `

  try {
    const result = await fetchRawSql({sql: sqlStr})
    const genbaDays = result.rows

    // ステップ2: genbaIdごとにグループ化して計算（タスク累積はgenbaId内で管理）
    const groupedByGenba = new Map<number, any[]>()
    genbaDays.forEach(day => {
      const genbaId = day.genba_id
      if (!groupedByGenba.has(genbaId)) {
        groupedByGenba.set(genbaId, [])
      }
      groupedByGenba.get(genbaId)!.push(day)
    })

    const allCalculatedData: any[] = []

    // 各genbaIdごとに累積計算を実行
    groupedByGenba.forEach((days, genbaId) => {
      const taskCumulativeMap = new Map<number, number>() // task_id -> 累積割り当て人工

      const calculatedData = days.map(day => {
        const {genba_day_id, date, genba_id, tasks, day_total_ninku} = day
        const taskList = tasks || []

        let remainingNinku = day_total_ninku
        const taskDetails: any[] = []
        let totalRequired = 0
        let totalAssigned = 0

        taskList.forEach(task => {
          const {taskId, taskName, requiredNinku, taskSortOrder} = task
          const cumulativeBefore = taskCumulativeMap.get(taskId) || 0
          const taskNeedsToday = Math.max(requiredNinku - cumulativeBefore, 0)

          const assignedToday = Math.min(remainingNinku, taskNeedsToday)
          const cumulativeAssigned = cumulativeBefore + assignedToday

          taskCumulativeMap.set(taskId, cumulativeAssigned)
          remainingNinku -= assignedToday

          taskDetails.push({
            taskId,
            taskName,
            requiredNinku,
            assignedNinku: cumulativeAssigned,
          })

          totalRequired += requiredNinku
          totalAssigned += assignedToday
        })

        const totalOverNinku = remainingNinku
        const allTasksFulfilled = taskDetails.every(t => t.assignedNinku >= t.requiredNinku)
        const ninkuFullfilled = allTasksFulfilled && totalRequired > 0

        return {
          genba_id,
          genba_day_id,
          date,
          total_required_ninku: totalRequired,
          total_assigned_ninku: totalAssigned,
          total_over_ninku: totalOverNinku,
          ninku_fullfilled: ninkuFullfilled,
          is_last_fullfilled_day: false,
          task_details: taskDetails,
        }
      })

      // is_last_fullfilled_dayを設定
      const taskSetMap = new Map<string, number>()
      calculatedData.forEach(day => {
        const taskSet = day.task_details
          .map(t => t.taskId)
          .sort((a, b) => a - b)
          .join(',')
        const allFulfilled = day.task_details.every(t => t.assignedNinku >= t.requiredNinku)
        if (allFulfilled && taskSet && !taskSetMap.has(taskSet)) {
          taskSetMap.set(taskSet, day.genba_day_id)
        }
      })

      calculatedData.forEach(day => {
        const taskSet = day.task_details
          .map(t => t.taskId)
          .sort((a, b) => a - b)
          .join(',')
        const lastFullfilledId = taskSetMap.get(taskSet)
        day.is_last_fullfilled_day = day.genba_day_id === lastFullfilledId
      })

      allCalculatedData.push(...calculatedData)
    })

    return allCalculatedData
  } catch (error) {
    console.error('calculateNinkuBySqlBatch error:', error)
    throw error
  }
}

/**
 * calculateNinkuBySql - JavaScript + SQLハイブリッドで人工計算を行う（単一genbaId版）
 *
 * SQLでは複雑な自己参照計算が困難なため、基本データの取得のみSQLで行い、
 * タスクの優先順位に基づく割り当て計算はJavaScriptで行います。
 *
 * @deprecated バッチ版 calculateNinkuBySqlBatch の使用を推奨
 */
export async function calculateNinkuBySql({genbaId}: {genbaId: number}) {
  // バッチ版を使用して単一genbaIdを処理
  const results = await calculateNinkuBySqlBatch({genbaIds: [genbaId]})
  return results.filter(r => r.genba_id === genbaId)
}
