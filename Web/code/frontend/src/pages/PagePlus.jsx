import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import Carte from '../components/Carte.jsx'
import { useTitrePage } from '../hooks/useTitrePage.js'
import { GROUPES_PLUS } from '../layouts/navigation.js'
import './PagePlus.css'

export default function PagePlus({ deconnexion = <BoutonDeconnexion className="bouton bouton--secondaire" /> }) {
  useTitrePage('Plus')

  return (
    <section className="page-plus">
      <header className="entete-page"><h1>Plus</h1></header>
      <nav className="page-plus__groupes" aria-label="Autres destinations">
        {GROUPES_PLUS.map(({ titre, liens }) => (
          <Carte balise="div" className="page-plus__groupe" key={titre}>
            <h2>{titre}</h2>
            <ul aria-label={titre} role="list">
              {liens.map(({ chemin, libelle, icone: Icone }) => (
                <li key={chemin}>
                  <Link to={chemin}>
                    <Icone className="lf-icon page-plus__icone" aria-hidden="true" />
                    <span>{libelle}</span>
                    <ChevronRight className="lf-icon lf-icon--16 page-plus__chevron" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Carte>
        ))}
      </nav>
      <footer className="page-plus__pied">{deconnexion}</footer>
    </section>
  )
}
