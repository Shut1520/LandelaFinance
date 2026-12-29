import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { FormulaireObjectif } from './FormulairesEpargne.jsx'
import ObjectifCarte from './ObjectifCarte.jsx'
import './Epargne.css'

const STATUTS = { EN_COURS: 'En cours', ATTEINT: 'Atteint', ABANDONNE: 'Abandonné' }
const SUCCES = {
  CONTRIBUTION: 'Contribution enregistrée.',
  RETRAIT: 'Retrait enregistré.',
  MODIFICATION: 'Objectif modifié.',
  ABANDON: 'Objectif abandonné.',
}

export default function Epargne({ comptes, synthese, objectifs, statut, choisirStatut, creation, action }) {
  const [creationOuverte, ouvrirCreation] = useState(true)
  const filtre = useRef(null)
  const comptesEpargne = comptes.data?.filter(compte => compte.est_epargne) ?? []
  const disponibles = comptes.data?.filter(compte => !compte.est_epargne)
  const liste = objectifs.data?.pages.flatMap(page => page.elements) ?? []
  const enCours = creation.isPending || action.isPending
  const succes = action.isSuccess ? SUCCES[action.variables.type] : ''
  const pagination = objectifs.hasNextPage || (objectifs.data?.pages.length ?? 0) > 1
  const paginationBloquee = objectifs.isFetching || !objectifs.hasNextPage

  useEffect(() => {
    if (!succes) return
    const minuterie = setTimeout(() => {
      if (document.activeElement === document.body) filtre.current?.focus()
    }, 0)
    return () => clearTimeout(minuterie)
  }, [succes, action.submittedAt])

  return (
    <div className="epargne">
      <h1>Épargne</h1>
      <EtatRequete requete={synthese} chargement="Chargement de la synthèse…" />
      {synthese.data && <SyntheseEpargne donnees={synthese.data} />}
      {synthese.isError && synthese.data && (
        <p className="legende" role="status">Dernière synthèse chargée. L’actualisation a échoué.</p>
      )}
      <div className="epargne__grille">
        <Carte balise="details" className="epargne__creation" open={creationOuverte}
          onToggle={e => ouvrirCreation(e.currentTarget.open)}>
          <summary><h2>Nouvel objectif</h2></summary>
          <div className="epargne__creation-contenu">
            <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
            {comptes.data && !comptesEpargne.length && (
              <p>Créez ou désignez d’abord un compte d’épargne.{' '}
                <Link to="/comptes/nouveau">Créer un compte d’épargne</Link>
              </p>
            )}
            {comptes.isError && comptes.data && (
              <p className="legende" role="status">Derniers comptes chargés. L’actualisation a échoué.</p>
            )}
            {comptesEpargne.length > 0 && <FormulaireObjectif comptes={comptesEpargne} creation={creation} enCours={enCours} />}
          </div>
        </Carte>

        <section className="epargne__registre" aria-labelledby="titre-objectifs">
          <div className="epargne__entete-liste">
            <h2 id="titre-objectifs">Mes objectifs</h2>
            <Champ libelle="Filtrer par statut">
              <select ref={filtre} value={statut} onChange={e => {
                if (!action.isPending) action.reset()
                choisirStatut(e.target.value)
              }}>
                <option value="">Tous</option>
                {Object.entries(STATUTS).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
              </select>
            </Champ>
          </div>
          <EtatRequete requete={objectifs} chargement="Chargement des objectifs…" />
          {objectifs.isError && objectifs.data && !objectifs.isFetchNextPageError && (
            <p className="legende" role="status">Derniers objectifs chargés. L’actualisation a échoué.</p>
          )}
          {succes && <p className="epargne__succes" role="status">{succes}</p>}
          {action.isError && !liste.some(item => item.id === action.variables.id) && (
            <Alerte ton="danger">L’action sur l’objectif a échoué. Retrouvez l’objectif pour voir le détail du refus.</Alerte>
          )}
          {objectifs.data && !liste.length && <EtatVide>Aucun objectif d’épargne pour ce filtre.</EtatVide>}
          {liste.length > 0 && (
            <div className="epargne__objectifs">
              {liste.map(objectif => (
                <ObjectifCarte key={objectif.id} objectif={objectif}
                  compteEpargne={comptesEpargne.find(compte => compte.id === objectif.compte_epargne_id)}
                  comptesDisponibles={disponibles} libelleStatut={STATUTS[objectif.statut]} action={action} enCours={enCours} />
              ))}
            </div>
          )}
          {objectifs.isFetchNextPageError && <Alerte ton="danger">Impossible de charger les objectifs suivants.</Alerte>}
          {pagination && (
            <div className="epargne__pagination">
              <Bouton variante="secondaire" aria-disabled={paginationBloquee || undefined}
                onClick={() => { if (!paginationBloquee) objectifs.fetchNextPage() }}>
                {objectifs.hasNextPage ? 'Afficher plus d’objectifs' : 'Fin des résultats'}
              </Bouton>
              {objectifs.isFetchingNextPage && <p className="legende" role="status">Chargement des objectifs suivants…</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function SyntheseEpargne({ donnees }) {
  return (
    <div className="epargne__synthese" role="group" aria-label="Synthèse de l’épargne">
      <CarteMontants titre="Fonds disponibles" montants={donnees.fonds_disponibles} vide="Aucun fonds disponible." />
      <CarteMontants titre="Épargne totale" montants={donnees.par_devise} vide="Aucune épargne enregistrée." />
      <CarteMontants titre="Épargne libre" montants={donnees.epargne_libre} vide="Aucune épargne libre." />
    </div>
  )
}

function CarteMontants({ titre, montants, vide }) {
  return (
    <Carte balise="section">
      <h2>{titre}</h2>
      {montants.length === 0 ? <p className="legende">{vide}</p> : (
        <dl className="epargne__soldes">
          {montants.map(montant => (
            <div key={montant.devise}><dt>{montant.devise}</dt><dd><Montant {...montant} /></dd></div>
          ))}
        </dl>
      )}
    </Carte>
  )
}
