import type { JSX } from 'react'
import Paper from '@mui/material/Paper'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import GroupIcon from '@mui/icons-material/Group'
import StarsIcon from '@mui/icons-material/Stars'
import RocketIcon from '@mui/icons-material/Rocket'
import FortIcon from '@mui/icons-material/Fort'

import { UnitType } from 'game-api-microservice/src/types/Unit'

import { isCapturedName } from 'game-engine/src/domain/units/capturedUnits'

import { useTranslations } from '../../store/TranslationContext'
import getImage from '../../utils/getImage'
import CapturedIcon from '../captured-icon/CapturedIcon'
import Image from '../image/Image'
import formatNumber from '../../utils/formatNumber'
import fitFontSize from '../../utils/fitFontSize'

type UnitCardProps = {
  showNameLabel?: boolean
  disableBorder?: boolean
  isAvailable: boolean
  unit: Pick<UnitType, 'name' | 'type' | 'isHero'>
  amount: number
  height?: number
  width?: number
  children?: JSX.Element | JSX.Element[]
}

const DEFAULT_HEIGHT = 200
const DEFAULT_WIDTH = 200

const unitIcon = {
  TROOP: GroupIcon,
  SPACESHIP: RocketIcon,
  DEFENSE: FortIcon
}

function UnitCard({
  showNameLabel = true,
  disableBorder = false,
  isAvailable,
  unit,
  amount,
  height = DEFAULT_HEIGHT,
  width = DEFAULT_WIDTH,
  children
}: UnitCardProps) {
  const { translate } = useTranslations()

  const UnitIconComponent = unitIcon[unit.type]

  // the name always fits in a single line: the card padding, the label padding and the icon
  const unitName = translate(unit.name)
  const hasIcon = unit.isHero || isCapturedName(unit.name)
  const nameWidth = width - 30 - (hasIcon ? 22 : 0)

  return (
    <Box sx={{ position: 'relative' }}>
      <Paper variant={disableBorder ? 'elevation' : 'outlined'}>
        <Stack
          sx={{
            justifyContent: 'center',
            alignItems: 'center'
          }}
        >
          <Image
            src={getImage(unit.name)}
            alt={unitName}
            height={`${height}px`}
            width={`${width}px`}
            border={!disableBorder}
            disabled={!isAvailable}
          />

          {/* Unit name */}
          {showNameLabel && (
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                padding: 1,
                maxWidth: width
              }}
            >
              <Paper variant="outlined">
                <Stack
                  direction={'row'}
                  sx={{
                    gap: 0.5,
                    padding: 0.4,
                    paddingLeft: 0.6,
                    paddingRight: 0.8,
                    alignItems: 'center'
                  }}
                >
                  {unit.isHero && <StarsIcon fontSize="small" color="info" />}
                  <CapturedIcon unitName={unit.name} />
                  <Typography
                    variant="body1"
                    sx={{
                      fontSize: fitFontSize(unitName, nameWidth),
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {unitName}
                  </Typography>
                </Stack>
              </Paper>
            </Box>
          )}

          {/* Amount of units */}
          <Box
            sx={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              padding: 0.75
            }}
          >
            <Paper variant="outlined">
              <Tooltip
                title={translate('AMOUNT_OF_UNITS_TOOLTIP', formatNumber(amount, true))}
                arrow
              >
                <Stack
                  direction={'row'}
                  sx={{
                    gap: 0.25,
                    padding: 0.25,
                    paddingLeft: 0.5,
                    paddingRight: 0.6,
                    alignItems: 'center'
                  }}
                >
                  {unit.isHero && <StarsIcon color="info" sx={{ fontSize: 16 }} />}
                  <CapturedIcon unitName={unit.name} fontSize={16} />
                  <UnitIconComponent sx={{ fontSize: 16 }} />
                  <Typography
                    sx={{
                      fontSize: 11
                    }}
                  >
                    {formatNumber(amount, true)}
                  </Typography>
                </Stack>
              </Tooltip>
            </Paper>
          </Box>

          {/* additional labels */}
          {children}
        </Stack>
      </Paper>
    </Box>
  )
}

export default UnitCard
