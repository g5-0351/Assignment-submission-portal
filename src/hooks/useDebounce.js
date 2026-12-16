import { useEffect, useState } from 'react'

// Returns `value`, but only updates after the user stops changing it for `delay` ms.
// Used by the search box so we don't re-filter on every single keystroke.
export default function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}
