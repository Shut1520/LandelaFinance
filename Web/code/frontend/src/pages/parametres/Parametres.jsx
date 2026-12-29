import { useContext } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { ContexteTheme } from '../../styles/themes/ContexteTheme.js'
import { trierParametres } from './definitions.js'
import FormulaireMotDePasse from './FormulaireMotDePasse.jsx'
import FormulaireNotifications from './FormulaireNotifications.jsx'
import LigneParametre from './LigneParametre.jsx'
import './Parametres.css'

function Apparence() {
  const apparence = useContext(ContexteTheme)
  if (!apparence) return null
  return (
    <Carte balise="section" className="parametres__panneau parametres__apparence" aria-labelledby="titre-apparence">
      <div>
        <h2 id="titre-apparence">Apparence</h2>
        <p className="legende">Le thème s’applique immédiatement et reste mémorisé dans ce navigateur.</p>
      </div>
      <Champ libelle="Thème de l’interface">
        <select value={apparence.theme} onChange={e => apparence.changerTheme(e.target.value)}>
          <option value="system">Système</option>
          <option value="light">Clair</option>
          <option value="dark">Sombre</option>
        </select>
      </Champ>
    </Carte>
  )
}

export default function Parametres({
  parametres, notifications, surEnregistrerParametre, surEnregistrerNotifications, surChangerMotDePasse,
}) {
  return (
    <section className="parametres">
      <header className="entete-page"><h1>Paramètres</h1></header>
      <Apparence />
      <Carte balise="section" className="parametres__panneau" aria-labelledby="titre-preferences">
        <h2 id="titre-preferences">Préférences</h2>
        <EtatRequete requete={parametres} chargement="Chargement des préférences…" />
        {parametres.isRefetchError && <Alerte ton="attention">Actualisation impossible. Les dernières préférences restent affichées.</Alerte>}
        {parametres.data?.length === 0 && <EtatVide>Aucune préférence disponible.</EtatVide>}
        {trierParametres(parametres.data ?? []).map(parametre => (
          <LigneParametre key={parametre.cle} parametre={parametre} surEnregistrer={surEnregistrerParametre} />
        ))}
      </Carte>
      <div className="parametres__sections">
        <Carte balise="section" className="parametres__panneau" aria-labelledby="titre-notifications">
          <h2 id="titre-notifications">Notifications externes</h2>
          <Link className="bouton bouton--lien parametres__alertes" to="/alertes">Consulter le centre d’alertes</Link>
          <FormulaireNotifications requete={notifications} surEnregistrer={surEnregistrerNotifications} />
        </Carte>
        <Carte balise="section" className="parametres__panneau" aria-labelledby="titre-mot-de-passe">
          <h2 id="titre-mot-de-passe">Mot de passe</h2>
          <FormulaireMotDePasse surChanger={surChangerMotDePasse} />
        </Carte>
      </div>
    </section>
  )
}
