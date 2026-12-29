import { Link } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, libelle, SENS_A_QUALIFIER } from '../../utils/libelles.js'
import './AQualifier.css'

export default function AQualifier({ enAttente, nomCompte, ouvrir, listeRef, titreRef, succes, children }) {
  const lignes = enAttente.data?.pages.flatMap(page => page.elements) ?? []
  const pagination = enAttente.hasNextPage || (enAttente.data?.pages.length ?? 0) > 1

  return (
    <section className="a-qualifier" aria-labelledby="titre-a-qualifier">
      <header>
        <h1 id="titre-a-qualifier" ref={titreRef} tabIndex={-1}>Opérations « À qualifier »</h1>
        <p className="legende">Ces mouvements sont déjà inscrits au solde de leur compte. Qualifiez-les pour les intégrer aux budgets et aux analyses.</p>
      </header>
      <EtatRequete requete={enAttente} chargement="Chargement des opérations en attente…" />
      {succes && <p role="status" className="a-qualifier__succes">Opération qualifiée.</p>}
      {enAttente.isError && enAttente.data && !enAttente.isFetchNextPageError && (
        <p className="legende" role="status">Derniers résultats chargés. L’actualisation a échoué.</p>
      )}
      {enAttente.data && lignes.length === 0 && <EtatVide>Aucune opération en attente de qualification.</EtatVide>}
      {lignes.length > 0 && (
        <ul ref={listeRef} className="a-qualifier__liste" role="list" aria-label="Opérations en attente">
          {lignes.map(operation => (
            <li className="a-qualifier__ligne" key={operation.id}>
              <div className="a-qualifier__identite">
                <h2>{operation.description || 'Sans description'}</h2>
                <div className="a-qualifier__meta">
                  <time dateTime={operation.date_operation}>{formaterDate(operation.date_operation)}</time>
                  <span>{nomCompte(operation.compte_id)}</span>
                </div>
              </div>
              <div className="a-qualifier__montant">
                <Montant {...operation.montant} />
                <Badge>{libelle(SENS_A_QUALIFIER, operation.sens)}</Badge>
              </div>
              <div className="a-qualifier__actions">
                <Link to={`/transactions/${operation.id}`}>Détail</Link>
                <Bouton data-qualifier={operation.id} onClick={() => ouvrir(operation)}>Qualifier</Bouton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {enAttente.isFetchNextPageError && <p role="alert" className="bandeau-erreur">La page suivante n’a pas pu être chargée.</p>}
      {pagination && (
        <div className="a-qualifier__pagination">
          <Bouton variante="secondaire" aria-disabled={enAttente.isFetching || !enAttente.hasNextPage || undefined}
            onClick={() => { if (enAttente.hasNextPage && !enAttente.isFetching) enAttente.fetchNextPage() }}>
            {enAttente.hasNextPage ? 'Afficher plus' : 'Fin des résultats'}
          </Bouton>
          {enAttente.isFetchingNextPage && <p className="legende" role="status">Chargement des opérations suivantes…</p>}
        </div>
      )}
      {children}
    </section>
  )
}
