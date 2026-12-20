import getSecond from '../../domain/shared/getSecond'
import { IUniverse } from '../../domain/types/IUniverse'

const universe: IUniverse = {
  name: 'alfa-universe',
  lastProcessedTime: getSecond(new Date().getTime()),
  isProcessingInProgress: false
}

export default universe
