import pirates from '../../assets/races/pirates'
import { IPlayer } from '../../domain/types/IPlayer'
import { PRINCIPAL_PLANET_TEST_1 } from './planetMocks'

export const PLAYER_TEST_1_PIRATE: IPlayer = {
  user: {
    username: 'username_test_1',
    email: 'username_1@test.com'
  },
  perks: [],

  race: pirates,

  planets: {
    principal: PRINCIPAL_PLANET_TEST_1,
    colonies: [PRINCIPAL_PLANET_TEST_1]
  },

  universeId: 'Migration pending...',

  researches: {
    researched: [],
    queue: []
  }
}

const ALL_PLAYERS_MOCK = [PLAYER_TEST_1_PIRATE]

export default ALL_PLAYERS_MOCK
