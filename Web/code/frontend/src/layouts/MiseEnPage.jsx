import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import LimiteErreur from '../components/LimiteErreur.jsx'
import { BARRE_MOBILE, NAVIGATION_LOT1, PROCHAINEMENT } from './navigation.js'
import './MiseEnPage.css'

const classeLien = ({ isActive }) => `nav__lien${isActive ? ' nav__lien--actif' : ''}`

export default function MiseEnPage({ deconnexion = <BoutonDeconnexion className="nav__deconnexion" /> }) {
  const { pathname } = useLocation()
  const contenu = useRef(null)
  const adressePrecedente = useRef(pathname)
  // Après une navigation (pas au chargement), le focus va au titre de la nouvelle page
  // pour que le lecteur d'écran l'annonce. Comparer l'adresse reste juste sous StrictMode.
  useEffect(() => {
    if (adressePrecedente.current === pathname) return
    adressePrecedente.current = pathname
    const titre = contenu.current?.querySelector('h1')
    if (titre) {
      titre.setAttribute('tabindex', '-1')
      titre.focus()
    } else {
      contenu.current?.focus()
    }
  }, [pathname])

  return (
    <div className="mise-en-page">
      <a className="lien-evitement" href="#contenu">Aller au contenu</a>
      <div className="nav">
        <div className="nav__marque">
          <span className="nav__logo">LandelaFinance</span>
          <span className="nav__devise">Aucun franc sans trace.</span>
        </div>
        <nav aria-label="Navigation principale">
          <ul className="nav__liste">
            {NAVIGATION_LOT1.map((e) => (
              <li key={e.chemin}><NavLink to={e.chemin} end={e.fin} className={classeLien}>{e.libelle}</NavLink></li>
            ))}
          </ul>
          {PROCHAINEMENT.length > 0 && (
            <>
              <p className="nav__groupe" id="nav-prochainement">Prochainement</p>
              <ul className="nav__liste nav__liste--inactive" aria-labelledby="nav-prochainement">
                {PROCHAINEMENT.map((libelle) => <li key={libelle}>{libelle}</li>)}
              </ul>
            </>
          )}
        </nav>
        <div className="nav__pied">{deconnexion}</div>
      </div>

      <header className="entete-mobile">
        <span className="nav__logo">LandelaFinance</span>
      </header>

      <main id="contenu" className="contenu" ref={contenu} tabIndex={-1}>
        <LimiteErreur key={pathname}><Outlet /></LimiteErreur>
      </main>

      <nav className="barre-mobile" aria-label="Navigation mobile">
        {BARRE_MOBILE.map((e) => (
          <NavLink key={e.chemin} to={e.chemin} end={e.fin}
            className={({ isActive }) => `barre-mobile__lien${isActive ? ' barre-mobile__lien--actif' : ''}${e.accent ? ' barre-mobile__lien--accent' : ''}`}>
            {e.libelle}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
