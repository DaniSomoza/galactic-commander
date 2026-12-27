export const HOUR = 3_600_000

const getStartOfHour = (time: number) => Math.floor(time / HOUR) * HOUR

export default getStartOfHour
