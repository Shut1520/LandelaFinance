import Tableau from '../../components/Tableau.jsx'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, desactiverCompte, lireDevises, listerComptes, reactiverCompte } from '../../services/comptes.js'
import { libelle, messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import Patrimoine from './Patrimoine.jsx'
import './Comptes.css'

const ONGLETS = { actifs: 'Actifs', desactives: 'Désactivés', tous: 'Tous' }

/** Comptes (CPT-01, CPT-06, CPT-07, CPT-11) : patrimoine, liste filtrée par état, désactivation. */
export default function PageComptes() {
  useTitrePage('Comptes')
  const [parametres, setParametres] = useSearchParams()
  const etat = ONGLETS[parametres.get('etat')] ? parametres.get('etat') : 'actifs'
  const client = useQueryClient()
  const comptes = useInfiniteQuery({
    queryKey: CLES.liste(etat),
    queryFn: ({ pageParam }) => listerComptes({ etat, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises })
  const [aDesactiver, setADesactiver] = useState(null)
  const [motif, setMotif] = useState('')
  const rafraichir = () => client.invalidateQueries({ queryKey: CLES.comptes })
  const desactivation = useMutation({
    mutationFn: () => desactiverCompte(aDesactiver.id, motif.trim()),
    onSuccess: () => { setADesactiver(null); rafraichir() },
  })
  const reactivation = useMutation({ mutationFn: reactiverCompte, onSuccess: rafraichir })

  const liste = comptes.data?.pages.flatMap((p) => p.elements) ?? []
  // Une devise désactivée mais encore tenue garde sa colonne : son solde compte dans le patrimoine.
  const codes = [...new Set([
    ...(devises.data ?? []).filter((d) => d.active).map((d) => d.code),
    ...liste.flatMap((c) => c.devises.map((d) => d.devise)),
  ])].sort()

  function ouvrirDesactivation(compte) {
    desactivation.reset()
    setMotif('')
    setADesactiver(compte)
  }

  return (
    <section className="comptes">
      <div className="entete-page">
        <h1>Comptes</h1>
        <Link className="bouton bouton--primaire" to="/comptes/nouveau">Nouveau compte</Link>
      </div>
      <Patrimoine />

      <nav className="onglets" aria-label="État des comptes">
        {Object.entries(ONGLETS).map(([cle, texte]) => (
          <button
            key={cle}
            type="button"
            className={`onglet${cle === etat ? ' onglet--actif' : ''}`}
            aria-pressed={cle === etat}
            onClick={() => { reactivation.reset(); setParametres(cle === 'actifs' ? {} : { etat: cle }, { replace: true }) }}
          >
            {texte}
          </button>
        ))}
      </nav>

      <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
      <EtatRequete requete={devises} chargement="" />
      {reactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(reactivation.error)}</p>}
      {comptes.data && liste.length === 0 && (
        <EtatVide>{etat === 'desactives' ? 'Aucun compte désactivé.' : 'Aucun compte pour l’instant.'}</EtatVide>
      )}
      {liste.length > 0 && (
        <Tableau titre="Soldes des comptes" masquerTitre>
          <thead>
            <tr role="row">
              <th scope="col" role="columnheader">Compte</th>
              {codes.map((c) => <th scope="col" role="columnheader" className="montant-cellule" key={c}>{c}</th>)}
              <th scope="col" role="columnheader"><span className="visuellement-cache">Actions</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {liste.map((compte) => (
              <LigneCompte
                key={compte.id}
                compte={compte}
                codes={codes}
                onDesactiver={() => ouvrirDesactivation(compte)}
                onReactiver={() => { if (!reactivation.isPending) reactivation.mutate(compte.id) }}
              />
            ))}
          </tbody>
        </Tableau>
      )}
      {comptes.hasNextPage && (
        <Bouton variante="secondaire" onClick={() => comptes.fetchNextPage()} disabled={comptes.isFetchingNextPage}>
          Afficher plus de comptes
        </Bouton>
      )}
      <p className="legende">Un compte désactivé garde tout son historique ; il n’accepte simplement plus de mouvements.</p>

      <ConfirmDialog
        ouvert={aDesactiver !== null}
        titre={`Désactiver « ${aDesactiver?.nom ?? ''} » ?`}
        libelleConfirmer="Désactiver"
        enCours={desactivation.isPending}
        onAnnuler={() => setADesactiver(null)}
        onConfirmer={() => { if (!desactivation.isPending) desactivation.mutate() }}
      >
        <p>Le compte et son historique sont conservés. Il n’accepte plus de mouvements ; vous pourrez le réactiver.</p>
        <Champ libelle="Motif (facultatif)">
          <input value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} />
        </Champ>
        {desactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(desactivation.error)}</p>}
      </ConfirmDialog>
    </section>
  )
}

function LigneCompte({ compte, codes, onDesactiver, onReactiver }) {
  const parDevise = Object.fromEntries(compte.devises.map((d) => [d.devise, d.solde]))
  const type = libelle(TYPES_COMPTE, compte.type_compte)
  return (
    <tr role="row" className={compte.actif ? undefined : 'compte--inactif'}>
      <th scope="row" role="rowheader">
        <span className="compte__nom">{compte.nom}</span>
        <span className="legende compte__type">
          {type}{compte.est_epargne && compte.type_compte !== 'EPARGNE' ? ', épargne' : ''}{compte.actif ? '' : ', désactivé'}
        </span>
      </th>
      {codes.map((c) => (
        <td key={c} role="cell" className="montant-cellule" data-devise={c}>
          {parDevise[c] ? <Montant {...parDevise[c]} /> : <><span aria-hidden="true">—</span><span className="visuellement-cache">Pas de {c}</span></>}
        </td>
      ))}
      <td role="cell">
        <div className="compte__actions">
          <Link to={`/comptes/${compte.id}/mouvements`} aria-label={`Mouvements de ${compte.nom}`}>Mouvements</Link>
          <Link to={`/comptes/${compte.id}/modifier`} aria-label={`Modifier ${compte.nom}`}>Modifier</Link>
          {compte.actif ? (
            <Bouton variante="lien" onClick={onDesactiver} aria-label={`Désactiver ${compte.nom}`}>Désactiver</Bouton>
          ) : (
            <Bouton variante="lien" onClick={onReactiver} aria-label={`Réactiver ${compte.nom}`}>Réactiver</Bouton>
          )}
        </div>
      </td>
    </tr>
  )
}
