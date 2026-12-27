import { useEffect, useRef, useState } from 'react'
import Button from '@mui/material/Button'
import Pagination from '@mui/material/Pagination'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'

import { getRankingResponseType } from 'game-api-microservice/src/types/Ranking'

import ConnectionError from '../../components/connection-error/ConnectionError'
import Loader from '../../components/loader/Loader'
import { RETRY_INTERVAL } from '../../constants'
import { getRanking } from '../../endpoints/game/rankingEndpoints'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'

// The server also shares each ranking for a minute, so the points can be up to two minutes old.
const REFRESH_INTERVAL = 60_000

function GameRankingPage() {
  const { translate } = useTranslations()
  const [page, setPage] = useState(1)
  const [ranking, setRanking] = useState<getRankingResponseType & { page: number }>()
  const [hasError, setHasError] = useState(false)
  const [retries, setRetries] = useState(0)
  const isLoading = useRef(false)

  // Each answer programs the next request, so there is never more than one for the page.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    // An answer that arrives after a change of page is ignored.
    let isCurrent = true

    async function loadRanking() {
      isLoading.current = true
      const answer = await getRanking(page).catch(() => undefined)
      if (!isCurrent) {
        return
      }
      isLoading.current = false
      setHasError(!answer)
      if (answer) {
        setRanking({ ...answer.data, page })
      }
      timer = setTimeout(loadRanking, answer ? REFRESH_INTERVAL : RETRY_INTERVAL)
    }

    loadRanking()

    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [page, retries])

  function retry() {
    if (!isLoading.current) {
      setRetries(retries + 1)
    }
  }

  if (!ranking) {
    return hasError ? <ConnectionError onRetry={retry} /> : <Loader isLoading />
  }

  const { players, position, ownPage, total, pages } = ranking
  // After an error, the players of another page are not the ones that were asked for.
  const hasPlayers = !hasError || ranking.page === page

  return (
    <Stack sx={{ gap: 1 }}>
      {hasError && <ConnectionError onRetry={retry} />}
      {hasError && hasPlayers && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
          {translate('RANKING_OUTDATED')}
        </Typography>
      )}
      {position !== null && (
        <Stack direction="row" sx={{ gap: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Typography variant="body2" color="textSecondary">
            {translate('RANKING_POSITION', position, total)}
          </Typography>
          {ownPage !== null && ownPage !== page && (
            <Button size="small" onClick={() => setPage(ownPage)}>
              {translate('RANKING_GO_TO_POSITION')}
            </Button>
          )}
        </Stack>
      )}

      {hasPlayers && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{translate('RANKING_COLUMN_POSITION')}</TableCell>
                <TableCell>{translate('RANKING_COLUMN_PLAYER')}</TableCell>
                <TableCell align="right">{translate('RANKING_COLUMN_RESEARCHES')}</TableCell>
                <TableCell align="right">{translate('RANKING_COLUMN_UNITS')}</TableCell>
                <TableCell align="right">{translate('RANKING_COLUMN_BATTLES')}</TableCell>
                <TableCell align="right">{translate('RANKING_COLUMN_TOTAL')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {players.map((player) => (
                <TableRow
                  key={player.username}
                  selected={player.position === position}
                  aria-current={player.position === position || undefined}
                >
                  <TableCell>{player.position}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    <Typography variant="body2">{player.username}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      {translate(player.raceName)}
                      {player.allianceName && ` · ${player.allianceName}`}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {formatNumber(player.points.researches, true)}
                  </TableCell>
                  <TableCell align="right">{formatNumber(player.points.units, true)}</TableCell>
                  <TableCell align="right">{formatNumber(player.points.battles, true)}</TableCell>
                  <TableCell align="right">
                    <strong>{formatNumber(player.points.total, true)}</strong>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {hasPlayers && !players.length && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
          {translate('RANKING_EMPTY')}
        </Typography>
      )}

      {pages > 1 && (
        <Pagination
          page={page}
          count={pages}
          onChange={(_event, page) => setPage(page)}
          sx={{ alignSelf: 'center' }}
        />
      )}
    </Stack>
  )
}

export default GameRankingPage
