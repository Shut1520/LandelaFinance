import { useCallback } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import ChoixTheme from '../../styles/themes/ChoixTheme.jsx'
import './Acces.css'

/** Mise en page commune des écrans d’accès. Un écran titré peut aussi afficher la marque. */
export default function CarteAcces({ titre, titreOnglet, intro, afficherMarque = false, large = false, focusTitre = false, children }) {
  useTitrePage(titreOnglet ?? titre)
  const focaliser = useCallback(titre => { titre?.focus() }, [])
  const classes = ['acces', afficherMarque && 'acces--avec-marque', large && 'acces--large'].filter(Boolean).join(' ')
  return (
    <main className={classes}>
      <section className="acces__carte" aria-labelledby="acces-titre">
        <div className="acces__apparence"><ChoixTheme /></div>
        {titre ? (
          <>
            {afficherMarque && <p className="acces__marque">LandelaFinance</p>}
            <h1 id="acces-titre" className="acces__titre" tabIndex={focusTitre ? -1 : undefined}
              ref={focusTitre ? focaliser : undefined}>{titre}</h1>
          </>
        ) : (
          <>
            <h1 id="acces-titre" className="acces__logo">LandelaFinance</h1>
            <p className="acces__devise">Aucun franc sans trace.</p>
          </>
        )}
        {intro && <p className="acces__intro">{intro}</p>}
        {children}
      </section>
    </main>
  )
}
