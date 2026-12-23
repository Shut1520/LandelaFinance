import Tableau from '../../components/Tableau.jsx'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import {
  CLES_HISTORIQUE,
  annulerOperation,
  lireDependances,
  listerOperations,
} from '../../services/historique.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import './Historique.css'

export default function PageTransactions() {
  useTitrePage('Transactions')
  const [texte, setTexte] = useState('')
  const [aAnnuler, setAAnnuler] = useState(null)
  const [motif, setMotif] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const client = useQueryClient()

  const operations = useInfiniteQuery({
    queryKey: CLES_HISTORIQUE.liste({ texte: texte || undefined }),
    queryFn: ({ pageParam }) => listerOperations({ texte: texte || undefined, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const dependances = useQuery({
    queryKey: ['operations', 'dependances', aAnnuler?.id],
    queryFn: () => lireDependances(aAnnuler.id),
    enabled: aAnnuler !== null,
  })
  const annulation = useMutation({
    mutationFn: () => annulerOperation(aAnnuler.id, { motif: motif.trim(), confirmation }),
    onSuccess: () => {
      setAAnnuler(null)
      setMotif('')
      setConfirmation(false)
      client.invalidateQueries({ queryKey: ['operations'] })
    },
  })

  function ouvrirAnnulation(operation) {
    annulation.reset()
    setMotif('')
    setConfirmation(false)
    setAAnnuler(operation)
  }

  const lignes = operations.data?.pages.flatMap((page) => page.elements) ?? []
  return (
    <section className="historique">
      <div className="entete-page">
        <h1>Transactions</h1>
        <Link className="bouton bouton--primaire" to="/operations/nouvelle">Nouvelle opération</Link>
      </div>
      <form className="historique__recherche" onSubmit={(e) => e.preventDefault()}>
        <Champ libelle="Rechercher">
          <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Description ou note" />
        </Champ>
      </form>
      <EtatRequete requete={operations} chargement="Chargement des transactions…" />
      {operations.data && lignes.length === 0 && <EtatVide>Aucune transaction pour l'instant.</EtatVide>}
      {lignes.length > 0 && (
        <Tableau titre="Historique des opérations" masquerTitre>
          <thead>
            <tr><th scope="col">Date</th><th scope="col">Libellé</th><th scope="col">Type</th><th scope="col" className="montant-cellule">Montant</th><th scope="col"><span className="visuellement-cache">Actions</span></th></tr>
          </thead>
          <tbody>
            {lignes.map((operation) => (
              <tr key={operation.id} className={operation.statut === 'ANNULEE' ? 'operation--annulee' : undefined}>
                <td>{formaterDate(operation.date_operation)}</td>
                <th scope="row">{operation.description || operation.categorie?.nom || 'Opération'}</th>
                <td>{operation.type_operation}</td>
                <td className="montant-cellule"><Montant {...operation.montant} /></td>
                <td>
                  <div className="historique__actions">
                    <Link to={`/transactions/${operation.id}`}>Détail</Link>
                    {operation.statut === 'ACTIVE' && (
                      <Bouton variante="lien" onClick={() => ouvrirAnnulation(operation)} aria-label={`Annuler ${operation.description || 'l’opération'}`}>
                        Annuler
                      </Bouton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}
      {operations.hasNextPage && (
        <Bouton variante="secondaire" onClick={() => operations.fetchNextPage()} disabled={operations.isFetchingNextPage}>
          Afficher plus
        </Bouton>
      )}

      <ConfirmDialog
        ouvert={aAnnuler !== null}
        titre="Annuler définitivement l’opération ?"
        libelleConfirmer="Annuler définitivement"
        confirmationPossible={confirmation && motif.trim().length > 0}
        enCours={annulation.isPending}
        onAnnuler={() => setAAnnuler(null)}
        onConfirmer={() => { if (!annulation.isPending) annulation.mutate() }}
      >
        {dependances.isPending && <p className="legende">Chargement des conséquences…</p>}
        {dependances.data && (
          <ul>
            {dependances.data.effets.map((effet) => <li key={effet}>{effet}</li>)}
          </ul>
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
    </section>
  )
}
