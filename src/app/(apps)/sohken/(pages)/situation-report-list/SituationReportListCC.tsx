'use client'

import React, {useState} from 'react'
import {formatDate} from '@class/Days/date-utils/formatters'
import {C_Stack, R_Stack, FitMargin} from '@components/styles/common-components/common-components'
import {Paper} from '@components/styles/common-components/paper'
import { Head3} from '@components/styles/common-components/heading'
import NewDateSwitcher from '@components/utils/dates/DateSwitcher/NewDateSwitcher'
import {useRouter} from 'next/navigation'

type Props = {
  query: any
  situationReports: any[]
  genbaDays: any[]
  selectedDate: Date
}

const COLOR_MAP = {
  red: {bgColor: 'bg-red-100', textColor: 'text-red-800', borderColor: 'border-red-300'},
  blue: {bgColor: 'bg-blue-100', textColor: 'text-blue-800', borderColor: 'border-blue-300'},
  green: {bgColor: 'bg-green-100', textColor: 'text-green-800', borderColor: 'border-green-300'},
  yellow: {bgColor: 'bg-yellow-100', textColor: 'text-yellow-800', borderColor: 'border-yellow-300'},
  black: {bgColor: 'bg-gray-100', textColor: 'text-gray-800', borderColor: 'border-gray-300'},
}

export default function SituationReportListCC({query, situationReports, genbaDays, selectedDate}: Props) {
  const router = useRouter()
  const [expandedReports, setExpandedReports] = useState<Set<number>>(new Set())
  const [isExporting, setIsExporting] = useState(false)

  const toggleExpanded = (reportId: number) => {
    const newExpanded = new Set(expandedReports)
    if (newExpanded.has(reportId)) {
      newExpanded.delete(reportId)
    } else {
      newExpanded.add(reportId)
    }
    setExpandedReports(newExpanded)
  }

  // const handleDateChange = (newDate: string) => {
  //   const newUrl = '/sohken/situation-report-list' + addQuerySentence({from: newDate})
  //   router.push(newUrl)
  // }

  // const handleExportCSV = async () => {
  //   try {
  //     setIsExporting(true)
  //     const result = await exportSituationReportsCSV(selectedDate)

  //     if (result.success) {
  //       // CSVファイルをダウンロード
  //       const blob = new Blob([result.data || ''], {type: 'text/csv;charset=utf-8;'})
  //       const link = document.createElement('a')
  //       const url = URL.createObjectURL(blob)
  //       link.setAttribute('href', url)
  //       link.setAttribute('download', result.filename || '')
  //       link.style.visibility = 'hidden'
  //       document.body.appendChild(link)
  //       link.click()
  //       document.body.removeChild(link)
  //     } else {
  //       alert(result.error || 'CSV出力に失敗しました')
  //     }
  //   } catch (error) {
  //     console.error('CSV出力エラー:', error)
  //     alert('CSV出力に失敗しました')
  //   } finally {
  //     setIsExporting(false)
  //   }
  // }

  return (
    <FitMargin className="bg-background pt-4">
      <C_Stack className="gap-6 max-w-6xl mx-auto p-4">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-background z-10 pb-4">
          <C_Stack className="gap-4">
            <R_Stack className="gap-4 items-center justify-between">
              <NewDateSwitcher />

              {/* <Button onClick={handleExportCSV} disabled={isExporting || situationReports.length === 0} color="green">
                {isExporting ? 'CSV出力中...' : 'CSV出力'}
              </Button> */}
            </R_Stack>

            <div className="text-sm text-gray-600">
              報告件数: {situationReports.length}件 / 現場数: {genbaDays.length}件
            </div>
          </C_Stack>
        </div>

        {/* 報告一覧 */}
        {situationReports.length === 0 ? (
          <Paper className="p-8 text-center">
            <div className="text-gray-500">{formatDate(selectedDate, 'MM月DD日')}の現場状況報告はありません</div>
          </Paper>
        ) : (
          <C_Stack className="gap-4">
            {situationReports.map((report, index) => {
              // const isExpanded = expandedReports.has(report.id)
              const isExpanded = true
              const genbaDay = genbaDays.find(gd => gd.genbaId === report.genbaId)

              return (
                <Paper key={report.id} className="p-4">
                  <C_Stack className="gap-3">
                    {/* 基本情報 */}
                    <R_Stack className="justify-between items-start">
                      <div className="flex-1">
                        <R_Stack className="gap-4 items-center">
                          <div className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </div>
                          <div>
                            <h3 className="mb-1">{report.projectName || '-'}</h3>
                            <div> {report.genbaName}</div>
                            {/* <div className="text-sm text-gray-600">
                              {report.Genba.construction && `${report.Genba.construction} | `}
                              {report.Genba.PrefCity && `${report.Genba.PrefCity.pref} ${report.Genba.PrefCity.city}`}
                            </div> */}
                          </div>
                        </R_Stack>
                      </div>

                      <R_Stack className="gap-2 items-center">
                        <div className="text-sm text-gray-600">報告者: {report.User.name}</div>
                        {/* <Button onClick={() => toggleExpanded(report.id)} size="sm" color={isExpanded ? 'blue' : 'gray'}>
                          {isExpanded ? '閉じる' : '詳細'}
                        </Button> */}
                      </R_Stack>
                    </R_Stack>

                    {/* 基本項目（常に表示） */}
                    <div>
                      <R_Stack>
                        <span className="font-medium text-gray-700">終了時間:</span>
                        <div>{report.endTime || '-'}</div>
                      </R_Stack>
                      <R_Stack>
                        <span className="font-medium text-gray-700">会社到着:</span>
                        <div>{report.companyArrival || '-'}</div>
                      </R_Stack>

                      <div className="mt-2">
                        <span className="font-medium text-gray-700">進捗:</span>
                        <div className="mt-1 p-2 bg-gray-50 rounded text-sm whitespace-pre-wrap">
                          {report.progress ?? '登録なし'}
                        </div>
                      </div>
                    </div>

                    {/* 詳細情報（展開時のみ表示） */}
                    {report.RemainingWork.length > 0 && (
                      <C_Stack className="gap-4 mt-4 pt-4 border-t">
                        {/* 残工事一覧 */}

                        <div>
                          <h4 className="font-medium text-gray-700 mb-2">残工事詳細</h4>
                          <C_Stack className="gap-2">
                            {report.RemainingWork.map((work, workIndex) => {
                              const colorStyle = COLOR_MAP[work.color] || COLOR_MAP.black
                              return (
                                <div
                                  key={work.id}
                                  className={`p-3 rounded-md border ${colorStyle.bgColor} ${colorStyle.borderColor}`}
                                >
                                  <R_Stack className="gap-2 items-start">
                                    <div className={`w-4 h-4 rounded-full ${colorStyle.textColor.replace('text-', 'bg-')}`}></div>
                                    <div className="flex-1">
                                      <div className={`${colorStyle.textColor} font-medium`}>{work.content}</div>
                                    </div>
                                  </R_Stack>
                                </div>
                              )
                            })}
                          </C_Stack>
                        </div>

                        {/* 作業者情報
                        {genbaDay && genbaDay.GenbaDayShift.length > 0 && (
                          <div>
                            <h4 className="font-medium text-gray-700 mb-2">作業者</h4>
                            <R_Stack className="gap-2 flex-wrap">
                              {genbaDay.GenbaDayShift.map(shift => (
                                <div key={shift.id} className="px-3 py-1 bg-gray-100 rounded-full text-sm">
                                  {shift.User.name}
                                  {(shift.from || shift.to) && (
                                    <span className="text-gray-600 ml-1">
                                      ({shift.from || '開始'} - {shift.to || '終了'})
                                    </span>
                                  )}
                                </div>
                              ))}
                            </R_Stack>
                          </div>
                        )} */}
                        {/* 報告日時 */}
                      </C_Stack>
                    )}

                    <div className="text-xs text-gray-500 pt-2 border-t">
                      作成日時: {formatDate(new Date(report.createdAt), 'YYYY-MM-DD HH:mm')}
                    </div>
                  </C_Stack>
                </Paper>
              )
            })}
          </C_Stack>
        )}

        {/* 未報告の現場一覧 */}
        {genbaDays.length > situationReports.length && (
          <div className="mt-8">
            <Head3 className="mb-4 text-gray-600">未報告の現場</Head3>
            <C_Stack className="gap-2">
              {genbaDays
                .filter(genbaDay => !situationReports.some(report => report.genbaId === genbaDay.genbaId))
                .map((genbaDay, index) => (
                  <Paper key={genbaDay.id} className="p-3 bg-gray-50">
                    <R_Stack className="justify-between items-center">
                      <div>
                        <div className="font-medium">{genbaDay.Genba.name}</div>
                        <div className="text-sm text-gray-600">
                          作業者: {genbaDay.GenbaDayShift.map(s => s.User.name).join(', ') || '未割当'}
                        </div>
                      </div>
                      <div className="text-sm text-gray-500">報告なし</div>
                    </R_Stack>
                  </Paper>
                ))}
            </C_Stack>
          </div>
        )}
      </C_Stack>
    </FitMargin>
  )
}
