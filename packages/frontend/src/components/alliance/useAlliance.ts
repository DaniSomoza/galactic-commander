import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { useGameInfo } from '../../store/GameInfoContext'
import { readAlliance, submitAlliance } from '../../endpoints/game/allianceEndpoints'
import type { AllianceCommand } from 'game-engine/src/domain/types/IAlliance'
import type { AllianceView } from 'game-api-microservice/src/utils/cleanAllianceFields'

export default function useAlliance() {
  const universe = useGameInfo().selectedUniverse?.name
  const [alliance, setAlliance] = useState<AllianceView | null>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    if (universe) {
      readAlliance(universe)
        .then((data) => {
          if (active) {
            setAlliance(data)
          }
        })
        .catch(() => {
          if (active) {
            setError('ALLY_ERROR')
          }
        })
    }
    return () => {
      active = false
    }
  }, [universe])
  async function send(command: AllianceCommand) {
    if (!universe || busy) {
      return false
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const failure = await submitAlliance(universe, command)
      if (failure) {
        setError(failure)
      } else {
        setNotice(command.action === 'invite' ? 'ALLY_SENT' : 'ALLY_UPDATED')
      }
      setAlliance(await readAlliance(universe))
      return !failure
    } catch (reason) {
      const missing =
        command.action === 'invite' &&
        isAxiosError(reason) &&
        reason.response?.data?.details?.code === 'ALLY_NOT_FOUND'
      setError(missing ? 'ALLY_NOT_FOUND' : 'ALLY_ERROR')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { alliance, busy, error, notice, send, clearError: () => setError('') }
}
