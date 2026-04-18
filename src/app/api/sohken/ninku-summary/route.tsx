import {NextRequest, NextResponse} from 'next/server'
import prisma from '@lib/prisma'
import {toUtc} from '@class/Days/date-utils/calculations'
import {formatDate} from '@class/Days/date-utils/formatters'

export async function GET(request: NextRequest) {
  try {
    const {searchParams} = new URL(request.url)
    const fromDate = searchParams.get('from')
    const toDate = searchParams.get('to')
    const genbaId = searchParams.get('genbaId')

    // デフォルトの期間設定（過去30日間）
    const defaultFrom = new Date()
    defaultFrom.setDate(defaultFrom.getDate() - 30)

    const from = fromDate ? toUtc(fromDate) : defaultFrom
    const to = toDate ? toUtc(toDate) : new Date()

    // 現場フィルター条件
    const genbaFilter = genbaId ? {id: parseInt(genbaId)} : {}

    // 現場ごとの人工集計データを取得
    const genbaDays = await prisma.genbaDay.findMany({
      where: {
        date: {
          gte: from,
          lte: to,
        },
        Genba: genbaFilter,
        OR: [{status: {not: '不要'}}, {status: null}],
      },
      include: {
        Genba: {
          include: {
            PrefCity: true,
          },
        },
        GenbaDayShift: {
          include: {
            User: true,
          },
        },
        GenbaDayTaskMidTable: {
          include: {
            GenbaTask: true,
          },
        },
      },
      orderBy: [{Genba: {name: 'asc'}}, {date: 'desc'}],
    })

    // 現場ごとに集計
    const summaryByGenba = new Map()

    genbaDays.forEach(genbaDay => {
      const genbaId = genbaDay.Genba.id
      const genbaName = genbaDay.Genba.name || '名称未設定'
      const dateStr = formatDate(genbaDay.date)

      if (!summaryByGenba.has(genbaId)) {
        summaryByGenba.set(genbaId, {
          genbaId,
          genbaName,
          genbaInfo: {
            construction: genbaDay.Genba.construction,
            address: [
              genbaDay.Genba.PrefCity?.pref,
              genbaDay.Genba.PrefCity?.city,
              genbaDay.Genba.addressLine1,
              genbaDay.Genba.addressLine2,
            ]
              .filter(Boolean)
              .join(' '),
            defaultStartTime: genbaDay.Genba.defaultStartTime,
          },
          totalNinku: 0,
          totalRequiredNinku: 0,
          totalWorkerCount: 0,
          dayCount: 0,
          dailyDetails: [],
          taskSummary: new Map(),
        })
      }

      const summary = summaryByGenba.get(genbaId)

      // 人工数の計算（GenbaDayShiftの件数ベース）
      const dayNinku = genbaDay.GenbaDayShift.reduce((sum, shift) => {
        // fromまたはtoがある場合は0.5件、ない場合は1件
        const count = shift.from || shift.to ? 0.5 : 1
        return sum + count
      }, 0)

      // タスクの必要人工数の合計
      const taskRequiredNinku = genbaDay.GenbaDayTaskMidTable.reduce((sum, mid) => {
        return sum + (mid.GenbaTask.requiredNinku || 0)
      }, 0)

      // 作業者数
      const workerCount = genbaDay.GenbaDayShift.length

      // 集計に追加
      summary.totalNinku += dayNinku
      summary.totalRequiredNinku += taskRequiredNinku
      summary.totalWorkerCount += workerCount
      summary.dayCount += 1

      // 日別詳細
      summary.dailyDetails.push({
        date: dateStr,
        ninku: dayNinku,
        requiredNinku: taskRequiredNinku,
        workerCount,
        subTask: genbaDay.subTask,
        remarks: genbaDay.remarks,
        finished: genbaDay.finished,
        status: genbaDay.status,
        workers: genbaDay.GenbaDayShift.map(shift => {
          const ninkuCount = shift.from || shift.to ? 0.5 : 1
          return {
            name: shift.User.name,
            from: shift.from,
            to: shift.to,
            important: shift.important,
            shokucho: shift.shokucho,
            directGo: shift.directGo,
            directReturn: shift.directReturn,
            ninkuCount,
          }
        }),
        tasks: genbaDay.GenbaDayTaskMidTable.map(mid => ({
          taskName: mid.GenbaTask.name,
          requiredNinku: mid.GenbaTask.requiredNinku,
          color: mid.GenbaTask.color,
          from: mid.GenbaTask.from,
          to: mid.GenbaTask.to,
        })),
      })

      // タスク別集計
      genbaDay.GenbaDayTaskMidTable.forEach(mid => {
        const taskName = mid.GenbaTask.name || '未設定'
        const taskNinku = mid.GenbaTask.requiredNinku || 0

        if (!summary.taskSummary.has(taskName)) {
          summary.taskSummary.set(taskName, {
            taskName,
            totalRequiredNinku: 0,
            dayCount: 0,
            color: mid.GenbaTask.color,
          })
        }

        const taskSummary = summary.taskSummary.get(taskName)
        taskSummary.totalRequiredNinku += taskNinku
        taskSummary.dayCount += 1
      })
    })

    // Map を配列に変換し、タスク集計も配列に変換
    const result = Array.from(summaryByGenba.values()).map(summary => ({
      ...summary,
      taskSummary: Array.from(summary.taskSummary.values()),
      averageNinku: summary.dayCount > 0 ? Math.round((summary.totalNinku / summary.dayCount) * 100) / 100 : 0,
      averageRequiredNinku: summary.dayCount > 0 ? Math.round((summary.totalRequiredNinku / summary.dayCount) * 100) / 100 : 0,
      averageWorkerCount: summary.dayCount > 0 ? Math.round((summary.totalWorkerCount / summary.dayCount) * 100) / 100 : 0,
    }))

    // 全体の統計情報
    const totalStats = {
      totalGenbaCount: result.length,
      totalNinku: result.reduce((sum, item) => sum + item.totalNinku, 0),
      totalRequiredNinku: result.reduce((sum, item) => sum + item.totalRequiredNinku, 0),
      totalWorkerCount: result.reduce((sum, item) => sum + item.totalWorkerCount, 0),
      totalDayCount: result.reduce((sum, item) => sum + item.dayCount, 0),
    }

    return NextResponse.json({
      success: true,
      data: {
        summaryByGenba: result,
        totalStats,
        period: {
          from: formatDate(from),
          to: formatDate(to),
        },
      },
    })
  } catch (error) {
    console.error('人工集計API エラー:', error)
    return NextResponse.json({success: false, error: 'データの取得に失敗しました'}, {status: 500})
  }
}
