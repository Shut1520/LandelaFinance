import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import LimiteErreur from '../components/LimiteErreur.jsx'
import { BARRE_MOBILE, GROUPES_NAVIGATION } from './navigation.js'
import './MiseEnPage.css'

const classeLien = ({ isActive }) => `nav__lien${isActive ? ' nav__lien--actif' : ''}`

export default function MiseEnPage({ deconnexion = <BoutonDeconnexion className="nav__deconnexion" /> }) {
  const { pathname } = useLocation()
  const navigation = useRef(null)
  const contenu = useRef(null)
  const adressePrecedente = useRef(pathname)
  useEffect(() => {
    const menu = navigation.current
    const actif = menu.querySelector('[aria-current="page"]')
    if (!actif || !menu.clientHeight) return
    const lien = actif.getBoundingClientRect()
    const zone = menu.getBoundingClientRect()
    if (lien.top < zone.top || lien.bottom > zone.bottom) {
      menu.scrollTop += lien.top - zone.top - (zone.height - lien.height) / 2
    }
  }, [pathname])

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
        <nav ref={navigation} className="nav__menu" aria-label="Navigation principale">
          {GROUPES_NAVIGATION.map(({ titre, liens }) => (
            <div key={titre}>
              <p className="nav__groupe">{titre}</p>
              <ul className="nav__liste" aria-label={titre}>
                {liens.map(({ chemin, fin, libelle, icone: Icone }) => (
                  <li key={chemin}>
                    <NavLink to={chemin} end={fin} className={classeLien}>
                      <Icone className="lf-icon" aria-hidden="true" />
                      {libelle}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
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
