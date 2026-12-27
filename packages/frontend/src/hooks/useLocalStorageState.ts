import { useEffect, useState } from 'react'

type useLocalStorageStateReturnType<T> = [
  value: T,
  setValue: React.Dispatch<React.SetStateAction<T>>
]

function loadValueFromLocalStorage<T>(key: string): T {
  return localStorage.getItem(key) as T
}

function useLocalStorageState<T>(key: string, initialValue: T): useLocalStorageStateReturnType<T> {
  // TODO: this hook only works with strings

  const [state, setState] = useState<T>(loadValueFromLocalStorage<T>(key) || initialValue)

  // The initial value is not stored, so a stored value is always one that the player chose.
  useEffect(() => {
    if (state !== initialValue || localStorage.getItem(key) !== null) {
      localStorage.setItem(key, state as string)
    }
  }, [state, key, initialValue])

  return [state, setState]
}

export default useLocalStorageState
