import resolveBattle from 'game-engine/src/domain/combat/resolveBattle'
import type { Force } from 'game-engine/src/domain/combat/combat'

self.onmessage = ({ data }: { data: { forces: Force[]; seed: number } }) => {
  self.postMessage(resolveBattle(data.forces, data.seed))
}
