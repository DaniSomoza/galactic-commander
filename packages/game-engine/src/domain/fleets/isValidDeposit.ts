export default function isValidDeposit(deposit: number | undefined, cargo: number) {
  return deposit !== undefined && Number.isSafeInteger(deposit) && deposit >= 0 && deposit <= cargo
}
