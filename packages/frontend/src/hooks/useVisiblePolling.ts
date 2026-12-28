import { useEffect } from 'react'

// Sends the request at once and again some time after each answer, so there is never more than one.
// It stops while the tab is hidden, and updates at once when the player comes back to it.
// The request handles its own errors. The signal is aborted when the request is not needed any more.
function useVisiblePolling(
  request: ((signal: AbortSignal) => Promise<void>) | undefined,
  interval: number
) {
  useEffect(() => {
    if (!request) {
      return
    }
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let isLoading = false

    async function poll() {
      clearTimeout(timer)
      if (document.hidden || isLoading) {
        return
      }
      isLoading = true
      await request!(controller.signal)
      isLoading = false
      if (!controller.signal.aborted) {
        timer = setTimeout(poll, interval)
      }
    }

    poll()
    document.addEventListener('visibilitychange', poll)

    return () => {
      controller.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [request, interval])
}

export default useVisiblePolling
