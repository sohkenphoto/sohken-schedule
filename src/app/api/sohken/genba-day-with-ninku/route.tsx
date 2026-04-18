'use server'
import {NextResponse} from 'next/server'
import {calcGenbaDayStatusBatch} from 'src/non-common/(chains)/getGenbaScheduleStatus/calcGenbaDayStatus'

/**
 * GenbaDayの人工計算データを返すAPIルート
 * クライアント側のColBuilderなどから使用される
 *
 * バッチ処理対応: 複数genbaIdを1回のSQLで処理してN+1問題を解消
 */
export async function GET(request: Request) {
  try {
    const {searchParams} = new URL(request.url)
    const genbaIds = searchParams.get('genbaIds')

    if (!genbaIds) {
      return NextResponse.json({error: 'genbaIds parameter is required'}, {status: 400})
    }

    const genbaIdArray = genbaIds.split(',').map(id => parseInt(id, 10))

    // バッチ処理で全genbaIdの計算を1回で実行
    const allCalculatedData = await calcGenbaDayStatusBatch({genbaIds: genbaIdArray})

    // レスポンスの形式を整形
    const result = allCalculatedData.map(calc => ({
      genbaDayId: calc.id,
      genbaId: calc.genbaId,
      taskDetails: calc.taskDetails,
      totalOverNinku: calc.totalOverNinku,
      allAssignedNinkuTillThisDay: calc.allAssignedNinkuTillThisDay,
      allRequiredNinku: calc.allRequiredNinku,
      ninkuFullfilled: calc.ninkuFullfilled,
      isLastFullfilledDay: calc.isLastFullfilledDay,
      active: calc.active, // 計算結果のactiveを含める
    }))

    return NextResponse.json(result)
  } catch (error) {
    console.error('genba-day-with-ninku API error:', error)
    return NextResponse.json({error: 'Internal server error'}, {status: 500})
  }
}
