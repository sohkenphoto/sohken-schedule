'use client'
//classを切り替える

import {formatDate} from '@class/Days/date-utils/formatters'
import GenbaDaySummary from '@app/(apps)/sohken/(parts)/genbaDay/GenbaDaySummary/GenbaDaySummary'
import {C_Stack, CenterScreen, Circle, FitMargin, R_Stack} from '@components/styles/common-components/common-components'
import {Paper} from '@components/styles/common-components/paper'

import NewDateSwitcher from '@components/utils/dates/DateSwitcher/NewDateSwitcher'
import {useGenbaDayBasicEditor} from '@app/(apps)/sohken/hooks/useGenbaDayBasicEditor'
import React, {useState} from 'react'
import useGlobal from '@hooks/globalHooks/useGlobal'
import {DayRemarkComponent, TopDayRemarkComponent} from '@app/(apps)/sohken/(pages)/genbaDay/DayRemarkComponent'
import {chechIsHoliday} from '@app/(apps)/sohken/api/cron/refreshGoogleCalendar/chechIsHoliday'

import {Alert} from '@components/styles/common-components/Alert'
import useGDS_DND from '@app/(apps)/sohken/hooks/useGDS_DND'

import PlaceHolder from '@components/utils/loader/PlaceHolder'
import SituationReportForm from './SituationReportForm'
import ShadModal from '@cm/shadcn-ui/components/ShadModal'

import {useRouter} from 'next/navigation'

import {getSituationReports} from 'src/lib/server-actions/sohken/situationReportActions'

export const GenbadayListClient = React.memo(
  (props: {
    holidays
    forcedWorkDays
    calendars
    today
    tomorrow
    users
    shifts
    genbaDayRecords
    isMyPage
    myOnly
    session
    dayRemarksStates
  }) => {
    const {
      holidays,
      forcedWorkDays,
      calendars,
      today,
      tomorrow,
      users,
      shifts,
      genbaDayRecords,
      isMyPage,
      myOnly,
      session: serverSession,
      dayRemarksStates,
    } = props
    const {today: todayRecords, tomorrow: tomorrowRecords} = genbaDayRecords
    const {today: todayShifts, tomorrow: tomorrowShifts} = shifts
    const {today: todayUsers, tomorrow: tomorrowUsers} = users
    const {today: todayDayRemarks, tomorrow: tomorrowDayRemarks} = dayRemarksStates
    const {today: todayCalendars, tomorrow: tomorrowCalendars} = calendars

    const GenbaDayBasicEditor_HK = useGenbaDayBasicEditor()
    const {session, roles, addQuery} = useGlobal()
    const router = useRouter()

    const [GDS_DND, setGDS_DND] = useGDS_DND()
    const [reportModal, setReportModal] = useState<{genbaId: number; genbaName: string} | null>(null)
    const [situationReports, setSituationReports] = useState<any[]>([])

    // 現場状況報告データを取得
    React.useEffect(() => {
      if (isMyPage && session?.id) {
        getSituationReports(Number(session.id), today).then(result => {
          if (result.success) {
            setSituationReports(result.data || [])
          }
        })
      }
    }, [isMyPage, session?.id, today])

    const pickMode = GDS_DND
    const editable = !!(!pickMode && !isMyPage && roles?.find(r => r.name === `管理者`))

    // 「自分のみ」フィルターの切り替え

    const dateFixedClass = `fixed top-10 pt-2 center-x bg-background w-full z-[30]`
    const stickyClass = 'fixed top-20 pt-2 w-[570px]  max-w-[98vw]  bg-background p-1 z-[20]  border-b mb-1 justify-center'

    const wrapperHeightClass = `pt-8`

    const Today = () => {
      return (
        <div>
          <R_Stack className={stickyClass}>
            <strong>{formatDate(today, 'YYYY-MM-DD(ddd)')}</strong>
            {!isMyPage && (
              <TopDayRemarkComponent
                {...{
                  date: today,
                  editable: editable,
                  dayRemarksState: todayDayRemarks,
                }}
              />
            )}
            {/* {isMyPage && (
              <R_Stack>
                <Button onClick={() => addQuery({myOnly: false})} active={!myOnly} color={myOnly ? 'gray' : 'green'}>
                  全て
                </Button>
                <Button onClick={() => addQuery({myOnly: true})} active={myOnly} color={myOnly ? 'green' : 'gray'}>
                  自分のみ
                </Button>
              </R_Stack>
            )} */}
          </R_Stack>
          <C_Stack className={`    items-center justify-between`}>
            <div>
              <C_Stack className={` gap-8    p-2`}>
                {todayRecords
                  .filter(data => {
                    return chechIsHoliday({holidays, date: data.date, forcedWorkDays}) === false
                  })
                  .map((GenbaDay, i) => {
                    const shift = GenbaDay.GenbaDayShift
                    const isMyShift = isMyPage && shift?.some(s => s.userId === session?.id)
                    const bgColor = isMyShift ? 'rgba(244, 232, 190, 0.664)' : ''

                    const needToReport = isMyShift && !situationReports.find(r => r.genbaId === GenbaDay.genbaId)

                    return (
                      <div key={GenbaDay.id}>
                        <Paper {...{style: {background: bgColor, color: 'black'}}}>
                          <R_Stack>
                            <Circle {...{width: 24}}>{i + 1}</Circle>
                            <div className="flex-1">
                              <GenbaDaySummary
                                {...{
                                  holidays,
                                  forcedWorkDays,
                                  GenbaDayBasicEditor_HK,
                                  allShiftBetweenDays: todayShifts,
                                  records: todayRecords,
                                  GenbaDay,
                                  editable: editable,
                                }}
                              />
                            </div>
                            {/* {isMyShift && (
                              <Button
                                active={needToReport}
                                onClick={() => {
                                  setReportModal({
                                    genbaId: GenbaDay.genbaId,
                                    genbaName: GenbaDay.Genba?.name || '現場名不明',
                                  })
                                }}
                                color={needToReport ? 'green' : 'gray'}
                                size="sm"
                              >
                                状況報告
                              </Button>
                            )} */}
                          </R_Stack>
                        </Paper>
                      </div>
                    )
                  })}
              </C_Stack>
            </div>

            <DayRemarkComponent
              {...{
                calendar: todayCalendars,
                users: todayUsers,
                dayRemarksState: todayDayRemarks,
                date: today,
                editable: editable,
                type: `bottom`,
              }}
            />
          </C_Stack>
        </div>
      )
    }

    const Tomorrow = () => {
      return (
        <div>
          <R_Stack className={stickyClass}>
            <strong>{formatDate(tomorrow, 'YYYY-MM-DD(ddd)')}</strong>
            {!isMyPage && (
              <TopDayRemarkComponent
                {...{
                  date: tomorrow,
                  editable: editable,
                  dayRemarksState: tomorrowDayRemarks,
                }}
              />
            )}
          </R_Stack>
          <C_Stack className={`    items-center justify-between`}>
            <div>
              <C_Stack className={` justify-between gap-8  p-2`}>
                {tomorrowRecords
                  .filter(data => {
                    return chechIsHoliday({holidays, date: data.date, forcedWorkDays}) === false
                  })
                  .map((GenbaDay, i) => {
                    const shift = GenbaDay.GenbaDayShift
                    const isMyShift = isMyPage && shift?.some(s => s.userId === session?.id)
                    const bgColor = isMyShift ? 'rgba(244, 232, 190, 0.664)' : ''
                    return (
                      <div key={GenbaDay.id}>
                        <Paper {...{style: {background: bgColor, color: 'black'}}}>
                          <R_Stack>
                            <Circle {...{width: 24}}>{i + 1}</Circle>
                            <div className="flex-1">
                              <GenbaDaySummary
                                {...{
                                  holidays,
                                  forcedWorkDays,
                                  GenbaDayBasicEditor_HK,
                                  allShiftBetweenDays: tomorrowShifts,
                                  records: tomorrowRecords,
                                  GenbaDay,
                                  editable: editable,
                                }}
                              />
                            </div>
                            {/* {isMyShift && (
                              <Button
                                onClick={() => {
                                  setReportModal({
                                    genbaId: GenbaDay.genbaId,
                                    genbaName: GenbaDay.Genba?.name || '現場名不明',
                                  })
                                }}
                                color="green"
                                size="sm"
                              >
                                状況報告
                              </Button>
                            )} */}
                          </R_Stack>
                        </Paper>
                      </div>
                    )
                  })}
              </C_Stack>
            </div>
            <DayRemarkComponent
              {...{
                calendar: tomorrowCalendars,
                users: tomorrowUsers,
                dayRemarksState: tomorrowDayRemarks,
                date: tomorrow,
                editable: editable,
                type: `bottom`,
              }}
            />
          </C_Stack>
        </div>
      )
    }

    if (isMyPage) {
      const isHoliday = chechIsHoliday({holidays, date: today, forcedWorkDays})
      if (isHoliday) {
        return (
          <CenterScreen>
            <C_Stack className={` gap-10`}>
              <div>
                <NewDateSwitcher />
              </div>
              <div>
                <PlaceHolder>{formatDate(today, `YYYY-MM-DD(ddd)`)}は日曜日または祝日です。</PlaceHolder>
              </div>
            </C_Stack>
          </CenterScreen>
        )
      }
    }

    return (
      <FitMargin className={` bg-background pt-10`}>
        {pickMode && (
          <div
            className={`
              fixed center-x-y
               z-[99999] -rotate-5 text-xl  animate-pulse font-bold`}
          >
            <Alert color={`green`}>移動先を指定してください</Alert>
          </div>
        )}

        {reportModal && (
          <ShadModal open={reportModal} setopen={setReportModal}>
            <SituationReportForm
              userId={session?.id || 0}
              userName={session?.name || ''}
              genbaId={reportModal.genbaId}
              genbaName={reportModal.genbaName}
              date={today}
              existingReport={situationReports.find(r => r.genbaId === reportModal.genbaId)}
              onClose={() => setReportModal(null)}
              onSave={() => {
                // 報告データを再取得
                if (session?.id) {
                  getSituationReports(Number(session.id), today).then(result => {
                    if (result.success) {
                      setSituationReports(result.data || [])
                    }
                  })
                }
              }}
            />
          </ShadModal>
        )}

        <div className={dateFixedClass}>
          <NewDateSwitcher />
          <div className={`text-center mx-auto w-fit font-bold`}></div>
        </div>

        {isMyPage ? (
          <div className={wrapperHeightClass}>
            <Today />
          </div>
        ) : (
          <div className={wrapperHeightClass}>
            <R_Stack className={` mx-auto w-full  max-w-[1500px]  items-stretch   justify-center   gap-10 lg:justify-end`}>
              <Today />
              <Tomorrow />
            </R_Stack>
          </div>
        )}
      </FitMargin>
    )
  }
)

export default GenbadayListClient
