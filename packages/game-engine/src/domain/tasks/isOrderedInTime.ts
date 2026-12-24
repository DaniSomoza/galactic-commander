// Immediate orders run at the last completed second, which can be earlier than the moment in which
// they were received. Work that was already due by then is finished, even if it is still pending.
function isOrderedInTime(orderedAt: Date, finishesAt: number): boolean {
  return orderedAt.getTime() < finishesAt
}

export default isOrderedInTime
