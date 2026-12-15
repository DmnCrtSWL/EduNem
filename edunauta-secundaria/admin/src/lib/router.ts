import { useEffect, useState } from 'react'

// Enrutador mínimo por hash (#/clases/3): funciona bajo cualquier ruta base sin configurar nginx.
const actual = () => window.location.hash.replace(/^#/, '') || '/'

export function navigate(path: string) {
  window.location.hash = path
}

export function useRoute() {
  const [path, setPath] = useState(actual)
  useEffect(() => {
    const on = () => { setPath(actual()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return path
}
