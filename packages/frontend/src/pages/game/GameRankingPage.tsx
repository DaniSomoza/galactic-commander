import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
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

import Loader from '../../components/loader/Loader'
import { getRanking } from '../../endpoints/game/rankingEndpoints'
import { useTranslations } from '../../store/TranslationContext'
import formatNumber from '../../utils/formatNumber'

function GameRankingPage() {
  const { translate } = useTranslations()
  const [page, setPage] = useState(1)
  const [ranking, setRanking] = useState<getRankingResponseType>()
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    // A response older than the last request is ignored.
    let isCurrent = true
    getRanking(page)
      .then(({ data }) => {
        if (isCurrent) {
          setHasError(false)
          setRanking(data)
        }
      })
      .catch(() => {
        if (isCurrent) {
          setRanking(undefined)
          setHasError(true)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [page])

  if (hasError) {
    return <Alert severity="error">{translate('RANKING_ERROR')}</Alert>
  }
  if (!ranking) {
    return <Loader isLoading />
  }

  const { players, position, ownPage, total, pages } = ranking

  return (
    <Stack sx={{ gap: 1 }}>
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
                <TableCell align="right">{formatNumber(player.points.researches, true)}</TableCell>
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

      {!players.length && (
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
