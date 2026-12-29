import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import LimiteErreur from '../components/LimiteErreur.jsx'
import { BARRE_MOBILE, GROUPES_NAVIGATION, GROUPES_PLUS } from './navigation.js'
import { Bell, ChevronRight, Plus } from 'lucide-react'
import ChoixTheme from '../styles/themes/ChoixTheme.jsx'
import '../components/Bouton.css'
import './MiseEnPage.css'

const classeLien = ({ isActive }) => `nav__lien${isActive ? ' nav__lien--actif' : ''}`

export default function MiseEnPage({ deconnexion = <BoutonDeconnexion className="nav__deconnexion" /> }) {
  const { pathname } = useLocation()
  const chemin = pathname.replace(/\/$/, '') || '/'
  const rubrique = chemin.startsWith('/rapports/') ? '/rapports/mensuel' : chemin
  const groupe = GROUPES_NAVIGATION.find(g => g.liens.some(l =>
    rubrique === l.chemin || rubrique.startsWith(l.chemin + '/')))
  const parent = groupe?.liens.find(l =>
    chemin !== l.chemin && (rubrique === l.chemin || rubrique.startsWith(l.chemin + '/')))
  const dansPlus = GROUPES_PLUS.some(({ liens }) => liens.some(lien =>
    rubrique === lien.chemin || rubrique.startsWith(lien.chemin + '/')))
  const saisie = chemin === '/operations/nouvelle'
  const navigation = useRef(null)
  const contenu = useRef(null)
  const adressePrecedente = useRef(pathname)
  useEffect(() => {
    const menu = navigation.current
    const actif = menu.querySelector('[aria-current="page"], [aria-current="location"]')
    if (!actif || !menu.clientHeight) return
    const lien = actif.getBoundingClientRect()
    const zone = menu.getBoundingClientRect()
    if (lien.top < zone.top || lien.bottom > zone.bottom) {
      menu.scrollTop += lien.top - zone.top - (zone.height - lien.height) / 2
    }
  }, [pathname])

  useEffect(() => {
    const fenetreVisible = window.visualViewport
    const page = contenu.current?.closest('.mise-en-page')
    if (!fenetreVisible || !page) return

    function actualiserClavier(e) {
      const champ = e.type === 'focusout' ? e.relatedTarget : document.activeElement
      const saisieTexte = champ?.matches?.('textarea, input:is(:not([type]), [type="text"], [type="search"], [type="number"], [type="email"], [type="tel"], [type="password"], [type="url"]), [contenteditable="true"]')
      page.toggleAttribute('data-clavier', Boolean(saisieTexte &&
        fenetreVisible.scale === 1 && window.innerHeight - fenetreVisible.height > 150))
    }

    fenetreVisible.addEventListener('resize', actualiserClavier)
    document.addEventListener('focusin', actualiserClavier)
    document.addEventListener('focusout', actualiserClavier)
    return () => {
      fenetreVisible.removeEventListener('resize', actualiserClavier)
      document.removeEventListener('focusin', actualiserClavier)
      document.removeEventListener('focusout', actualiserClavier)
    }
  }, [])

  // Après une navigation (pas au chargement), le focus va au titre de la nouvelle page
  // pour que le lecteur d'écran l'annonce. Comparer l'adresse reste juste sous StrictMode.
  useEffect(() => {
    if (adressePrecedente.current === pathname) return
    adressePrecedente.current = pathname
    const titre = contenu.current?.querySelector('h1')
    if (titre) {
      titre.setAttribute('tabindex', '-1')
    }
    const cible = titre ?? contenu.current
    cible?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  function allerAuContenu(e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !contenu.current) return
    e.preventDefault()
    contenu.current.focus()
    contenu.current.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="mise-en-page">
      <a className="lien-evitement" href="#contenu" onClick={allerAuContenu}>Aller au contenu</a>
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
                    {chemin === '/rapports/mensuel' && rubrique === chemin && pathname !== chemin && pathname !== chemin + '/' ? (
                      <Link to={chemin} aria-current="location" className="nav__lien nav__lien--actif">
                        <Icone className="lf-icon" aria-hidden="true" />
                        {libelle}
                      </Link>
                    ) : (
                      <NavLink to={chemin} end={fin} className={classeLien}>
                        <Icone className="lf-icon" aria-hidden="true" />
                        {libelle}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="nav__pied">{deconnexion}</div>
      </div>

      <div className="espace-page">
        <header className="entete-globale">
          <span className="nav__logo">LandelaFinance</span>
          <div className="entete-globale__contexte">
            {groupe?.titre ?? (saisie ? 'Opérations' : 'Menu')}
            {parent && (
              <>
                <ChevronRight className="lf-icon lf-icon--16" aria-hidden="true" />
                <Link to={parent.chemin}>{parent.libelle}</Link>
              </>
            )}
          </div>
          <div className="entete-globale__actions">
            {!saisie && (
              <Link className={`bouton entete-globale__saisie bouton--${['/', '/transactions'].includes(chemin) ? 'primaire' : 'secondaire'}`}
                to="/operations/nouvelle">
                <Plus className="lf-icon" aria-hidden="true" /> Nouvelle opération
              </Link>
            )}
            <Link className="entete-globale__alertes" to="/alertes" aria-label="Centre des alertes"
              aria-current={chemin === '/alertes' ? 'page' : undefined}>
              <Bell className="lf-icon" aria-hidden="true" />
            </Link>
            <ChoixTheme />
          </div>
        </header>
        <main id="contenu" className="contenu" ref={contenu} tabIndex={-1}>
          <LimiteErreur key={pathname}><Outlet /></LimiteErreur>
        </main>
      </div>

      <nav className="barre-mobile" aria-label="Navigation mobile">
        {BARRE_MOBILE.map(({ chemin, fin, accent, libelle, icone: Icone }) => {
          const rubriquePlus = chemin === '/plus' && dansPlus
          if (rubriquePlus) return (
            <Link key={chemin} to={chemin} aria-current="location" className="barre-mobile__lien barre-mobile__lien--actif">
              <span className="barre-mobile__icone"><Icone className="lf-icon" aria-hidden="true" /></span>
              <span>{libelle}</span>
            </Link>
          )
          return (
            <NavLink key={chemin} to={chemin} end={fin}
              className={({ isActive }) => [
                'barre-mobile__lien',
                isActive && 'barre-mobile__lien--actif',
                accent && 'barre-mobile__lien--accent',
              ].filter(Boolean).join(' ')}>
              <span className="barre-mobile__icone"><Icone className="lf-icon" aria-hidden="true" /></span>
              <span>{libelle}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
