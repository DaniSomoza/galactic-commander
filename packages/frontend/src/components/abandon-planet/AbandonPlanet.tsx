import { useState } from 'react'

import { PlanetType } from 'game-api-microservice/src/types/Planet'

import AbandonPlanetButton from './AbandonPlanetButton'
import AbandonPlanetDialog from './AbandonPlanetDialog'

type AbandonPlanetProps = {
  planet: PlanetType
}

// Button of the selected colony. What is lost is confirmed in a dialog.
function AbandonPlanet({ planet }: AbandonPlanetProps) {
  // The dialog keeps its planet, so it can explain an error after the colony is lost and the
  // principal planet is selected.
  const [planetToAbandon, setPlanetToAbandon] = useState<PlanetType>()

  return (
    <>
      <AbandonPlanetButton planet={planet} onClick={() => setPlanetToAbandon(planet)} />

      {planetToAbandon && (
        <AbandonPlanetDialog
          planet={planetToAbandon}
          onClose={() => setPlanetToAbandon(undefined)}
        />
      )}
    </>
  )
}

export default AbandonPlanet
