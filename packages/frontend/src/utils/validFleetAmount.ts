export default function validFleetAmount(value: string, available: number, minimum = 1) {
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= minimum && n <= available
}
