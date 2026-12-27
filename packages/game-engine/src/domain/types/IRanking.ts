export type RankingPlayer = {
  username: string
  raceName: string
  allianceName?: string
  points: {
    total: number
    researches: number
    units: number
    battles: number
  }
}
