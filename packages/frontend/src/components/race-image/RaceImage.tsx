import Box from '@mui/material/Box'

import getImage from '../../utils/getImage'

type RaceImageProps = {
  raceName: string
  height: string
}

// Decorative: the name of the race is always next to it. Most race images do not exist yet, and a
// background shows its gradient instead of a broken image.
function RaceImage({ raceName, height }: RaceImageProps) {
  return (
    <Box
      sx={{
        height,
        background: `url(${getImage(raceName)}) center / cover, linear-gradient(135deg, #1a237e, #4a148c)`
      }}
    />
  )
}

export default RaceImage
