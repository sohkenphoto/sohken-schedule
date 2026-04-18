'use client'
import {basePath} from '@lib/methods/common'
import useSWR from 'swr'

/**
 * useGenbaDayNinkuCalc - 現場の人工計算データを取得するカスタムフック
 *
 * 指定されたgenbaIdの計算済みデータを取得し、genbaDayIdでマッピング可能な形式で返す
 */
export const useGenbaDayNinkuCalc = ({genbaId}: {genbaId: number | undefined}) => {
  const {data, error, isLoading, mutate} = useSWR(
    genbaId ? `${basePath}/api/sohken/genba-day-with-ninku?genbaIds=${genbaId}` : null,
    async (url: string) => {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error('Failed to fetch ninku calculation data')
      }
      return response.json()
    },
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000, // 1分間キャッシュ
    }
  )

  // genbaDayIdでマッピング可能な形式に変換
  const calcDataMap = new Map<number, any>()
  if (data && Array.isArray(data)) {
    data.forEach(item => {
      calcDataMap.set(item.genbaDayId, item)
    })
  }

  return {
    calcDataMap,
    isLoading,
    error,
    mutate,
  }
}
