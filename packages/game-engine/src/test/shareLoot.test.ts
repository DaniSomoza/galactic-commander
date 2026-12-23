import shareLoot from '../domain/fleets/shareLoot'

test('loot respects whole stock, capacity, largest remainders and stable ties', () => {
  expect(shareLoot(101.9, [0, 100, 300])).toEqual([0, 25, 76])
  expect(shareLoot(1, [5, 5])).toEqual([1, 0])
  expect(shareLoot(100, [12, 0, 37])).toEqual([12, 0, 37])
  expect(shareLoot(100, [0, 0])).toEqual([0, 0])
  expect(shareLoot(0, [100])).toEqual([0])
  expect(shareLoot(10000000001, [10000000000, 10000000000])).toEqual([5000000001, 5000000000])
})
