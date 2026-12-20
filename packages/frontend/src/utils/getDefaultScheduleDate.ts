const DEFAULT_SCHEDULE_DELAY = 5 * 60 * 1_000 // 5 minutes

// datetime-local input format (local time): YYYY-MM-DDTHH:mm
export default function getDefaultScheduleDate(): string {
  const date = new Date(Date.now() + DEFAULT_SCHEDULE_DELAY)
  const pad = (value: number) => value.toString().padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
