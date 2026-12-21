import { useState } from 'react'
import { Pagination } from '@mui/material'
import type { PublicBattleResult, Round } from 'game-engine/src/domain/combat/resolveBattle'
import VolleyCards from './VolleyCards'

const pageSize = 25

export default function ImpactLog({ result, round }: { result: PublicBattleResult; round: Round }) {
  const [page, setPage] = useState(1)
  const pages = Math.ceil(round.volleys.length / pageSize)
  return (
    <>
      {pages > 1 && (
        <Pagination
          sx={{ my: 1 }}
          size="small"
          count={pages}
          page={page}
          onChange={(_, n) => setPage(n)}
        />
      )}
      <VolleyCards
        hits={round.volleys.slice((page - 1) * pageSize, page * pageSize)}
        stacks={result.stacks}
      />
    </>
  )
}
