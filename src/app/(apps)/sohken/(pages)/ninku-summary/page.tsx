import {toUtc} from '@class/Days/date-utils/calculations'
import {formatDate} from '@class/Days/date-utils/formatters'
import Redirector from '@components/utils/Redirector'
import {addQuerySentence} from '@lib/methods/urls'
import prisma from '@lib/prisma'

export default async function NinkuSummaryPage(props) {
  const query = await props.searchParams

  // デフォルトの期間設定（過去30日間）
  const defaultFrom = new Date()
  defaultFrom.setDate(defaultFrom.getDate() - 30)

  const from = query.from ? toUtc(query.from) : defaultFrom
  const to = query.to ? toUtc(query.to) : new Date()

  // クエリパラメータが不足している場合はリダイレクト
  if (!query.from || !query.to) {
    return (
      <Redirector
        {...{
          redirectPath:
            '/sohken/ninku-summary' +
            addQuerySentence({
              from: formatDate(from),
              to: formatDate(to),
              ...(query.genbaId && {genbaId: query.genbaId}),
            }),
        }}
      />
    )
  }

  // 現場一覧を取得（フィルター用）
  const genbaList = await prisma.genba.findMany({
    where: {archived: {not: true}},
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
    orderBy: {name: 'asc'},
  })

  return <></>
  // return (
  //   <NinkuSummaryCC
  //     {...{
  //       query,
  //       genbaList,
  //       initialPeriod: {
  //         from: formatDate(from),
  //         to: formatDate(to),
  //       },
  //     }}
  //   />
  // )
}
