'use client'

import React, {useState, useEffect} from 'react'
import {Button} from '@components/styles/common-components/Button'
import {C_Stack, R_Stack} from '@components/styles/common-components/common-components'
import {Paper} from '@components/styles/common-components/paper'
import {Head3} from '@components/styles/common-components/heading'
import {IconBtn} from '@components/styles/common-components/IconBtn'
import {upsertSituationReport} from 'src/lib/server-actions/sohken/situationReportActions'

type RemainingWork = {
  content: string
  color: string
}

type Props = {
  userId: number
  userName: string
  genbaId: number
  genbaName: string
  date: Date
  existingReport?: any
  onClose: () => void
  onSave: () => void
}

const COLOR_OPTIONS = [
  {value: 'red', label: '赤', bgColor: 'bg-red-500', textColor: 'text-red-500'},
  {value: 'blue', label: '青', bgColor: 'bg-blue-500', textColor: 'text-blue-500'},
  {value: 'green', label: '緑', bgColor: 'bg-green-500', textColor: 'text-green-500'},
  {value: 'yellow', label: '黄', bgColor: 'bg-yellow-500', textColor: 'text-yellow-500'},
  {value: 'black', label: '黒', bgColor: 'bg-black', textColor: 'text-black'},
]

export default function SituationReportForm({
  userId,
  userName,
  genbaId,
  genbaName,
  date,
  existingReport,
  onClose,
  onSave,
}: Props) {
  const [projectName, setProjectName] = useState(`${userName}GP`)
  const [currentGenbaName, setCurrentGenbaName] = useState(genbaName)
  const [endTime, setEndTime] = useState('')
  const [companyArrival, setCompanyArrival] = useState('')
  const [progress, setProgress] = useState('')
  const [remainingWorks, setRemainingWorks] = useState<RemainingWork[]>([{content: '', color: 'black'}])
  const [loading, setLoading] = useState(false)

  // 既存の報告データがあれば読み込む
  useEffect(() => {
    if (existingReport) {
      setProjectName(existingReport.projectName || `${userName}GP`)
      setCurrentGenbaName(existingReport.genbaName || genbaName)
      setEndTime(existingReport.endTime || '')
      setCompanyArrival(existingReport.companyArrival || '')
      setProgress(existingReport.progress || '')
      setRemainingWorks(
        existingReport.RemainingWork?.length > 0
          ? existingReport.RemainingWork.map(w => ({content: w.content, color: w.color}))
          : [{content: '', color: 'black'}]
      )
    }
  }, [existingReport, userName, genbaName])

  const addRemainingWork = () => {
    setRemainingWorks([...remainingWorks, {content: '', color: 'black'}])
  }

  const removeRemainingWork = (index: number) => {
    if (remainingWorks.length > 1) {
      setRemainingWorks(remainingWorks.filter((_, i) => i !== index))
    }
  }

  const updateRemainingWork = (index: number, field: 'content' | 'color', value: string) => {
    const updated = [...remainingWorks]
    updated[index][field] = value
    setRemainingWorks(updated)
  }

  const handleSave = async () => {
    // バリデーション
    if (!projectName.trim()) {
      alert('案件名を入力してください')
      return
    }
    if (!currentGenbaName.trim()) {
      alert('現場名を入力してください')
      return
    }

    try {
      setLoading(true)

      const result = await upsertSituationReport({
        userId,
        genbaId,
        date,
        projectName: projectName.trim(),
        genbaName: currentGenbaName.trim(),
        endTime,
        companyArrival,
        progress,
        remainingWorks: remainingWorks.filter(w => w.content.trim() !== ''),
      })

      if (result.success) {
        onSave()
        onClose()
      } else {
        alert(result.error || '報告の保存に失敗しました')
      }
    } catch (error) {
      console.error('報告の保存に失敗しました:', error)
      alert('報告の保存に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Paper className="p-4 max-w-[800px] w-full">
      <C_Stack className="gap-4">
        <Head3>
          現場状況報告
          {existingReport && <span className="text-sm text-gray-500 ml-2">（編集中）</span>}
        </Head3>

        <div>
          <label className="block text-sm font-medium mb-1">案件名（初期値: ユーザー名GP）</label>
          <input
            type="text"
            value={projectName}
            onChange={e => setProjectName(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">現場名</label>
          <input
            type="text"
            value={currentGenbaName}
            onChange={e => setCurrentGenbaName(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <R_Stack className="gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">終了時間</label>
            <input
              type="time"
              value={endTime}
              onChange={e => setEndTime(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">会社到着時間</label>
            <input
              type="time"
              value={companyArrival}
              onChange={e => setCompanyArrival(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </R_Stack>

        <div>
          <label className="block text-sm font-medium mb-1">進捗入力</label>
          <textarea
            value={progress}
            onChange={e => setProgress(e.target.value)}
            placeholder="本日の作業進捗や状況を入力してください..."
            className="w-full border rounded px-3 py-2"
            rows={4}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">残工事（付箋多数はフリーテキスト登録）</label>
          <C_Stack className="gap-2">
            {remainingWorks.map((work, index) => (
              <Paper key={index} className="p-3 bg-gray-50">
                <C_Stack className="gap-2">
                  <textarea
                    value={work.content}
                    onChange={e => updateRemainingWork(index, 'content', e.target.value)}
                    placeholder="残工事内容を入力..."
                    className={`w-full border rounded px-3 py-2 ${COLOR_OPTIONS.find(c => c.value === work.color)?.textColor || 'text-black'}`}
                    rows={2}
                  />
                  <R_Stack className="gap-2 items-center justify-between">
                    <R_Stack className="gap-1">
                      {COLOR_OPTIONS.map(colorOption => (
                        <IconBtn
                          key={colorOption.value}
                          onClick={() => updateRemainingWork(index, 'color', colorOption.value)}
                          className={`${colorOption.bgColor} ${work.color === colorOption.value ? 'ring-2 ring-offset-2 ring-gray-800' : ''}`}
                          style={{width: 30, height: 30}}
                        >
                          {work.color === colorOption.value && <span className="text-white text-xs">✓</span>}
                        </IconBtn>
                      ))}
                    </R_Stack>
                    <Button onClick={() => removeRemainingWork(index)} color="red" disabled={remainingWorks.length === 1}>
                      削除
                    </Button>
                  </R_Stack>
                </C_Stack>
              </Paper>
            ))}
          </C_Stack>
          <Button onClick={addRemainingWork} className="mt-2">
            + 残工事を追加
          </Button>
        </div>

        <R_Stack className="gap-2 justify-end">
          <Button onClick={onClose} color="gray" disabled={loading}>
            キャンセル
          </Button>
          <Button onClick={handleSave} disabled={loading || !projectName.trim() || !currentGenbaName.trim()}>
            {loading ? '保存中...' : existingReport?.id ? '更新' : '保存'}
          </Button>
        </R_Stack>
      </C_Stack>
    </Paper>
  )
}
