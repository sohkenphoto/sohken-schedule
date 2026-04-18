import {toUtc, getMidnight} from '@class/Days/date-utils/calculations'
import {formatDate} from '@class/Days/date-utils/formatters'
import Redirector from '@components/utils/Redirector'
import {addQuerySentence} from '@lib/methods/urls'
import prisma from '@lib/prisma'
import {genbaDaySorter} from '@app/(apps)/sohken/(pages)/genbaDay/genbaDaySorter'
import SituationReportListCC from './SituationReportListCC'

export default async function SituationReportListPage(props) {
  const query = await props.searchParams

  // デフォルトは今日の日付
  const defaultDate = getMidnight()
  const from = query.from ? toUtc(query.from) : defaultDate

  // クエリパラメータが不足している場合はリダイレクト
  if (!query.from) {
    return (
      <Redirector
        {...{
          redirectPath:
            '/sohken/situation-report-list' +
            addQuerySentence({
              from: formatDate(from),
            }),
        }}
      />
    )
  }

  // 指定日の現場状況報告を取得
  const situationReports = await prisma.genbaSituationReport.findMany({
    where: {
      date: from,
    },
    include: {
      User: {
        select: {
          id: true,
          name: true,
        },
      },
      Genba: {
        select: {
          id: true,
          name: true,
          construction: true,
          PrefCity: {
            select: {
              pref: true,
              city: true,
            },
          },
        },
      },
      RemainingWork: {
        orderBy: {sortOrder: 'asc'},
      },
    },
    orderBy: {createdAt: 'desc'},
  })

  // 指定日のGenbaDayを取得（マイページと同等の並び順のため）
  const genbaDays = await prisma.genbaDay.findMany({
    where: {
      date: from,
      OR: [{status: {not: `不要`}}, {status: null}],
    },
    include: {
      Genba: {
        include: {
          PrefCity: true,
        },
      },
      GenbaDayShift: {
        include: {
          User: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })

  // マイページと同等の並び順でソート
  genbaDays.sort((a: any, b: any) => {
    return genbaDaySorter(a, b)
  })

  // 現場状況報告を現場順に並び替え
  const sortedReports = situationReports.sort((a, b) => {
    const aGenbaIndex = genbaDays.findIndex(gd => gd.genbaId === a.genbaId)
    const bGenbaIndex = genbaDays.findIndex(gd => gd.genbaId === b.genbaId)

    if (aGenbaIndex === -1 && bGenbaIndex === -1) return 0
    if (aGenbaIndex === -1) return 1
    if (bGenbaIndex === -1) return -1

    return aGenbaIndex - bGenbaIndex
  })

  return (
    <SituationReportListCC
      {...{
        query,
        situationReports: sortedReports,
        genbaDays,
        selectedDate: from,
      }}
    />
  )
}

