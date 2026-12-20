import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'

import { IBonus } from 'game-engine/dist/domain/types/IBonus'
import { PlayerPerkType } from 'game-api-microservice/src/types/Player'
import computedBonus, {
  bonusTypes,
  percentageBonusType
} from 'game-engine/src/domain/bonus/computedBonus'

import Bonus from '../bonus/Bonus'

type PlayerPerksSectionProps = {
  playerPerks?: PlayerPerkType[]
  isLoading?: boolean
}

// TODO: remove this component
function PlayerPerksSection({ playerPerks, isLoading }: PlayerPerksSectionProps) {
  const playerBonus = Object.keys(bonusTypes).reduce((playerBonus: IBonus, bonusName) => {
    ;(playerBonus[bonusName as keyof IBonus] as number) = computedBonus(
      playerPerks || [],
      bonusName as keyof typeof percentageBonusType
    )

    const isPercentageBonus = !!percentageBonusType[bonusName as keyof typeof percentageBonusType]

    // adjust % label for player perks
    if (isPercentageBonus) {
      ;(playerBonus[bonusName as keyof IBonus] as number) -= 100
    }

    return playerBonus
  }, {})

  return (
    <Paper variant="outlined">
      <Stack
        direction={'row'}
        sx={{
          flexWrap: 'wrap',
          gap: 1,
          paddingTop: 1,
          paddingBottom: 1,
          justifyContent: 'center'
        }}
      >
        {Object.keys(bonusTypes).map((bono) => (
          <Bonus
            key={bono}
            size="large"
            bono={bono}
            bonusValue={playerBonus[bono as keyof IBonus] as number}
            isLoading={isLoading || !playerPerks}
            sources={playerPerks?.filter((playerPerk) => playerPerk.bonus[bono as keyof IBonus])}
          />
        ))}
      </Stack>
    </Paper>
  )
}

export default PlayerPerksSection
