import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'

type FleetSummaryLayoutProps = {
  labels: ReactNode
  units: ReactNode
  route: ReactNode
  countdown: ReactNode
}

// Same columns for every fleet of a list: labels, units (next to the route), route and countdown.
function FleetSummaryLayout({ labels, units, route, countdown }: FleetSummaryLayoutProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto auto auto',
        alignItems: 'center',
        gap: 1.5,
        flexGrow: 1,
        paddingRight: 1
      }}
    >
      <Stack direction={'row'} sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        {labels}
      </Stack>
      {units}
      {route}
      {countdown}
    </Box>
  )
}

export default FleetSummaryLayout
