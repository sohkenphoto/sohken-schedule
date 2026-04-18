'use client'

import {useState, useEffect} from 'react'
import {C_Stack, Center, R_Stack} from '@components/styles/common-components/common-components'
import {Paper} from '@components/styles/common-components/paper'

import {NumHandler} from '@class/NumHandler'
import {Button} from '@components/styles/common-components/Button'
import {Card} from '@cm/shadcn-ui/components/ui/card'
import {T_LINK} from '@components/styles/common-components/links'

type GenbaInfo = {
  construction?: string
  address: string
  defaultStartTime?: string
}

type TaskSummary = {
  taskName: string
  totalRequiredNinku: number
  dayCount: number
  color?: string
}

type DailyDetail = {
  date: string
  ninku: number
  requiredNinku: number
  workerCount: number
  subTask?: string
  remarks?: string
  finished?: boolean
  status?: string
  workers: Array<{
    name: string
    from?: string
    to?: string
    important?: boolean
    shokucho?: boolean
    directGo?: boolean
    directReturn?: boolean
    ninkuCount?: number // 人工カウント（0.5 or 1）
  }>
  tasks: Array<{
    taskName?: string
    requiredNinku?: number
    color?: string
    from?: Date
    to?: Date
  }>
}

type GenbaSummary = {
  genbaId: number
  genbaName: string
  genbaInfo: GenbaInfo
  totalNinku: number
  totalRequiredNinku: number
  totalWorkerCount: number
  dayCount: number
  averageNinku: number
  averageRequiredNinku: number
  averageWorkerCount: number
  dailyDetails: DailyDetail[]
  taskSummary: TaskSummary[]
}

type TotalStats = {
  totalGenbaCount: number
  totalNinku: number
  totalRequiredNinku: number
  totalWorkerCount: number
  totalDayCount: number
}

type ApiResponse = {
  success: boolean
  data: {
    summaryByGenba: GenbaSummary[]
    totalStats: TotalStats
    period: {
      from: string
      to: string
    }
  }
  error?: string
}

type Props = {
  query: any
  genbaList: Array<{
    id: number
    name: string
    construction?: string
    PrefCity?: {
      pref: string
      city: string
    }
  }>
  initialPeriod: {
    from: string
    to: string
  }
}

export function NinkuSummaryCC({query, genbaList, initialPeriod}: Props) {
  const [data, setData] = useState<ApiResponse['data'] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedGenbaId, setSelectedGenbaId] = useState<string>(query.genbaId || '')
  const [expandedGenba, setExpandedGenba] = useState<Set<number>>(new Set())
  const [showDailyDetails, setShowDailyDetails] = useState<Set<number>>(new Set())

  const fetchData = async () => {
    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        from: initialPeriod.from,
        to: initialPeriod.to,
        ...(selectedGenbaId && {genbaId: selectedGenbaId}),
      })

      const response = await fetch(`/api/sohken/ninku-summary?${params}`)
      const result: ApiResponse = await response.json()

      if (result.success) {
        setData(result.data)
      } else {
        setError(result.error || 'データの取得に失敗しました')
      }
    } catch (err) {
      setError('通信エラーが発生しました')
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [selectedGenbaId, initialPeriod.from, initialPeriod.to])

  const toggleExpanded = (genbaId: number) => {
    const newExpanded = new Set(expandedGenba)
    if (newExpanded.has(genbaId)) {
      newExpanded.delete(genbaId)
    } else {
      newExpanded.add(genbaId)
    }
    setExpandedGenba(newExpanded)
  }

  const toggleDailyDetails = (genbaId: number) => {
    const newShowDaily = new Set(showDailyDetails)
    if (newShowDaily.has(genbaId)) {
      newShowDaily.delete(genbaId)
    } else {
      newShowDaily.add(genbaId)
    }
    setShowDailyDetails(newShowDaily)
  }

  if (loading) {
    return (
      <Center>
        <Paper className="p-8">
          <div className="text-center">データを読み込み中...</div>
        </Paper>
      </Center>
    )
  }

  if (error) {
    return (
      <Center>
        <Paper className="p-8">
          <div className="text-center text-red-600">エラー: {error}</div>
          <div className="mt-4 text-center">
            <Button onClick={fetchData}>再試行</Button>
          </div>
        </Paper>
      </Center>
    )
  }

  if (!data) {
    return (
      <Center>
        <Paper className="p-8">
          <div className="text-center">データがありません</div>
        </Paper>
      </Center>
    )
  }

  return (
    <div className="p-4 container mx-auto max-w-[95vw]">
      <C_Stack className="gap-6">
        {/* ヘッダー */}
        <Paper className="p-4">
          <div>
            <R_Stack className="items-center gap-4 flex-wrap">
              <div>
                <label className="block text-sm font-medium mb-1">開始日</label>
                <input
                  type="date"
                  value={initialPeriod.from}
                  onChange={e => {
                    const newUrl = new URL(window.location.href)
                    newUrl.searchParams.set('from', e.target.value)
                    window.location.href = newUrl.toString()
                  }}
                  className="border rounded px-3 py-1 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">終了日</label>
                <input
                  type="date"
                  value={initialPeriod.to}
                  onChange={e => {
                    const newUrl = new URL(window.location.href)
                    newUrl.searchParams.set('to', e.target.value)
                    window.location.href = newUrl.toString()
                  }}
                  className="border rounded px-3 py-1 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">現場フィルター</label>
                <select
                  value={selectedGenbaId}
                  onChange={e => {
                    const newUrl = new URL(window.location.href)
                    if (e.target.value) {
                      newUrl.searchParams.set('genbaId', e.target.value)
                    } else {
                      newUrl.searchParams.delete('genbaId')
                    }
                    window.location.href = newUrl.toString()
                  }}
                  className="border rounded px-3 py-1 text-sm"
                >
                  <option value="">全ての現場</option>
                  {genbaList.map(genba => (
                    <option key={genba.id} value={genba.id}>
                      {genba.name} {genba.construction && `(${genba.construction})`}
                    </option>
                  ))}
                </select>
              </div>

              <Button onClick={fetchData} className="mt-4">
                更新
              </Button>
            </R_Stack>
          </div>
        </Paper>

        {/* 全体統計 */}

        {/* 現場別集計 */}
        <C_Stack className="gap-4">
          {data.summaryByGenba.map(genba => (
            <Card key={genba.genbaId}>
              <div
              // className="cursor-pointer"
              // onClick={() => toggleExpanded(genba.genbaId)}
              >
                <R_Stack className="items-center justify-between">
                  <div>
                    <T_LINK target="_blank" href={`/sohken/genba/${genba.genbaId}`}>
                      <strong className="mb-2">{genba.genbaName}</strong>
                    </T_LINK>
                    <div className="text-sm text-gray-600">
                      {genba.genbaInfo.construction && `${genba.genbaInfo.construction} | `}
                      {genba.genbaInfo.address}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-green-600">{NumHandler.round(genba.totalNinku, 1)} 人工</div>
                    <div className="text-sm text-gray-600">{genba.dayCount}日間</div>
                  </div>
                </R_Stack>
              </div>

              {expandedGenba.has(genba.genbaId) && (
                <div className="mt-4 border-t pt-4">
                  {/* 統計サマリー */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div className="text-center p-3 bg-green-50 rounded">
                      <div className="text-lg font-bold text-green-600">{NumHandler.round(genba.averageNinku, 1)}</div>
                      <div className="text-sm text-gray-600">平均人工/日</div>
                      <div className="text-xs text-gray-500">※時間指定ありは0.5</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded">
                      <div className="text-lg font-bold text-orange-600">{NumHandler.round(genba.averageRequiredNinku, 1)}</div>
                      <div className="text-sm text-gray-600">平均必要人工/日</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded">
                      <div className="text-lg font-bold text-purple-600">{NumHandler.round(genba.averageWorkerCount, 1)}</div>
                      <div className="text-sm text-gray-600">平均作業者数/日</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded">
                      <div className="text-lg font-bold text-blue-600">{genba.taskSummary.length}</div>
                      <div className="text-sm text-gray-600">タスク種類数</div>
                    </div>
                  </div>

                  {/* タスク別集計 */}
                  {genba.taskSummary.length > 0 && (
                    <div className="mb-4">
                      <h4 className="font-medium mb-2">タスク別集計</h4>
                      <div className="grid gap-2">
                        {genba.taskSummary.map((task, index) => (
                          <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                            <div className="flex items-center gap-2">
                              {task.color && <div className="w-4 h-4 rounded" style={{backgroundColor: task.color}} />}
                              <span className="font-medium">{task.taskName}</span>
                            </div>
                            <div className="text-right">
                              <div className="font-bold">{NumHandler.round(task.totalRequiredNinku, 1)} 人工</div>
                              <div className="text-sm text-gray-600">{task.dayCount}日間</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 日別詳細表示ボタン */}
                  <div className="text-center">
                    <Button onClick={() => toggleDailyDetails(genba.genbaId)} size="sm">
                      {showDailyDetails.has(genba.genbaId) ? '日別詳細を隠す' : '日別詳細を表示'}
                    </Button>
                  </div>

                  {/* 日別詳細 */}
                  {showDailyDetails.has(genba.genbaId) && (
                    <div className="mt-4 border-t pt-4">
                      <h4 className="font-medium mb-3">日別詳細</h4>
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                        {genba.dailyDetails.map((detail, index) => (
                          <div key={index} className="border rounded p-3 bg-gray-50">
                            <R_Stack className="items-center justify-between mb-2">
                              <div className="font-medium">{detail.date}</div>
                              <div className="flex gap-4 text-sm">
                                <span className="text-green-600">人工: {detail.ninku}</span>
                                <span className="text-orange-600">必要: {detail.requiredNinku}</span>
                                <span className="text-purple-600">作業者: {detail.workerCount}名</span>
                                {detail.finished && <span className="text-blue-600">完了</span>}
                              </div>
                            </R_Stack>

                            {detail.subTask && <div className="text-sm text-gray-600 mb-1">サブタスク: {detail.subTask}</div>}

                            {detail.remarks && <div className="text-sm text-gray-600 mb-2">備考: {detail.remarks}</div>}

                            {detail.workers.length > 0 && (
                              <div className="text-sm">
                                <span className="font-medium">作業者: </span>
                                {detail.workers.map((worker, i) => (
                                  <span key={i} className="mr-2">
                                    {worker.name}
                                    {(worker.from || worker.to) && (
                                      <span className="text-gray-500">
                                        ({worker.from}-{worker.to})
                                      </span>
                                    )}
                                    <span className="text-blue-500 ml-1">[{worker.ninkuCount || 1}人工]</span>
                                    {worker.important && <span className="text-orange-500">★</span>}
                                    {worker.shokucho && <span className="text-green-500">職</span>}
                                  </span>
                                ))}
                              </div>
                            )}

                            {detail.tasks.length > 0 && (
                              <div className="text-sm mt-1">
                                <span className="font-medium">タスク: </span>
                                {detail.tasks.map((task, i) => (
                                  <span key={i} className="mr-2">
                                    {task.taskName}({task.requiredNinku})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
        </C_Stack>

        {data.summaryByGenba.length === 0 && (
          <Paper className="p-8">
            <div className="text-center text-gray-600">指定された条件でのデータが見つかりませんでした。</div>
          </Paper>
        )}
      </C_Stack>
    </div>
  )
}
