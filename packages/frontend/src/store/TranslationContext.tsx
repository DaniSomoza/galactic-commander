import type { JSX } from 'react'
import { createContext, useCallback, useContext } from 'react'

import type { Language } from 'auth-microservice/src/types/User'
import { getOriginalName, isCapturedName } from 'game-engine/src/domain/units/capturedUnits'

import useLocalStorageState from '../hooks/useLocalStorageState'
import { LANGUAGE_SELECTED_STORAGE_KEY } from '../constants'
import spanish from '../translations/spanish.json'
import english from '../translations/english.json'

type spanishTagType = keyof typeof spanish
type englishTagType = keyof typeof english

type tagType = spanishTagType & englishTagType

const DEFAULT_LANGUAGE: Language = 'spanish'

const languages = {
  spanish,
  english
}

const initialContext = {
  language: DEFAULT_LANGUAGE,
  translate: (tag: string) => tag,
  setLanguage: () => {}
}

type translationsContextValue = {
  language: Language
  translate: (tag: string, ...args: (string | number)[]) => string
  setLanguage: React.Dispatch<React.SetStateAction<Language>>
}

const translationsContext = createContext<translationsContextValue>(initialContext)

function useTranslations() {
  const context = useContext(translationsContext)

  if (!context) {
    throw new Error('useTranslations should be within translationContext Provider')
  }

  return context
}

type TranslationsProviderProps = {
  children: JSX.Element | JSX.Element[]
}

function TranslationsProvider({ children }: TranslationsProviderProps) {
  const [language, setLanguage] = useLocalStorageState<Language>(
    LANGUAGE_SELECTED_STORAGE_KEY,
    DEFAULT_LANGUAGE
  )

  const translate = useCallback(
    (tag: string, ...args: (string | number)[]): string => {
      const selectedLanguage =
        languages[language || DEFAULT_LANGUAGE] || languages[DEFAULT_LANGUAGE]

      // a captured ship has the name of the original one, with a note
      if (isCapturedName(tag)) {
        return selectedLanguage.SHIP_CAPTURED.replace(
          '{0}',
          selectedLanguage[getOriginalName(tag) as tagType]
        )
      }

      const translation = Object.prototype.hasOwnProperty.call(selectedLanguage, tag)
        ? selectedLanguage[tag as tagType]
        : tag

      if (args.length > 0) {
        return translation.replace(/{(\d+)}/g, (_, number) => {
          const index = parseInt(number, 10)
          return String(args[index])
        })
      }

      return translation
    },
    [language]
  )

  const value = {
    language,
    translate,
    setLanguage
  }

  return <translationsContext.Provider value={value}>{children}</translationsContext.Provider>
}

export { useTranslations, TranslationsProvider }
