//classを切り替える
import {QueryBuilder} from '@app/(apps)/sohken/class/QueryBuilder'

import {Days} from '@class/Days/Days'
import {toUtc} from '@class/Days/date-utils/calculations'
import GenbadayListClient from '@app/(apps)/sohken/(pages)/genbaDay/GenbadayListClient'
import prisma from '@lib/prisma'

import {C_Stack} from '@components/styles/common-components/common-components'

import {getHolidayCalendar} from '@app/(apps)/sohken/api/cron/refreshGoogleCalendar/getHolidayCalendar'
import {genbaDaySorter} from '@app/(apps)/sohken/(pages)/genbaDay/genbaDaySorter'
import {initServerComopnent} from 'src/non-common/serverSideFunction'
import {calcGenbaDayStatusBatch} from 'src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus'

const include = QueryBuilder.getInclude({}).genbaDay.include as any

export default async function DynamicMasterPage(props) {
  console.time(`genbadayPage`)
  const query = await props.searchParams
  const {session} = await initServerComopnent({query})
  const isMyPage = query[`myPage`] === `true`
  const myOnly = query[`myOnly`] === `true`
  const genbaId = query.genbaId ? Number(query.genbaId) : undefined
  const queryFrom = query.from ? toUtc(query.from) : null

  if (!queryFrom) {
    return <div>日付を選択してください</div>
  }

  // 今日と明日を取得
  let today = queryFrom
  let tomorrow = Days.day.add(today, 1)

  const {holidays, forcedWorkDays} = await getHolidayCalendar({
    whereQuery: {gte: Days.day.subtract(today, 30), lte: Days.day.add(tomorrow, 30)},
  })

  // マイページにて、休日だった場合は、翌日にリダイレクト

  if (!isMyPage) {
    while (holidays.find(holiday => Days.validate.isSameDate(holiday.date, tomorrow))) {
      tomorrow = Days.day.add(tomorrow, 1)
    }

    while (holidays.find(holiday => Days.validate.isSameDate(holiday.date, today))) {
      today = Days.day.add(today, -1)
    }
  }

  // 「自分のみ」フィルターが有効な場合の条件を追加
  const whereCondition: any = {
    genbaId,
    OR: [{status: {not: `不要`}}, {status: null}],
    date: {gte: today, lte: tomorrow},
  }

  // マイページで「自分のみ」フィルターが有効な場合
  if (isMyPage && myOnly && session?.id) {
    whereCondition.GenbaDayShift = {some: {userId: Number(session.id)}}
  }

  const records = await prisma.genbaDay.findMany({
    include,
    where: whereCondition,
  })

  records.sort((a: any, b: any) => {
    return genbaDaySorter(a, b)
  })

  // 人工計算を実行して、計算済みデータを各GenbaDayに追加（バッチ処理でN+1問題を解消）
  // 日付フィルタを追加して、Prismaの深いincludeのデータ量を削減
  const genbaIds = [...new Set(records.map(gd => gd.genbaId))]
  const allCalculatedData = await calcGenbaDayStatusBatch({
    genbaIds,
    filterDateFrom: today,
    filterDateTo: tomorrow,
  })

  // 計算済みデータをrecordsにマージ
  const recordsWithCalc = records.map(gd => {
    const calc = allCalculatedData.find(c => c.id === gd.id)

    return {
      ...gd,
      taskDetails: calc?.taskDetails || [],
      totalOverNinku: calc?.totalOverNinku || 0,
      allAssignedNinkuTillThisDay: calc?.allAssignedNinkuTillThisDay || 0,
      allRequiredNinku: calc?.allRequiredNinku || 0,
      ninkuFullfilled: calc?.ninkuFullfilled || false,
      isLastFullfilledDay: calc?.isLastFullfilledDay || false,
      active: calc?.active ?? gd.active, // 計算結果のactiveを使用
    }
  })

  // const tomorrowShifts =
  const genbaDayRecords = {
    today: recordsWithCalc.filter(record => Days.validate.isSameDate(record.date, today)),
    tomorrow: recordsWithCalc.filter(record => Days.validate.isSameDate(record.date, tomorrow)),
    // today: [],
    // tomorrow: [],
  }

  // シフト、ユーザー、備考、カレンダーを並列取得（パフォーマンス改善）
  const [
    [shiftsToday, shiftsTomorrow],
    [usersToday, usersTomorrow],
    [dayRemarksToday, dayRemarksTomorrow],
    [calendarsToday, calendarsTomorrow],
  ] = await Promise.all([
    // シフトデータ
    Promise.all([
      prisma.genbaDayShift.findMany({
        include: {GenbaDay: {}},
        where: {genbaDayId: {in: genbaDayRecords.today.map(item => item.id)}},
      }),
      prisma.genbaDayShift.findMany({
        include: {GenbaDay: {}},
        where: {genbaDayId: {in: genbaDayRecords.tomorrow.map(item => item.id)}},
      }),
    ]),
    // ユーザーデータ
    Promise.all([
      prisma.user.findMany({
        include: {
          UserRole: {include: {RoleMaster: {}}},
          GenbaDayShift: {where: {GenbaDay: {date: today}}},
          DayRemarksUser: {
            include: {DayRemarks: {}},
            where: {DayRemarks: {date: today}},
          },
        },
        where: {
          apps: {has: `sohken`},
          // 退職日の翌日以降のユーザーを除外（退職日が設定されていない、または退職日が対象日より後のユーザーのみ）
          OR: [{retirementDate: null}, {retirementDate: {gte: today}}],
        },
        orderBy: [{sortOrder: `asc`}],
      }),
      prisma.user.findMany({
        include: {
          UserRole: {include: {RoleMaster: {}}},
          GenbaDayShift: {where: {GenbaDay: {date: tomorrow}}},
          DayRemarksUser: {
            include: {DayRemarks: {}},
            where: {DayRemarks: {date: tomorrow}},
          },
        },
        where: {
          apps: {has: `sohken`},
          // 退職日の翌日以降のユーザーを除外（退職日が設定されていない、または退職日が対象日より後のユーザーのみ）
          OR: [{retirementDate: null}, {retirementDate: {gte: tomorrow}}],
        },
        orderBy: [{sortOrder: `asc`}],
      }),
    ]),
    // 備考データ
    Promise.all([
      prisma.dayRemarks.upsert({
        where: {date: today},
        create: {date: today},
        update: {date: today},
        include: {
          DayRemarksFile: {},
          DayRemarksUser: {include: {User: true}},
        },
      }),
      prisma.dayRemarks.upsert({
        where: {date: tomorrow},
        create: {date: tomorrow},
        update: {date: tomorrow},
        include: {
          DayRemarksFile: {},
          DayRemarksUser: {include: {User: true}},
        },
      }),
    ]),
    // カレンダーデータ
    Promise.all([
      prisma.sohkenGoogleCalendar.findMany({where: {date: today}}),
      prisma.sohkenGoogleCalendar.findMany({where: {date: tomorrow}}),
    ]),
  ])

  const shifts = {today: shiftsToday, tomorrow: shiftsTomorrow}
  const users = {today: usersToday, tomorrow: usersTomorrow}
  const dayRemarksStates = {today: dayRemarksToday, tomorrow: dayRemarksTomorrow}
  const calendars = {today: calendarsToday, tomorrow: calendarsTomorrow}

  console.timeEnd(`genbadayPage`)
  return (
    <div>
      <C_Stack className={` items-center`}>
        <GenbadayListClient
          {...{
            holidays,
            forcedWorkDays,
            calendars,
            shifts,
            genbaDayRecords,
            users,
            dayRemarksStates,
            today,
            tomorrow,
            isMyPage,
            myOnly,
            session,
          }}
        />
      </C_Stack>
    </div>
  )
}
