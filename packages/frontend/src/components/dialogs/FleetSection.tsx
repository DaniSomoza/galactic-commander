import { Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

export default function FleetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack
      component="section"
      aria-label={title}
      spacing={2}
      sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}
    >
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
        {title}
      </Typography>
      {children}
    </Stack>
  )
}
