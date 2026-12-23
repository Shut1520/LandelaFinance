import Tableau from '../../components/Tableau.jsx'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, lireCompte, lireMouvements } from '../../services/comptes.js'
import { formaterDate, libelle, messageErreur, TYPES_OPERATION } from '../../utils/libelles.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT } from '../../utils/periodes.js'
import './Comptes.css'

/** Relevé d'un compte (CPT-09) : solde de départ de chaque devise puis mouvements, du plus récent au plus ancien. */
export default function PageMouvements() {
  const id = Number(useParams().id)
  // key : les filtres d'un compte (devise, période) ne passent pas à un autre si l'adresse change.
  return <Releve key={id} id={id} />
}

function Releve({ id }) {
  const compte = useQuery({ queryKey: CLES.compte(id), queryFn: () => lireCompte(id) })
  useTitrePage(compte.data ? `Mouvements · ${compte.data.nom}` : 'Mouvements')
  const [devise, setDevise] = useState('')
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const filtres = parametresPeriode(periode)
  const complets = filtres && { ...filtres, devise: devise || undefined }
  const mouvements = useInfiniteQuery({
    queryKey: CLES.mouvements(id, complets),
    queryFn: ({ pageParam }) => lireMouvements(id, { ...complets, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
    enabled: complets !== null && compte.isSuccess,
  })
  const lignes = mouvements.data?.pages.flatMap((p) => p.elements) ?? []
  const champs = mouvements.error?.champs ?? {}
  return (
    <section className="comptes">
      <h1>{compte.data ? `Mouvements · ${compte.data.nom}` : 'Mouvements'}</h1>
      <p><Link to="/comptes">Retour aux comptes</Link></p>
      <EtatRequete requete={compte} />
      {compte.data && (
        <div className="filtres">
          <Champ libelle="Devise" erreur={champs.devise}>
            <select value={devise} onChange={(e) => setDevise(e.target.value)}>
              <option value="">Toutes</option>
              {compte.data.devises.map((d) => <option key={d.devise} value={d.devise}>{d.devise}</option>)}
            </select>
          </Champ>
          <ChoixPeriode valeur={periode} onChange={setPeriode} erreurs={champs} />
        </div>
      )}
      {complets === null && <p className="legende">Choisissez les deux dates de la période.</p>}
      {complets !== null && mouvements.isPending && <p className="legende" role="status">Chargement des mouvements…</p>}
      {mouvements.isError && Object.keys(champs).length === 0 && (
        <p className="bandeau-erreur" role="alert">{messageErreur(mouvements.error)}</p>
      )}
      {mouvements.data && lignes.length === 0 && <EtatVide>Aucun mouvement sur cette période.</EtatVide>}
      {lignes.length > 0 && (
        <Tableau titre="Mouvements du compte" masquerTitre>
          <thead>
            <tr><th scope="col">Date</th><th scope="col">Libellé</th><th scope="col" className="montant-cellule">Montant</th></tr>
          </thead>
          <tbody>
            {lignes.map((m) => <LigneMouvement key={`${m.nature}-${m.id}`} mouvement={m} />)}
          </tbody>
        </Tableau>
      )}
      {mouvements.hasNextPage && (
        <Bouton variante="secondaire" onClick={() => mouvements.fetchNextPage()} disabled={mouvements.isFetchingNextPage}>
          Afficher plus de mouvements
        </Bouton>
      )}
      <p className="legende">Les opérations annulées restent visibles, barrées ; elles ne comptent plus dans le solde.</p>
    </section>
  )
}

function LigneMouvement({ mouvement: m }) {
  const annule = m.statut === 'ANNULEE'
  const texte = m.nature === 'OUVERTURE'
    ? `Solde de départ (${m.montant.devise})`
    : m.description || libelle(TYPES_OPERATION, m.type_operation)
  return (
    <tr className={annule ? 'mouvement--annule' : undefined}>
      <td>{formaterDate(m.date)}</td>
      <td>
        {texte}
        {m.nature === 'MOUVEMENT' && m.description && <span className="legende"> · {libelle(TYPES_OPERATION, m.type_operation)}</span>}
        {annule && <span className="legende"> · annulée</span>}
      </td>
      <td className="montant-cellule"><Montant {...m.montant} signe={m.nature === 'MOUVEMENT'} /></td>
    </tr>
  )
}
