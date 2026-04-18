// テスト用の現場状況報告データを作成するスクリプト
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function createTestSituationReports() {
 try {
  console.log('🚀 テスト用現場状況報告データを作成中...')

  // 今日の日付
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // テスト用ユーザーを取得
  const users = await prisma.user.findMany({
   where: { apps: { has: 'sohken' } },
   take: 3
  })

  // テスト用現場を取得
  const genbas = await prisma.genba.findMany({
   where: { archived: { not: true } },
   take: 2
  })

  if (users.length === 0 || genbas.length === 0) {
   console.log('❌ テスト用のユーザーまたは現場が見つかりません')
   return
  }

  // 色の選択肢
  const colors = ['red', 'blue', 'green', 'yellow', 'black']

  // テストデータを作成
  for (let i = 0; i < Math.min(users.length, genbas.length); i++) {
   const user = users[i]
   const genba = genbas[i]

   // 現場状況報告を作成
   const report = await prisma.genbaSituationReport.upsert({
    where: {
     unique_date_genbaId_userId_situation: {
      date: today,
      genbaId: genba.id,
      userId: user.id
     }
    },
    create: {
     date: today,
     genbaId: genba.id,
     userId: user.id,
     projectName: `${user.name}GP`,
     genbaName: genba.name,
     endTime: '17:00',
     companyArrival: '18:00',
     RemainingWork: {
      create: [
       {
        content: '外壁塗装の下地処理が必要',
        color: colors[0],
        sortOrder: 0
       },
       {
        content: '配管工事の最終確認',
        color: colors[1],
        sortOrder: 1
       },
       {
        content: '清掃作業',
        color: colors[2],
        sortOrder: 2
       }
      ]
     }
    },
    update: {
     projectName: `${user.name}GP`,
     genbaName: genba.name,
     endTime: '17:00',
     companyArrival: '18:00'
    }
   })

   console.log(`✅ ${user.name} - ${genba.name} の報告を作成しました`)
  }

  console.log('🎉 テストデータの作成が完了しました！')

 } catch (error) {
  console.error('❌ エラーが発生しました:', error)
 } finally {
  await prisma.$disconnect()
 }
}

// スクリプトを実行
createTestSituationReports()
