import {DailySummaryCC} from '@app/(apps)/sohken/(pages)/daily-summary/DailySummaryCC'
import {genbaDaySorter} from '@app/(apps)/sohken/(pages)/genbaDay/genbaDaySorter'
import {QueryBuilder} from '@app/(apps)/sohken/class/QueryBuilder'

import {getMidnight, toUtc} from '@class/Days/date-utils/calculations'
import {formatDate} from '@class/Days/date-utils/formatters'
import Redirector from '@components/utils/Redirector'

import {addQuerySentence} from '@lib/methods/urls'
import prisma from '@lib/prisma'
import {calcGenbaDayStatus} from 'src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus'

export default async function Page(props) {
  const query = await props.searchParams
  const tomorrow = getMidnight(toUtc(new Date(query.from ?? new Date())))
  if (!query.from) {
    return (
      <Redirector
        {...{
          redirectPath: '/sohken/daily-summary' + addQuerySentence({from: formatDate(tomorrow), myPage: true}),
        }}
      />
    )
  }

  // const params = await props.params
  // const {session, scopes} = await initServerComopnent({query})

  const include = QueryBuilder.getInclude({}).genbaDay.include as any

  const genbaDayList = await prisma.genbaDay.findMany({
    where: {date: tomorrow, OR: [{status: {not: `不要`}}, {status: null}]},
    include: {
      ...include,
      // Genba: {
      //   include: {
      //     PrefCity: {},

      //     GenbaDayShift: {
      //       include: {
      //         GenbaDay: {include: {GenbaDayTaskMidTable: {}}},
      //       },
      //     },
      //     GenbaDay: {
      //       include: {
      //         GenbaDayTaskMidTable: {
      //           include: {
      //             GenbaTask: {},
      //           },
      //         },
      //       },
      //     },
      //   },
      // },
      // GenbaDayShift: {include: {User: {}, GenbaDay: {}}},
      // GenbaDayTaskMidTable: {include: {GenbaTask: {}}},
      // GenbaDaySoukenCar: {include: {SohkenCar: {}}},
    },
  })

  const allShiftBetweenDays = await prisma.genbaDayShift.findMany({
    include: {GenbaDay: {}},
    where: {genbaDayId: {in: genbaDayList.map(item => item.id)}},
  })

  // dayRemarksStateを取得（upsertで確実に存在させる）
  const dayRemarksState = await prisma.dayRemarks.upsert({
    where: {date: tomorrow},
    create: {date: tomorrow},
    update: {date: tomorrow},
    include: {
      DayRemarksFile: {},
      DayRemarksUser: {
        include: {
          User: {
            include: {
              UserRole: {
                include: {
                  RoleMaster: true,
                },
              },
            },
          },
        },
      },
    },
  })

  // usersを取得（DayRemarkComponentで使用されているロジックと同様）
  const users = await prisma.user.findMany({
    where: {
      apps: {has: `sohken`},
      // 退職日の翌日以降のユーザーを除外（退職日が設定されていない、または退職日が対象日より後のユーザーのみ）
      OR: [{retirementDate: null}, {retirementDate: {gte: tomorrow}}],
    },
    include: {
      UserRole: {include: {RoleMaster: {}}},
      GenbaDayShift: {
        where: {
          GenbaDay: {
            date: tomorrow,
          },
        },
      },
      DayRemarksUser: {
        include: {DayRemarks: {}},
        where: {DayRemarks: {date: tomorrow}},
      },
    },
    orderBy: {sortOrder: 'asc'},
  })

  // Googleカレンダー情報を取得
  const calendar = await prisma.sohkenGoogleCalendar.findMany({
    where: {date: tomorrow},
  })

  genbaDayList.sort((a, b) => {
    return genbaDaySorter(a, b)
  })

  // 人工計算を実行して、計算済みデータを各GenbaDayに追加

  const genbaIds = [...new Set(genbaDayList.map(gd => gd.genbaId))]
  const calculatedDataByGenba = await Promise.all(
    genbaIds.map(async genbaId => {
      const calculated = await calcGenbaDayStatus({genbaId})
      return {genbaId, calculated}
    })
  )

  // 計算済みデータをgenbaDayListにマージ
  const genbaDayListWithCalc = genbaDayList.map(gd => {
    const genbaCalc = calculatedDataByGenba.find(g => g.genbaId === gd.genbaId)
    const calc = genbaCalc?.calculated.find(c => c.id === gd.id)
    return {
      ...gd,
      taskDetails: calc?.taskDetails || [],
      totalOverNinku: calc?.totalOverNinku || 0,
      allAssignedNinkuTillThisDay: calc?.allAssignedNinkuTillThisDay || 0,
      allRequiredNinku: calc?.allRequiredNinku || 0,
      ninkuFullfilled: calc?.ninkuFullfilled || false,
      isLastFullfilledDay: calc?.isLastFullfilledDay || false,
    }
  })

  const records = genbaDayListWithCalc

  return (
    <DailySummaryCC {...{genbaDayList: genbaDayListWithCalc, allShiftBetweenDays, records, users, dayRemarksState, calendar}} />
  )
}
