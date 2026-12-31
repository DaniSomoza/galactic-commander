import { useEffect } from 'react'
import { useLocation } from 'react-router'

// Each section starts at the top, not where the previous one was.
function useScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
}

export default useScrollToTop
