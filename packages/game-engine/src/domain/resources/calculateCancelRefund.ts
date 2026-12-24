import getSecond from '../shared/getSecond'

// The fixed part of the penalty is 10%. The rest grows with the time that has passed.
const MAX_REFUND_PERCENTAGE = 90

type CancelledWork = {
  resourceCost: number
  duration: number
  remainingTime: number
}

function calculateCancelRefund({ resourceCost, duration, remainingTime }: CancelledWork): number {
  // Work finishes on a whole second, so its real duration is rounded too.
  const totalTime = getSecond(duration)
  if (totalTime <= 0) {
    return 0
  }

  const pendingTime = Math.min(Math.max(remainingTime, 0), totalTime)

  return Math.floor((resourceCost * MAX_REFUND_PERCENTAGE * pendingTime) / (100 * totalTime))
}

export default calculateCancelRefund
