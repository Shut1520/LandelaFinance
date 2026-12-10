import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { listerComptes } from '../../services/comptes.js'
import { CLES_SAISIE_AVANCEE, listerAQualifier } from '../../services/saisie.js'
import { formaterDate, libelle, messageErreur, SENS_A_QUALIFIER } from '../../utils/libelles.js'
import './AQualifier.css'

export default function PageAQualifier() {
  useTitrePage('À qualifier')
  const comptes = useQuery({
    queryKey: ['comptes', 'liste', 'actifs'],
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const enAttente = useInfiniteQuery({
    queryKey: CLES_SAISIE_AVANCEE.aQualifier(),
    queryFn: ({ pageParam }) => listerAQualifier({ curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const lignes = enAttente.data?.pages.flatMap((page) => page.elements) ?? []
  const nomCompte = (compteId) =>
    comptes.data?.elements.find((c) => c.id === compteId)?.nom ?? `Compte n° ${compteId}`

  return (
    <section className="a-qualifier">
      <h1>Opérations « À qualifier »</h1>
      <p className="legende">
        Ces opérations ont bien bougé le solde de leur compte, mais elles ne sont encore ni des revenus,
        ni des dépenses, ni des transferts : elles sont exclues des budgets et des analyses tant qu’elles
        ne sont pas qualifiées. La qualification sera disponible prochainement.
      </p>
      <EtatRequete requete={enAttente} chargement="Chargement des opérations en attente…" />
      {enAttente.isError && <p className="bandeau-erreur" role="alert">{messageErreur(enAttente.error)}</p>}
      {enAttente.data && lignes.length === 0 && <p>Aucune opération en attente de qualification.</p>}
      {lignes.length > 0 && (
        <ul className="a-qualifier__liste">
          {lignes.map((operation) => (
            <li className="a-qualifier__ligne" key={operation.id}>
              <div>
                <p className="a-qualifier__description">{operation.description || 'Sans description'}</p>
                <p className="legende">
                  {formaterDate(operation.date_operation)} — {nomCompte(operation.compte_id)}
                  {' '}— {libelle(SENS_A_QUALIFIER, operation.sens)}
                </p>
              </div>
              <Montant {...operation.montant} />
              <Link to={`/transactions/${operation.id}`}>Détail</Link>
            </li>
          ))}
        </ul>
      )}
      {enAttente.hasNextPage && (
        <Bouton
          variante="secondaire"
          disabled={enAttente.isFetchingNextPage}
          onClick={() => enAttente.fetchNextPage()}
        >
          Charger plus
        </Bouton>
      )}
    </section>
  )
}
