import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'

type FleetSummaryLayoutProps = {
  labels: ReactNode
  route: ReactNode
  countdown: ReactNode
}

// Same columns for every fleet of a list: labels, route and countdown stay aligned.
function FleetSummaryLayout({ labels, route, countdown }: FleetSummaryLayoutProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto auto',
        alignItems: 'center',
        gap: 1.5,
        flexGrow: 1,
        paddingRight: 1
      }}
    >
      <Stack direction={'row'} sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        {labels}
      </Stack>
      {route}
      {countdown}
    </Box>
  )
}

export default FleetSummaryLayout
