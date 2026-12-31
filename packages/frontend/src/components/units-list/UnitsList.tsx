import { useState } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'

import { UnitType, UnitTypes } from 'game-api-microservice/src/types/Unit'
import checkUnitRequirements from 'game-engine/src/domain/units/checkUnitRequirements'
import isHeroAlreadyBuild from 'game-engine/src/domain/units/isHeroAlreadyBuild'
import { PlanetType } from 'game-api-microservice/src/types/Planet'

import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import Loader from '../../components/loader/Loader'
import UnitStats from '../../components/unit-stats/UnitStats'
import BuildUnitsDialog from '../../components/dialogs/BuildUnitsDialog'
import UnitRequirements from '../../components/unit-requirements/UnitRequirements'
import UnitBonus from '../../components/unit-bonus/UnitBonus'
import UnitCard from '../../components/unit-card/UnitCard'
import isPlayerCapturedShip from '../../utils/isPlayerCapturedShip'
import { useFleet } from '../../store/FleetContext'

type UnitsListProp = {
  unitType: UnitTypes
}

const path: Record<UnitTypes, keyof PlanetType['unitBuild']> = {
  TROOP: 'troops',
  SPACESHIP: 'spaceships',
  DEFENSE: 'defenses'
}

function UnitsList({ unitType }: UnitsListProp) {
  const { translate } = useTranslations()

  const [unitToBuild, setUnitToBuild] = useState<UnitType>()

  const { player, isPlayerLoading, selectedPlanet } = usePlayer()
  const { unitsInThePlanet } = useFleet()

  if (!player || isPlayerLoading || !selectedPlanet) {
    return <Loader isLoading />
  }

  const catalog = [...selectedPlanet.units, ...player.race.units].filter(
    (unit) => unit.type === unitType
  )
  const catalogNames = new Set(catalog.map(({ name }) => name))

  // captured, or brought from another planet: the player can use them, but not build them here
  const otherUnits = unitsInThePlanet
    .filter(
      ({ unit, amount }) => unit.type === unitType && amount > 0 && !catalogNames.has(unit.name)
    )
    .map(({ unit }) => ({ unit, unitRequirements: undefined }))

  // First the unlocked units and then the locked ones. In each group, first the unit that needs more
  // research levels. Units with the same levels keep the order of the catalogue.
  const catalogUnits = catalog
    .map((unit) => {
      const unitRequirements = checkUnitRequirements(unit, player)
      const requiredLevels = unitRequirements.requirements.reduce(
        (total, { level }) => total + level,
        0
      )
      return { unit, unitRequirements, requiredLevels }
    })
    .sort(
      (a, b) =>
        Number(b.unitRequirements.isUnitAvailable) - Number(a.unitRequirements.isUnitAvailable) ||
        b.requiredLevels - a.requiredLevels
    )

  const activeBuildUnits = selectedPlanet.unitBuild[path[unitType]].activeBuild

  return (
    <>
      <Stack
        direction={'column'}
        sx={{
          gap: 2,
          marginTop: 1
        }}
      >
        {/* only the units of the catalogue have requirements, because only they can be built here */}
        {[...catalogUnits, ...otherUnits].map(({ unit, unitRequirements }) => {
          const unitInThePlanet = unitsInThePlanet.find(
            (unitInThePlanet) => unitInThePlanet.unit.name === unit.name
          )
          const amount = unitInThePlanet?.amount || 0

          return (
            <Paper key={unit.name} variant="outlined">
              <Stack direction={'row'}>
                <Box>
                  {/* Image Part */}
                  <UnitCard
                    disableBorder
                    unit={unit}
                    amount={amount}
                    height={230}
                    width={230}
                    isAvailable={!unitRequirements || unitRequirements.isUnitAvailable}
                    isCaptured={isPlayerCapturedShip(unit, player)}
                  />

                  {/* Unit bonus Part */}
                  {Object.keys(unit.bonus).length > 0 && (
                    <Box
                      sx={{
                        padding: 1,
                        paddingBottom: 0
                      }}
                    >
                      <UnitBonus bonus={unit.bonus} />
                    </Box>
                  )}
                </Box>

                {/* stats Part */}
                <Stack
                  sx={{
                    alignItems: 'flex-start',
                    gap: 1,
                    padding: 1
                  }}
                >
                  <UnitStats unit={unit} player={player} />

                  {unitRequirements && (
                    <UnitRequirements
                      unitRequirements={unitRequirements}
                      unit={unit}
                      planetName={selectedPlanet.name}
                    />
                  )}
                </Stack>
              </Stack>

              {/* description Part */}
              <Box
                sx={{
                  padding: 1
                }}
              >
                <Paper variant="outlined">
                  <Typography
                    sx={{
                      padding: 1,
                      fontSize: 13
                    }}
                  >
                    {translate(unit.description)}
                  </Typography>
                </Paper>
              </Box>

              {/* action buttons Part */}
              {unitRequirements && (
                <Stack
                  direction={'row'}
                  sx={{
                    flexGrow: 1,
                    justifyContent: 'flex-end',
                    alignItems: 'flex-end',
                    gap: 1,
                    padding: 1,
                    paddingTop: 0
                  }}
                >
                  <Button variant="outlined" size="small">
                    {translate('GAME_BUILD_UNITS_PAGE_BUILD_UNITS_SCHEDULE_BUTTON')}
                  </Button>

                  {activeBuildUnits ? (
                    <Button variant="contained" size="small" onClick={() => setUnitToBuild(unit)}>
                      {translate('GAME_BUILD_UNITS_PAGE_BUILD_UNITS_QUEUE_BUTTON')}
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      size="small"
                      disabled={
                        !unitRequirements.isUnitAvailable || isHeroAlreadyBuild(unit, player.units)
                      }
                      onClick={() => setUnitToBuild(unit)}
                    >
                      {translate('GAME_BUILD_UNITS_PAGE_START_BUILD_UNITS_BUTTON')}
                    </Button>
                  )}
                </Stack>
              )}
            </Paper>
          )
        })}
      </Stack>

      {unitToBuild && (
        <BuildUnitsDialog
          unitToBuild={unitToBuild}
          setUnitToBuild={setUnitToBuild}
          isOpen={!!unitToBuild}
        />
      )}
    </>
  )
}

export default UnitsList
