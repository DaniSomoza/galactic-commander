import MessageModel from '../infrastructure/mongodb/models/MessageModel'

// A sort in memory or a scan would read the whole inbox in every update of a page.
it('reads a page and the counter of the inbox only with its indexes', async () => {
  await MessageModel.init()
  await MessageModel.insertMany(
    Array.from({ length: 200 }, (_, index) => ({
      playerId: index % 2 ? 'player' : 'other',
      type: 'CONQUEST_MESSAGE',
      isRead: index % 4 === 1,
      createdAt: index,
      data: { planet: 'Planet' }
    }))
  )
  const page = (await MessageModel.find({ playerId: 'player' })
    .sort({ createdAt: -1, _id: -1 })
    .skip(40)
    .limit(20)
    .explain('executionStats')) as unknown as Explain
  expect(JSON.stringify(page.queryPlanner.winningPlan)).not.toMatch(/COLLSCAN|"SORT"/)
  expect(page.executionStats).toMatchObject({ nReturned: 20, totalDocsExamined: 20 })

  for (const filter of [{ playerId: 'player' }, { playerId: 'player', isRead: false }]) {
    const count = await MessageModel.aggregate([{ $match: filter }, { $count: 'total' }]).explain(
      'executionStats'
    )
    const plan = JSON.stringify(count)
    expect(plan).toContain('COUNT_SCAN')
    expect(plan).toContain('"totalDocsExamined":0')
  }
})

type Explain = {
  queryPlanner: { winningPlan: object }
  executionStats: object
}
