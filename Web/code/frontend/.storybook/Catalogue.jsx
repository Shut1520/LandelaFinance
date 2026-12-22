import { useLayoutEffect } from 'react'
import { appliquerTheme } from '../src/styles/themes/preference'

export default function Catalogue({ Story, choix }) {
  useLayoutEffect(() => {
    const racine = document.documentElement
    const arreter = appliquerTheme(choix, racine)
    return () => {
      arreter()
      delete racine.dataset.theme
    }
  }, [choix])
  return <Story />
}
