import { useEffect } from 'react'

/** Titre de l'onglet, lu en premier par les lecteurs d'écran à chaque changement de page. */
export function useTitrePage(titre) {
  useEffect(() => {
    document.title = titre ? `${titre} · LandelaFinance` : 'LandelaFinance'
  }, [titre])
}
