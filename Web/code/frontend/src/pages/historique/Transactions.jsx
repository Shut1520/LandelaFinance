import { useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, libelle, messageErreur, TYPES_OPERATION } from '../../utils/libelles.js'
import './Historique.css'

const requeteMobile = '(width < 768px)'

function suivreLargeur(actualiser) {
  const media = window.matchMedia?.(requeteMobile)
  media?.addEventListener('change', actualiser)
  return () => media?.removeEventListener('change', actualiser)
}

function enMobile() {
  return window.matchMedia?.(requeteMobile).matches ?? false
}

function nomOperation(operation) {
  return operation.description || operation.categorie?.nom || 'Opération'
}

function LibelleOperation({ operation }) {
  return (
    <span className="historique__libelle">
      {nomOperation(operation)}
      {operation.statut === 'ANNULEE' && <Badge>Annulée</Badge>}
    </span>
  )
}

function ActionsOperation({ operation, onAnnuler, recherche }) {
  return (
    <div className="historique__actions">
      <Link to={`/transactions/${operation.id}`} className="historique__detail" state={{ recherche }}>Détail</Link>
      {operation.statut === 'ACTIVE' && (
        <Bouton variante="lien" onClick={() => onAnnuler(operation)}
          aria-label={`Annuler ${nomOperation(operation)}`}>Annuler</Bouton>
      )}
    </div>
  )
}

export function DialogueAnnulationTransaction({ operation, dependances, annulation, fermer }) {
  const [motif, setMotif] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const autorisee = dependances.data?.annulable === true && !dependances.isError
  return (
    <ConfirmDialog ouvert titre="Annuler définitivement l’opération ?"
      libelleConfirmer="Annuler définitivement"
      confirmationPossible={autorisee && confirmation && motif.trim().length > 0}
      enCours={annulation.isPending} onAnnuler={fermer}
      onConfirmer={() => annulation.mutate({ motif: motif.trim(), confirmation })}>
      <p className="historique__cible">
        <strong>{nomOperation(operation)}</strong>
        <Montant {...operation.montant} />
      </p>
      <EtatRequete requete={dependances} chargement="Chargement des conséquences…" />
      {dependances.data && (
        <>
          {!autorisee && <p className="bandeau-erreur" role="status">L’annulation n’est pas disponible pour cette opération.</p>}
          {dependances.data.effets.length > 0 && (
            <ul>{dependances.data.effets.map((effet, index) => <li key={index}>{effet}</li>)}</ul>
          )}
        </>
      )}
      <Champ libelle="Motif" obligatoire>
        <input value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} />
      </Champ>
      <label className="confirmation__case">
        <input type="checkbox" checked={confirmation} onChange={(e) => setConfirmation(e.target.checked)} />
        Je confirme que cette annulation est irréversible.
      </label>
      {annulation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(annulation.error)}</p>}
    </ConfirmDialog>
  )
}

export default function Transactions({ texte, onChange, operations, onAnnuler, children }) {
  const mobile = useSyncExternalStore(suivreLargeur, enMobile, () => false)
  const { search } = useLocation()
  const champ = useRef(null)
  const lignes = operations.data?.pages.flatMap(page => page.elements) ?? []
  const filtre = texte.trim()
  const pagesChargees = operations.data?.pages.length ?? 0
  const pagination = operations.hasNextPage || pagesChargees > 1
  const attentePage = operations.isFetchingNextPage
  return (
    <section className="historique" aria-labelledby="titre-transactions">
      <h1 id="titre-transactions">Transactions</h1>
      <form className="historique__recherche" role="search" aria-label="Recherche de transactions"
        onSubmit={(e) => e.preventDefault()}>
        <Champ libelle="Rechercher">
          <input ref={champ} value={texte} onChange={(e) => onChange(e.target.value)}
            placeholder="Description ou note" />
        </Champ>
        {texte && (
          <Bouton variante="secondaire" onClick={() => { onChange(''); champ.current?.focus() }}>Effacer</Bouton>
        )}
      </form>
      <EtatRequete requete={operations} chargement="Chargement des transactions…" />
      {operations.isError && operations.data && !operations.isFetchNextPageError && (
        <p className="legende" role="status">Derniers résultats chargés. L’actualisation a échoué.</p>
      )}
      {operations.data && lignes.length === 0 && (
        <EtatVide>{filtre ? 'Aucune transaction ne correspond à cette recherche.' : 'Aucune transaction pour l’instant.'}</EtatVide>
      )}
      {lignes.length > 0 && (mobile ? (
        <ul className="historique__liste" aria-label="Historique des opérations" role="list">
          {lignes.map(operation => (
            <li key={operation.id}>
              <LibelleOperation operation={operation} />
              <div className="historique__montant"><Montant {...operation.montant} /></div>
              <div className="historique__meta">
                <time dateTime={operation.date_operation}>{formaterDate(operation.date_operation)}</time>
                <span>{libelle(TYPES_OPERATION, operation.type_operation)}</span>
              </div>
              <ActionsOperation operation={operation} onAnnuler={onAnnuler} recherche={search} />
            </li>
          ))}
        </ul>
      ) : (
        <Tableau titre="Historique des opérations" masquerTitre>
          <thead>
            <tr>
              <th scope="col">Date</th><th scope="col">Libellé</th><th scope="col">Type</th>
              <th scope="col" className="montant-cellule">Montant</th><th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map(operation => (
              <tr key={operation.id}>
                <td><time dateTime={operation.date_operation}>{formaterDate(operation.date_operation)}</time></td>
                <th scope="row"><LibelleOperation operation={operation} /></th>
                <td>{libelle(TYPES_OPERATION, operation.type_operation)}</td>
                <td className="montant-cellule"><Montant {...operation.montant} /></td>
                <td><ActionsOperation operation={operation} onAnnuler={onAnnuler} recherche={search} /></td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      ))}
      {operations.isFetchNextPageError && (
        <p className="bandeau-erreur" role="alert">La page suivante n’a pas pu être chargée.</p>
      )}
      {pagination && (
        <div className="historique__pagination">
          <Bouton variante="secondaire" aria-disabled={operations.isFetching || !operations.hasNextPage || undefined}
            onClick={() => { if (operations.hasNextPage && !operations.isFetching) operations.fetchNextPage() }}>
            {operations.hasNextPage ? 'Afficher plus' : 'Fin des résultats'}
          </Bouton>
          {attentePage && <span role="status" className="legende">Chargement des transactions suivantes…</span>}
        </div>
      )}
      {children}
    </section>
  )
}
