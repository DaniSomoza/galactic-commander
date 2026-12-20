import { useState, Dispatch, SetStateAction } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import CloseIcon from '@mui/icons-material/Close'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Paper from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import TextField from '@mui/material/TextField'
import InputAdornment from '@mui/material/InputAdornment'
import StarsIcon from '@mui/icons-material/Stars'
import BoltRoundedIcon from '@mui/icons-material/BoltRounded'
import AlarmIcon from '@mui/icons-material/Alarm'
import DiamondIcon from '@mui/icons-material/Diamond'
import GroupIcon from '@mui/icons-material/Group'
import RocketIcon from '@mui/icons-material/Rocket'
import FortIcon from '@mui/icons-material/Fort'

import { UnitType, UnitTypes } from 'game-api-microservice/src/types/Unit'
import isHeroAlreadyBuild from 'game-engine/src/domain/units/isHeroAlreadyBuild'
import computedBonus from 'game-engine/src/domain/bonus/computedBonus'
import calculateMaxPlayerEnergy from 'game-engine/src/domain/units/calculateMaxPlayerEnergy'
import calculateCurrentPlayerEnergy from 'game-engine/src/domain/units/calculateCurrentPlayerEnergy'
import calculateCurrentPlayerPopulation from 'game-engine/src/domain/units/calculateCurrentPlayerPopulation'
import calculateMaxPlayerPopulation from 'game-engine/src/domain/units/calculateMaxPlayerPopulation'
import checkUnitRequirements from 'game-engine/src/domain/units/checkUnitRequirements'
import { IBonus } from 'game-engine/src/domain/types/IBonus'

import { useBuildUnits } from '../../store/buildUnitsContext'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import formatTimer from '../../utils/formatTimer'
import formatNumber from '../../utils/formatNumber'
import millisToSeconds from '../../utils/millisToSeconds'
import UnitStats from '../unit-stats/UnitStats'
import { usePlayerResources } from '../../store/PlayerResourcesContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import { useTheme } from '../../store/ThemeContext'
import UnitRequirements from '../unit-requirements/UnitRequirements'
import UnitBonus from '../unit-bonus/UnitBonus'
import UnitCard from '../unit-card/UnitCard'
import { useFleet } from '../../store/FleetContext'

type BuildUnitDialogProps = {
  unitToBuild: UnitType
  setUnitToBuild: Dispatch<SetStateAction<UnitType | undefined>>
  isOpen: boolean
}

const unitIcon = {
  TROOP: GroupIcon,
  SPACESHIP: RocketIcon,
  DEFENSE: FortIcon
}

const MAX_INPUT_AMOUNT = 10_000_000

function BuildUnitsDialog({ unitToBuild, isOpen, setUnitToBuild }: BuildUnitDialogProps) {
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [amount, setAmount] = useState<number>(unitToBuild.isHero ? 1 : 0)

  const { theme } = useTheme()

  const { translate } = useTranslations()

  const { selectedPlanet, player } = usePlayer()

  const { resources } = usePlayerResources()

  const {
    starBuildUnits,
    updateBuildUnitsQueue,
    activeBuildTroops,
    activeBuildSpaceships,
    activeBuildDefenses
  } = useBuildUnits()

  const { unitsInThePlanet } = useFleet()

  const UnitIconComponent = unitIcon[unitToBuild.type]

  const resourceCost = amount * unitToBuild.resourceCost
  const currentPopulation = player
    ? calculateCurrentPlayerPopulation(player, player.units, player.fleets)
    : 0
  const predictedPopulation = currentPopulation + amount
  const maxPlayerPopulation = calculateMaxPlayerPopulation(player!)
  const currentEnergy = player
    ? calculateCurrentPlayerEnergy(player, player.units, player.fleets)
    : 0
  const predictedEnergy = currentEnergy + unitToBuild.energyCost * amount
  const maxPlayerEnergy = calculateMaxPlayerEnergy(player!)

  const selectedPlanetLabel = formatCoordinatesLabel(selectedPlanet!.coordinates)
  const planetResources = resources[selectedPlanetLabel]

  const isValidAmount = unitToBuild.isHero ? amount === 1 : amount >= 1
  const hasEnoughResources = planetResources >= resourceCost
  const isValidPopulation =
    unitToBuild.type !== 'TROOP' || maxPlayerPopulation >= predictedPopulation
  const isValidEnergy = maxPlayerEnergy >= predictedEnergy

  const unitRequirements = checkUnitRequirements(unitToBuild, player!)

  async function performUpdateBuildUnitsQueue() {
    setIsLoading(true)
    await updateBuildUnitsQueue(unitToBuild.name, amount, unitToBuild.type)
    setIsLoading(false)
    setAmount(0)
    handleClose()
  }

  async function performStartBuildUnits() {
    setIsLoading(true)
    await starBuildUnits(unitToBuild.name, amount)
    setIsLoading(false)
    setAmount(0)
    handleClose()
  }

  function handleClose() {
    setUnitToBuild(undefined)
  }

  const buildUnitsPerk: Record<UnitTypes, keyof IBonus> = {
    TROOP: 'TROOPS_TRAINING_BONUS',
    SPACESHIP: 'TROOPS_TRAINING_BONUS',
    DEFENSE: 'TROOPS_TRAINING_BONUS'
  }

  const buildUnitBonus = computedBonus(player!.perks, buildUnitsPerk[unitToBuild.type])
  const buildUnitDuration = millisToSeconds(unitToBuild.buildBaseTime * (100 / buildUnitBonus))

  const amountOfUnitsInThePlanet =
    unitsInThePlanet.find(({ unit }) => unit.name === unitToBuild.name)?.amount || 0

  const error = getErrorLabel({
    isValidAmount,
    hasEnoughResources,
    isValidPopulation,
    isValidEnergy
  })

  const showErrorLabel = !!amount && !!error
  const showQueueButton =
    (unitToBuild.type === 'TROOP' && activeBuildTroops) ||
    (unitToBuild.type === 'SPACESHIP' && activeBuildSpaceships) ||
    (unitToBuild.type === 'DEFENSE' && activeBuildDefenses)

  return (
    <Dialog onClose={handleClose} open={isOpen}>
      <DialogTitle sx={{ m: 0, p: 2 }} id="customized-dialog-title">
        Build {translate(unitToBuild.name)}
      </DialogTitle>
      <IconButton
        aria-label="close"
        onClick={handleClose}
        sx={(theme) => ({
          position: 'absolute',
          right: 8,
          top: 8,
          color: theme.palette.grey[500]
        })}
      >
        <CloseIcon />
      </IconButton>

      <DialogContent dividers>
        <Paper>
          <Stack
            direction={'row'}
            sx={{
              padding: 1,
              justifyContent: 'center'
            }}
          >
            <UnitCard
              height={230}
              width={230}
              unit={unitToBuild}
              amount={amountOfUnitsInThePlanet}
              isAvailable
            />
          </Stack>
        </Paper>

        <Paper sx={{ marginTop: 1, padding: 1 }}>
          <Typography
            sx={{
              fontSize: 14
            }}
          >
            {translate(unitToBuild.description)}
          </Typography>
        </Paper>

        <Paper sx={{ marginTop: 1 }}>
          <Stack
            direction={'row'}
            sx={{
              gap: 1,
              padding: 1,
              justifyContent: 'center'
            }}
          >
            <Box
              sx={{
                flexBasis: '50%'
              }}
            >
              <Stack
                sx={{
                  gap: 1
                }}
              >
                {/* Requirements Part */}
                <UnitRequirements unitRequirements={unitRequirements} unitName={unitToBuild.name} />

                {/* Unit bonus */}
                <UnitBonus bonus={unitToBuild.bonus} />
              </Stack>
            </Box>

            {/* Stats Part */}
            <Box
              sx={{
                flexBasis: '50%'
              }}
            >
              <UnitStats unit={unitToBuild} player={player!} />
            </Box>
          </Stack>
        </Paper>

        {/* TODO: ADD TOOLTIP */}
        {/* TODO: ADD 25% button... */}

        <Box
          sx={{
            minHeight: 120,
            marginTop: 1
          }}
        >
          <Paper sx={{ padding: 1 }}>
            <Stack
              direction={'row'}
              sx={{
                justifyContent: 'space-between',
                gap: 1
              }}
            >
              <Box
                sx={{
                  flexBasis: '50%'
                }}
              >
                <Box
                  sx={{
                    paddingBottom: 0,
                    paddingTop: 2
                  }}
                >
                  <TextField
                    label={'Amount of units to build'}
                    helperText={showErrorLabel ? error : ''}
                    disabled={unitToBuild.isHero}
                    fullWidth
                    placeholder="type an amount"
                    error={showErrorLabel}
                    value={amount || ''}
                    onChange={(event) => {
                      const value = Number(event.target.value)
                      const isNaN = Number.isNaN(value)

                      if (!isNaN) {
                        const isMax = value >= MAX_INPUT_AMOUNT

                        setAmount(isMax ? MAX_INPUT_AMOUNT : value)
                      }
                    }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Stack
                              direction={'row'}
                              sx={{
                                gap: 0.5,
                                alignItems: 'center'
                              }}
                            >
                              {unitToBuild.isHero && <StarsIcon color="info" />}
                              <UnitIconComponent fontSize="small" />
                            </Stack>
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <Tooltip title={'max amount of units'} arrow placement="top">
                              <Button
                                aria-label={'max amount of units'}
                                variant="outlined"
                                disabled={unitToBuild.isHero}
                                onClick={() =>
                                  setAmount(
                                    getMaxAmountOfUnits({
                                      unit: unitToBuild,
                                      currentPopulation,
                                      currentEnergy,
                                      maxPlayerPopulation,
                                      maxPlayerEnergy,
                                      planetResources
                                    })
                                  )
                                }
                                size="small"
                              >
                                MAX
                              </Button>
                            </Tooltip>
                          </InputAdornment>
                        )
                      }
                    }}
                  />
                </Box>
              </Box>

              <Box
                sx={{
                  flexBasis: '50%'
                }}
              >
                <Stack
                  direction={'row'}
                  sx={{
                    justifyContent: 'center',
                    gap: 0.5
                  }}
                >
                  <Stack
                    sx={{
                      flexBasis: '50%',
                      gap: 0.5
                    }}
                  >
                    <Paper
                      variant="outlined"
                      sx={{ borderColor: isValidPopulation ? undefined : theme.palette.error.main }}
                    >
                      <Stack
                        direction={'row'}
                        sx={{
                          padding: 0.5,
                          alignItems: 'center'
                        }}
                      >
                        <GroupIcon
                          fontSize="small"
                          color={isValidPopulation ? 'inherit' : 'error'}
                        />

                        <Typography
                          variant="body1"
                          color={isValidPopulation ? 'textPrimary' : 'error'}
                          sx={{
                            fontSize: 12,
                            padding: 0.4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            textAlign: 'center'
                          }}
                        >
                          {calculateCurrentPlayerPopulation(
                            player!,
                            player!.units,
                            player!.fleets
                          ) + (unitToBuild.type === 'TROOP' ? amount : 0)}{' '}
                          / {formatNumber(calculateMaxPlayerPopulation(player!))}
                        </Typography>
                      </Stack>
                    </Paper>

                    <Paper
                      variant="outlined"
                      sx={{ borderColor: isValidEnergy ? undefined : theme.palette.error.main }}
                    >
                      <Stack
                        direction={'row'}
                        sx={{
                          padding: 0.5,
                          alignItems: 'center'
                        }}
                      >
                        <BoltRoundedIcon
                          fontSize="small"
                          color={isValidEnergy ? 'inherit' : 'error'}
                        />

                        <Typography
                          variant="body1"
                          color={isValidEnergy ? 'textPrimary' : 'error'}
                          sx={{
                            fontSize: 12,
                            padding: 0.4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            textAlign: 'center'
                          }}
                        >
                          {calculateCurrentPlayerEnergy(player!, player!.units, player!.fleets) +
                            amount * unitToBuild.energyCost}{' '}
                          /{formatNumber(calculateMaxPlayerEnergy(player!))}
                        </Typography>
                      </Stack>
                    </Paper>
                  </Stack>

                  <Stack
                    sx={{
                      flexBasis: '50%',
                      gap: 0.5
                    }}
                  >
                    <Paper variant="outlined">
                      <Tooltip
                        title={translate(
                          'GAME_BUILD_UNITS_PAGE_BUILD_DURATION',
                          formatTimer(buildUnitDuration * amount)
                        )}
                        arrow
                      >
                        <Stack
                          direction={'row'}
                          sx={{
                            padding: 0.5,
                            alignItems: 'center'
                          }}
                        >
                          <AlarmIcon fontSize="small" />

                          <Typography
                            variant="body1"
                            sx={{
                              fontSize: 12,
                              padding: 0.4,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              textAlign: 'center'
                            }}
                          >
                            {formatTimer(buildUnitDuration * amount)}
                          </Typography>
                        </Stack>
                      </Tooltip>
                    </Paper>

                    <Tooltip
                      title={translate(
                        'UNIT_RESOURCE_COST',
                        formatNumber(unitToBuild.resourceCost * amount, true)
                      )}
                      arrow
                    >
                      <Paper
                        variant="outlined"
                        sx={{
                          borderColor: hasEnoughResources ? undefined : theme.palette.error.main
                        }}
                      >
                        <Stack
                          direction={'row'}
                          sx={{
                            padding: 0.5,
                            alignItems: 'center'
                          }}
                        >
                          <DiamondIcon
                            fontSize="small"
                            color={hasEnoughResources ? 'inherit' : 'error'}
                          />

                          <Typography
                            variant="body1"
                            color={hasEnoughResources ? 'textPrimary' : 'error'}
                            sx={{
                              fontSize: 12,
                              padding: 0.4,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              textAlign: 'center'
                            }}
                          >
                            {formatNumber(unitToBuild.resourceCost * amount, true)}
                          </Typography>
                        </Stack>
                      </Paper>
                    </Tooltip>
                  </Stack>
                </Stack>
              </Box>
            </Stack>
          </Paper>
        </Box>
      </DialogContent>

      <DialogActions>
        <Tooltip title={'Add units to planet queue'} arrow>
          <Button disabled={isLoading || !!error} autoFocus>
            Schedule
          </Button>
        </Tooltip>

        {showQueueButton ? (
          <Tooltip title={'Add units to planet queue'} arrow>
            <Button
              disabled={isLoading || !amount}
              autoFocus
              onClick={performUpdateBuildUnitsQueue}
            >
              Queue units
            </Button>
          </Tooltip>
        ) : (
          <Tooltip title={'Add units to planet queue'} arrow>
            <Button
              disabled={isLoading || !!error || isHeroAlreadyBuild(unitToBuild, player!.units)}
              autoFocus
              onClick={performStartBuildUnits}
            >
              Build Units
            </Button>
          </Tooltip>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default BuildUnitsDialog

function getErrorLabel({
  isValidAmount,
  hasEnoughResources,
  isValidPopulation,
  isValidEnergy
}: {
  isValidAmount: boolean
  hasEnoughResources: boolean
  isValidPopulation: boolean
  isValidEnergy: boolean
}): string {
  if (!isValidAmount) {
    return 'invalid amount'
  }

  if (!hasEnoughResources) {
    return 'no enough resources'
  }

  if (!isValidPopulation) {
    return 'no enough population'
  }

  if (!isValidEnergy) {
    return 'no enough energy'
  }

  return ''
}

function getMaxAmountOfUnits({
  unit,
  currentPopulation,
  currentEnergy,
  maxPlayerPopulation,
  maxPlayerEnergy,
  planetResources
}: {
  unit: UnitType
  currentPopulation: number
  currentEnergy: number
  maxPlayerPopulation: number
  maxPlayerEnergy: number
  planetResources: number
}): number {
  const { resourceCost, type, isHero, energyCost } = unit

  if (isHero) {
    return 1
  }

  const maxAmountOfUnitsBasedOnResources = planetResources / resourceCost

  const hasEnergy = energyCost !== 0
  const availableEnergy = maxPlayerEnergy - currentEnergy
  const maxAmountOfUnitsBasedOnEnergy = hasEnergy ? availableEnergy / energyCost : MAX_INPUT_AMOUNT

  const isTroop = type === 'TROOP'

  if (isTroop) {
    const maxAmountOfUnitsBasedOnPopulation = maxPlayerPopulation - currentPopulation

    return Math.floor(
      Math.min(
        maxAmountOfUnitsBasedOnPopulation,
        maxAmountOfUnitsBasedOnEnergy,
        maxAmountOfUnitsBasedOnResources
      )
    )
  }

  return Math.floor(Math.min(maxAmountOfUnitsBasedOnEnergy, maxAmountOfUnitsBasedOnResources))
}
