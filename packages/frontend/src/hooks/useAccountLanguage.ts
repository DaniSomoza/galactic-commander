import { useCallback } from 'react'

import type { UserType } from 'auth-microservice/src/types/User'

import { LANGUAGE_SELECTED_STORAGE_KEY } from '../constants'
import { useTranslations } from '../store/TranslationContext'

// Returns a function that uses the language of the account, unless this browser has another one chosen.
function useAccountLanguage() {
  const { setLanguage } = useTranslations()

  return useCallback(
    ({ language }: UserType) => {
      if (localStorage.getItem(LANGUAGE_SELECTED_STORAGE_KEY) === null) {
        setLanguage(language)
      }
    },
    [setLanguage]
  )
}

export default useAccountLanguage
