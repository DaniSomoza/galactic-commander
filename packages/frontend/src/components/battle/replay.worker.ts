import { replayImpacts, type BattleResult } from 'game-engine/src/domain/combat/resolveBattle'

export type ReplayRequest = Pick<BattleResult, 'seed' | 'stacks' | 'version'> & {
  turn: number
  page: number
}

self.onmessage = ({ data }: MessageEvent<ReplayRequest>) => {
  self.postMessage(replayImpacts(data, data.turn, data.page))
}
