import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, libelle, TYPES_OPERATION } from '../../utils/libelles.js'
import './MouvementsCompte.css'

const PETIT_ECRAN = '(width < 768px)'
const TITRE_JOURNAL = 'Mouvements du compte'

function suivreLargeur(actualiser) {
  const media = window.matchMedia?.(PETIT_ECRAN)
  media?.addEventListener('change', actualiser)
  return () => media?.removeEventListener('change', actualiser)
}

function lireLargeur() {
  return window.matchMedia?.(PETIT_ECRAN).matches ?? false
}

export default function MouvementsCompte({ compte, mouvements, devise, periode, choisirDevise, choisirPeriode, erreurPeriode }) {
  const c = compte.data
  const champs = mouvements.error?.champs ?? {}
  const solde = devise ? c?.devises.find(d => d.devise === devise)?.solde
    : c?.devises.length === 1 ? c.devises[0].solde : null

  return (
    <section className="releve-compte" aria-labelledby="titre-releve-compte">
      <header className="releve-compte__entete">
        <Link to="/comptes">Retour aux comptes</Link>
        <h1 id="titre-releve-compte">{c ? `Mouvements · ${c.nom}` : 'Mouvements'}</h1>
        {c && <div><Badge ton={c.actif ? 'succes' : 'neutre'}>{c.actif ? 'Actif' : 'Désactivé'}</Badge></div>}
      </header>
      <EtatRequete requete={compte} chargement="Chargement du compte…" />
      {compte.isError && c && <p className="legende" role="status">Dernières données du compte chargées. L’actualisation a échoué.</p>}
      {c && (
        <>
          <Carte balise="section" className="releve-compte__filtres" aria-label="Filtres du relevé">
            <div className="releve-compte__saisie">
              <Champ libelle="Devise" erreur={champs.devise}>
                <select value={devise} onChange={e => choisirDevise(e.target.value)}>
                  <option value="">Toutes les devises</option>
                  {c.devises.map(d => <option key={d.devise} value={d.devise}>{d.devise}</option>)}
                </select>
              </Champ>
              <ChoixPeriode valeur={periode} onChange={choisirPeriode} erreurs={champs} />
            </div>
            {solde && (
              <dl className="releve-compte__solde">
                <dt>Solde actuel</dt>
                <dd><Montant {...solde} taille="grande" /></dd>
              </dl>
            )}
          </Carte>
          {erreurPeriode
            ? <p className="legende" role="status">{erreurPeriode}</p>
            : <Journal mouvements={mouvements} erreurChamp={Object.keys(champs).length > 0} />}
        </>
      )}
    </section>
  )
}

function Journal({ mouvements, erreurChamp }) {
  const lignes = mouvements.data?.pages.flatMap(page => page.elements) ?? []
  const pagination = mouvements.hasNextPage || (mouvements.data?.pages.length ?? 0) > 1
  const bloque = mouvements.isFetching || !mouvements.hasNextPage

  return (
    <section className="releve-compte__journal" aria-labelledby="titre-journal-compte">
      <h2 id="titre-journal-compte">Journal des mouvements</h2>
      {!erreurChamp && <EtatRequete requete={mouvements} chargement="Chargement des mouvements…" />}
      {mouvements.isError && mouvements.data && !mouvements.isFetchNextPageError && (
        <p className="legende" role="status">Derniers mouvements chargés. L’actualisation a échoué.</p>
      )}
      {mouvements.data && lignes.length === 0 && <EtatVide>Aucun mouvement sur cette période.</EtatVide>}
      {lignes.length > 0 && <RegistreMouvements lignes={lignes} />}
      {mouvements.isFetchNextPageError && (
        <p className="releve-compte__erreur" role="alert">Impossible de charger les mouvements suivants.</p>
      )}
      {pagination && (
        <div className="releve-compte__pagination">
          <Bouton variante="secondaire" aria-disabled={bloque || undefined} onClick={() => { if (!bloque) mouvements.fetchNextPage() }}>
            {mouvements.hasNextPage ? 'Afficher plus de mouvements' : 'Fin des résultats'}
          </Bouton>
          {mouvements.isFetchingNextPage && <p className="legende" role="status">Chargement des mouvements suivants…</p>}
        </div>
      )}
      {lignes.some(ligne => ligne.statut === 'ANNULEE') && (
        <p className="legende">Les opérations annulées restent dans l’historique et sont exclues du solde.</p>
      )}
    </section>
  )
}

function RegistreMouvements({ lignes }) {
  const mobile = useSyncExternalStore(suivreLargeur, lireLargeur, () => false)
  const liste = lignes.map(mouvement => (
    <LigneMouvement key={`${mouvement.nature}-${mouvement.id}`} mouvement={mouvement} mobile={mobile} />
  ))

  if (mobile) return <ul className="releve-compte__liste" role="list" aria-label={TITRE_JOURNAL}>{liste}</ul>

  return (
    <Tableau titre={TITRE_JOURNAL} masquerTitre>
      <thead>
        <tr><th scope="col">Date</th><th scope="col">Libellé</th><th scope="col" className="montant-cellule">Montant</th></tr>
      </thead>
      <tbody>{liste}</tbody>
    </Tableau>
  )
}

function LigneMouvement({ mouvement, mobile }) {
  const { nature, statut, montant, description, type_operation } = mouvement
  const ouverture = nature === 'OUVERTURE'
  const annule = statut === 'ANNULEE'
  const type = libelle(TYPES_OPERATION, type_operation)
  const texte = ouverture ? `Solde de départ (${montant.devise})` : description || type
  const date = <time dateTime={mouvement.date} className="releve-compte__date">{formaterDate(mouvement.date)}</time>
  const libelleLigne = (
    <>
      <span className="releve-compte__libelle">{texte}</span>
      {!ouverture && description && <span className="legende"> · {type}</span>}
      {annule && <span className="releve-compte__annulation legende"> · annulée</span>}
    </>
  )
  const valeur = <Montant {...montant} signe={!ouverture} />
  const classe = annule ? 'mouvement--annule' : undefined

  if (mobile) return (
    <li className={classe}>
      <div className="releve-compte__details">{date}<div>{libelleLigne}</div></div>
      <div className="releve-compte__montant">{valeur}</div>
    </li>
  )

  return (
    <tr className={classe}>
      <td>{date}</td>
      <th scope="row">{libelleLigne}</th>
      <td className="montant-cellule">{valeur}</td>
    </tr>
  )
}
