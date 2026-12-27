import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import { useTitrePage } from '../hooks/useTitrePage.js'
import { GROUPES_PLUS } from '../layouts/navigation.js'
import './PagePlus.css'

export default function PagePlus({ deconnexion = <BoutonDeconnexion className="bouton bouton--secondaire" /> }) {
  useTitrePage('Plus')

  return (
    <section className="page-plus">
      <h1>Plus</h1>
      <nav className="page-plus__groupes" aria-label="Autres destinations">
        {GROUPES_PLUS.map(({ titre, liens }) => (
          <div className="page-plus__groupe" key={titre}>
            <h2>{titre}</h2>
            <ul aria-label={titre}>
              {liens.map(({ chemin, libelle, icone: Icone }) => (
                <li key={chemin}>
                  <Link to={chemin}>
                    <Icone className="lf-icon" aria-hidden="true" />
                    <span>{libelle}</span>
                    <ChevronRight className="lf-icon lf-icon--16" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="page-plus__pied">{deconnexion}</div>
    </section>
  )
}
