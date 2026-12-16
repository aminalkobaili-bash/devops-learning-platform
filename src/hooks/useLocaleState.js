import { useEffect, useState } from 'react'

// A language change swaps the localized component tree while keeping the current URL.
const snapshots = new Map()
export function useLocaleState(key, initial, restore = value => value) {
  const [value, setValue] = useState(() => snapshots.has(key)
    ? restore(snapshots.get(key))
    : typeof initial === 'function' ? initial() : initial)
  useEffect(() => {
    snapshots.delete(key)
    const save = () => snapshots.set(key, value)
    window.addEventListener('language-changing', save)
    return () => window.removeEventListener('language-changing', save)
  }, [key, value])
  return [value, setValue]
}
