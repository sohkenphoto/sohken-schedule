import {chain_shinsei_hacchu_notifyWhenUpdate} from 'src/non-common/(chains)/shinsei/chain_shinsei_hacchu_notifyWhenUpdate'
import {chain_shinsei_kyuka_notifyWhenUpdate} from 'src/non-common/(chains)/shinsei/chain_shinsei_kyuka_notifyWhenUpdate'
import {prismaMethodType, PrismaModelNames} from '@cm/types/prisma-types'
import {requestResultType} from '@cm/types/types'

import {Approval} from '@prisma/client'
import {chain_sohken_genbaDayUpdateChain} from 'src/non-common/(chains)/getGenbaScheduleStatus/chain_sohken_genbaDayUpdateChain'
import prisma from '@lib/prisma'

type chainType = {
  [key in PrismaModelNames]?: {
    when: prismaMethodType[]
    do: (props: {res: requestResultType; queryObject: any}) => Promise<requestResultType>
  }[]
}
// genbaDayIdからgenbaIdを取得してチェーンを発動するヘルパー関数
const getGenbaIdFromGenbaDayId = async (genbaDayId: number): Promise<number | null> => {
  const genbaDay = await prisma.genbaDay.findUnique({
    where: {id: genbaDayId},
    select: {genbaId: true},
  })
  return genbaDay?.genbaId ?? null
}

// queryObject.whereからgenbaDayIdを取得するヘルパー関数
const getGenbaDayIdsFromWhere = async (model: string, where: any): Promise<number[]> => {
  const genbaDayIds: number[] = []

  // where.genbaDayIdから直接取得できる場合
  if (where.genbaDayId) {
    if (typeof where.genbaDayId === 'number') {
      genbaDayIds.push(where.genbaDayId)
    } else if (where.genbaDayId.in && Array.isArray(where.genbaDayId.in)) {
      genbaDayIds.push(...where.genbaDayId.in)
    } else if (where.genbaDayId.equals !== undefined) {
      genbaDayIds.push(where.genbaDayId.equals)
    }
  }

  // where.genbaDayIdが取得できない場合、削除対象のレコードを取得してgenbaDayIdを抽出
  if (genbaDayIds.length === 0 && where) {
    const prismaModel = prisma[model as keyof typeof prisma] as any
    if (prismaModel && typeof prismaModel.findMany === 'function') {
      const records = await prismaModel.findMany({
        where,
        select: {genbaDayId: true},
      })
      const extractedIds = records.map((r: any) => r.genbaDayId).filter((id: any) => id !== undefined)
      genbaDayIds.push(...extractedIds)
    }
  }

  return genbaDayIds
}

export const prismaChain: chainType = {
  genbaDay: [
    {
      when: [`upsert`, `update`, `create`],
      do: async ({res, queryObject}) => {
        // activeの計算は累積計算であり、isLastFullfilledDayより後の日をactive: falseにする必要があるため、
        // 単一のgenbaDayが更新されたときにも全日程を再計算・更新する必要がある
        // genbaDayIdを指定しないことで、全日程を更新する
        await chain_sohken_genbaDayUpdateChain({
          genbaId: res.result.genbaId,
          // genbaDayIdを省略して全日程を更新
        })
        return res
      },
    },
  ],

  // genbaDayTaskMidTable: [
  //   {
  //     when: [`upsert`, `update`, `create`, `delete`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayId = res.result?.genbaDayId
  //       if (genbaDayId) {
  //         const genbaId = await getGenbaIdFromGenbaDayId(genbaDayId)
  //         if (genbaId) {
  //           await chain_sohken_genbaDayUpdateChain({
  //             genbaId,
  //             genbaDayId,
  //           })
  //         }
  //       }
  //       return res
  //     },
  //   },
  //   {
  //     when: [`deleteMany`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayIds = await getGenbaDayIdsFromWhere('genbaDayTaskMidTable', queryObject.where)
  //       if (genbaDayIds.length > 0) {
  //         // 複数のgenbaDayIdがある場合、それぞれのgenbaIdを取得
  //         const genbaIds = await Promise.all(genbaDayIds.map(async genbaDayId => await getGenbaIdFromGenbaDayId(genbaDayId)))
  //         const uniqueGenbaIds = [...new Set(genbaIds.filter((id): id is number => id !== null))]

  //         // 各genbaIdに対してチェーンを発動（全日程を更新）
  //         await Promise.all(
  //           uniqueGenbaIds.map(async genbaId => {
  //             await chain_sohken_genbaDayUpdateChain({genbaId})
  //           })
  //         )
  //       }
  //       return res
  //     },
  //   },
  // ],

  // genbaDayShift: [
  //   {
  //     when: [`upsert`, `update`, `create`, `delete`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayId = res.result?.genbaDayId
  //       if (genbaDayId) {
  //         const genbaId = await getGenbaIdFromGenbaDayId(genbaDayId)
  //         if (genbaId) {
  //           await chain_sohken_genbaDayUpdateChain({
  //             genbaId,
  //             genbaDayId,
  //           })
  //         }
  //       }
  //       return res
  //     },
  //   },
  //   {
  //     when: [`deleteMany`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayIds = await getGenbaDayIdsFromWhere('genbaDayShift', queryObject.where)
  //       if (genbaDayIds.length > 0) {
  //         // 複数のgenbaDayIdがある場合、それぞれのgenbaIdを取得
  //         const genbaIds = await Promise.all(genbaDayIds.map(async genbaDayId => await getGenbaIdFromGenbaDayId(genbaDayId)))
  //         const uniqueGenbaIds = [...new Set(genbaIds.filter((id): id is number => id !== null))]

  //         // 各genbaIdに対してチェーンを発動（全日程を更新）
  //         await Promise.all(
  //           uniqueGenbaIds.map(async genbaId => {
  //             await chain_sohken_genbaDayUpdateChain({genbaId})
  //           })
  //         )
  //       }
  //       return res
  //     },
  //   },
  // ],

  // genbaDaySoukenCar: [
  //   {
  //     when: [`upsert`, `update`, `create`, `delete`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayId = res.result?.genbaDayId
  //       if (genbaDayId) {
  //         const genbaId = await getGenbaIdFromGenbaDayId(genbaDayId)
  //         if (genbaId) {
  //           await chain_sohken_genbaDayUpdateChain({
  //             genbaId,
  //             genbaDayId,
  //           })
  //         }
  //       }
  //       return res
  //     },
  //   },
  //   {
  //     when: [`deleteMany`],
  //     do: async ({res, queryObject}) => {
  //       const genbaDayIds = await getGenbaDayIdsFromWhere('genbaDaySoukenCar', queryObject.where)
  //       if (genbaDayIds.length > 0) {
  //         // 複数のgenbaDayIdがある場合、それぞれのgenbaIdを取得
  //         const genbaIds = await Promise.all(genbaDayIds.map(async genbaDayId => await getGenbaIdFromGenbaDayId(genbaDayId)))
  //         const uniqueGenbaIds = [...new Set(genbaIds.filter((id): id is number => id !== null))]

  //         // 各genbaIdに対してチェーンを発動（全日程を更新）
  //         await Promise.all(
  //           uniqueGenbaIds.map(async genbaId => {
  //             await chain_sohken_genbaDayUpdateChain({genbaId})
  //           })
  //         )
  //       }
  //       return res
  //     },
  //   },
  // ],

  // approval: [
  //   {
  //     when: [`upsert`, `update`, `create`, `updateMany`],
  //     do: async ({res, queryObject}) => {
  //       const data: Approval = res.result
  //       if (data.type === '発注') {
  //         await chain_shinsei_hacchu_notifyWhenUpdate({purchaseRequestId: res.result.purchaseRequestId})
  //       } else if (data.type === '休暇') {
  //         await chain_shinsei_kyuka_notifyWhenUpdate({leaveRequestId: res.result.leaveRequestId})
  //       }
  //       return res
  //     },
  //   },
  // ],
}
