import { useLayoutEffect, useState } from 'react'
import { appliquerTheme, lirePreference, memoriserPreference } from './preference.js'
import { ContexteTheme } from './ContexteTheme.js'

export default function Theme({ children, initial = lirePreference, persistant = true }) {
  const [theme, choisir] = useState(initial)
  useLayoutEffect(() => appliquerTheme(theme), [theme])

  function changerTheme(choix) {
    if (persistant) memoriserPreference(choix)
    choisir(choix)
  }

  return (
    <ContexteTheme.Provider value={{ theme, changerTheme }}>
      {children}
    </ContexteTheme.Provider>
  )
}
