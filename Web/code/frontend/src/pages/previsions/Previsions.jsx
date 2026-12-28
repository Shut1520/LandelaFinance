import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import {
  ETATS_PREVISION, FREQUENCES_RECURRENCE, formaterDate, messageErreur,
} from '../../utils/libelles.js'
import { AnnulationPrevision, PaiementPrevision, ReportPrevision } from './ActionsPrevision.jsx'
import './Previsions.css'

const ETATS_OUVERTS = ['PREVUE', 'REPORTEE', 'EN_RETARD']
const TONS = { PREVUE: 'info', REALISEE: 'succes', ANNULEE: 'neutre', REPORTEE: 'attention', EN_RETARD: 'danger' }
const CONFIRMATIONS = {
  paiement: 'Paiement enregistré.',
  report: 'Échéance reportée.',
  annulation: 'Prévision annulée.',
  suspension: 'Récurrence suspendue.',
  reprise: 'Récurrence reprise.',
}
const ETATS_RECURRENCE = { ACTIVE: 'active', SUSPENDUE: 'suspendue', ANNULEE: 'annulée' }
const JOUR_MS = 86400000

function dateEffective(prevision) {
  return prevision.date_report ?? prevision.date_ajustee ?? prevision.date_echeance
}

function DateCourte({ date }) {
  return <time dateTime={date}>{formaterDate(date)}</time>
}

function EtatPrevision({ etat }) {
  return <Badge ton={TONS[etat]}>{ETATS_PREVISION[etat]}</Badge>
}

function SectionOccurrences({ occurrences, fenetre, surFenetre }) {
  const titreId = useId()
  const [du, setDu] = useState(fenetre?.du ?? '')
  const [au, setAu] = useState(fenetre?.au ?? '')
  const duree = Date.parse(au) - Date.parse(du)
  let erreur
  if (duree < 0) erreur = 'La fin ne peut pas précéder le début.'
  if (duree > 366 * JOUR_MS) erreur = 'La fenêtre ne peut pas dépasser 366 jours.'
  const possible = du && au && !erreur && !occurrences.isFetching

  return (
    <Carte balise="section" className="previsions__occurrences" aria-labelledby={titreId}>
      <h2 id={titreId}>Occurrences à venir</h2>
      <p className="legende">Affiche les échéances selon leur date théorique. Le service ajoute celles qui manquent pour les récurrences actives, sans enregistrer de paiement.</p>
      <form className="previsions__occurrences-form" onSubmit={e => {
        e.preventDefault()
        if (possible) surFenetre({ du, au })
      }}>
        <div className="previsions__dates">
          <Champ libelle="Début des occurrences" obligatoire>
            <input required type="date" value={du} onChange={e => setDu(e.target.value)} />
          </Champ>
          <Champ libelle="Fin des occurrences" erreur={erreur} obligatoire>
            <input required type="date" min={du || undefined} value={au} onChange={e => setAu(e.target.value)} />
          </Champ>
        </div>
        <Bouton variante="secondaire" type="submit" disabled={!possible} enCours={occurrences.isFetching}>
          Afficher les occurrences
        </Bouton>
      </form>
      {fenetre && (
        <>
          <p className="legende">Fenêtre affichée · <DateCourte date={fenetre.du} /> – <DateCourte date={fenetre.au} /></p>
          <EtatRequete requete={occurrences} chargement="Chargement des occurrences…" />
          {occurrences.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Les dernières occurrences restent affichées.</Alerte>}
          {occurrences.data?.length === 0 && <EtatVide>Aucune occurrence dans cette fenêtre.</EtatVide>}
          {occurrences.data?.length > 0 && (
            <ul className="previsions__occurrences-liste">
              {occurrences.data.map(prevision => {
                const theorique = prevision.date_theorique ?? prevision.date_echeance
                const effective = dateEffective(prevision)
                return (
                  <li key={prevision.id}>
                    <div className="previsions__ligne">
                      <DateCourte date={theorique} />
                      <EtatPrevision etat={prevision.etat} />
                    </div>
                    <strong>{prevision.libelle}</strong>
                    <p>Prévu · <Montant {...prevision.montant} /></p>
                    {theorique !== effective && <p className="legende">Échéance effective · <DateCourte date={effective} /></p>}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Carte>
  )
}

function CartePrevision({ prevision, comptes, nomCategorie, action, surAnnulation }) {
  const titreId = useId()
  const effective = dateEffective(prevision)
  const ouverte = ETATS_OUVERTS.includes(prevision.etat)
  const regleeEnPartie = Number(prevision.montant_paye.montant) !== 0
  const recurrence = prevision.recurrence
  const compte = comptes.data?.find(compte => compte.id === prevision.compte_suggere_id)
  const typeBascule = recurrence?.etat === 'ACTIVE' ? 'suspension' : 'reprise'
  const basculeCourante = action.variables?.id === prevision.id && action.variables.type === typeBascule
  const originale = prevision.date_theorique ?? prevision.date_echeance

  return (
    <Carte className="previsions__carte" aria-labelledby={titreId}>
      <header className="previsions__ligne">
        <h3 id={titreId}>{prevision.libelle}</h3>
        <div className="previsions__badges">
          <EtatPrevision etat={prevision.etat} />
          {prevision.estimation && <Badge>Montant estimé</Badge>}
        </div>
      </header>
      <dl className="previsions__mesures previsions__mesures--echeance">
        <div>
          <dt>Échéance</dt>
          <dd><DateCourte date={effective} /></dd>
          {originale !== effective && <dd className="legende">Date initiale · <DateCourte date={originale} /></dd>}
        </div>
        <div><dt>Montant prévu</dt><dd><Montant {...prevision.montant} /></dd></div>
      </dl>
      {(regleeEnPartie || prevision.etat === 'REALISEE') && (
        <dl className="previsions__mesures">
          <div><dt>Déjà réglé</dt><dd><Montant {...prevision.montant_paye} /></dd></div>
          <div><dt>Reste à régler</dt><dd><Montant {...prevision.montant_restant} /></dd></div>
          {Number(prevision.depassement.montant) !== 0 && (
            <div><dt>Dépassement</dt><dd><Montant {...prevision.depassement} /></dd></div>
          )}
        </dl>
      )}
      {(nomCategorie || compte || recurrence) && (
        <dl className="previsions__infos">
          {nomCategorie && <div><dt>Catégorie</dt><dd>{nomCategorie}</dd></div>}
          {compte && <div><dt>Compte suggéré</dt><dd>{compte.nom}</dd></div>}
          {recurrence && (
            <div>
              <dt>Récurrence</dt>
              <dd>
                {FREQUENCES_RECURRENCE[recurrence.frequence]} · {ETATS_RECURRENCE[recurrence.etat]}
                {recurrence.jour_du_mois && ` · Jour ${recurrence.jour_du_mois} du mois`}
                {recurrence.date_fin && <> · Jusqu’au <DateCourte date={recurrence.date_fin} /></>}
              </dd>
            </div>
          )}
        </dl>
      )}
      {prevision.frais_prevus.length > 0 && (
        <div className="previsions__frais">
          <h4>Frais associés</h4>
          <ul>
            {prevision.frais_prevus.map(frais => (
              <li key={frais.id}>
                <strong>{frais.libelle}</strong>
                <p>Prévu · <Montant {...frais.montant_prevu} /></p>
                {frais.montant_reel && <p>Réel · <Montant {...frais.montant_reel} /></p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ouverte && (
        <details className="previsions__details">
          <summary>Actions de la prévision</summary>
          <div className="previsions__actions">
            <PaiementPrevision key={prevision.montant_restant.montant} prevision={prevision} comptes={comptes} action={action} />
            <ReportPrevision prevision={prevision} echeance={effective} action={action} />
            <div className="previsions__commandes">
              <Link className="bouton bouton--secondaire" to={`/previsions/${prevision.id}/modifier`}>Modifier</Link>
              {recurrence && recurrence.etat !== 'ANNULEE' && (
                <Bouton
                  variante="secondaire"
                  disabled={action.isPending}
                  enCours={action.isPending && basculeCourante}
                  onClick={() => action.mutate({ id: prevision.id, libelle: prevision.libelle, type: typeBascule })}
                >
                  {typeBascule === 'suspension' ? 'Suspendre la récurrence' : 'Reprendre la récurrence'}
                </Bouton>
              )}
              <Bouton variante="secondaire" disabled={action.isPending} onClick={() => surAnnulation(prevision)}>
                Annuler la prévision
              </Bouton>
            </div>
            {basculeCourante && action.isError && <Alerte ton="danger">{messageErreur(action.error)}</Alerte>}
          </div>
        </details>
      )}
    </Carte>
  )
}

export default function Previsions({
  registre, filtres, surFiltres, plageInvalide, comptes, categories, occurrences, fenetre, surFenetre, action,
}) {
  const titreRegistreId = useId()
  const [cible, setCible] = useState(null)
  const filtreEtat = useRef(null)
  const { etat, du, au } = filtres
  const liste = registre.data?.pages.flatMap(page => page.elements) ?? []
  const nomsCategories = Object.fromEntries(categories.map(categorie => [categorie.id, categorie.nom]))
  const filtresActifs = Boolean(etat || du || au)

  useEffect(() => {
    if (!action.isSuccess || cible) return undefined
    const tache = setTimeout(() => {
      if (document.activeElement === document.body) filtreEtat.current?.focus()
    }, 0)
    return () => clearTimeout(tache)
  }, [action.isSuccess, cible])

  return (
    <section className="previsions">
      <header className="entete-page previsions__ligne">
        <h1>Prévisions</h1>
        <Link className="bouton bouton--primaire" to="/previsions/nouvelle">Nouvelle prévision</Link>
      </header>
      <fieldset className="previsions__filtres">
        <legend>Filtrer les échéances</legend>
        <Champ libelle="État">
          <select ref={filtreEtat} value={etat} onChange={e => surFiltres({ ...filtres, etat: e.target.value })}>
            <option value="">Tous les états</option>
            {Object.entries(ETATS_PREVISION).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
          </select>
        </Champ>
        <div className="previsions__dates">
          <Champ libelle="Échéance du">
            <input type="date" value={du} onChange={e => surFiltres({ ...filtres, du: e.target.value })} />
          </Champ>
          <Champ libelle="Échéance au" erreur={plageInvalide ? 'La fin ne peut pas précéder le début.' : undefined}>
            <input type="date" min={du || undefined} value={au} onChange={e => surFiltres({ ...filtres, au: e.target.value })} />
          </Champ>
        </div>
      </fieldset>
      {action.isSuccess && <Alerte ton="succes">{action.variables.libelle} · {CONFIRMATIONS[action.variables.type]}</Alerte>}
      <div className="previsions__grille">
        <section className="previsions__registre" aria-labelledby={titreRegistreId}>
          <h2 id={titreRegistreId}>Échéances</h2>
          {!plageInvalide && (
            <>
              <EtatRequete requete={registre} chargement="Chargement des prévisions…" />
              {registre.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Les dernières échéances restent affichées.</Alerte>}
              {registre.data && liste.length === 0 && (
                <EtatVide>{filtresActifs ? 'Aucune prévision pour ces filtres.' : 'Aucune prévision enregistrée.'}</EtatVide>
              )}
              {liste.map(prevision => (
                <CartePrevision
                  key={prevision.id}
                  prevision={prevision}
                  comptes={comptes}
                  nomCategorie={nomsCategories[prevision.categorie_id]}
                  action={action}
                  surAnnulation={prevision => { action.reset(); setCible(prevision) }}
                />
              ))}
              {registre.isFetchNextPageError && <Alerte ton="danger">{messageErreur(registre.error)}</Alerte>}
              {registre.hasNextPage && (
                <Bouton variante="secondaire" enCours={registre.isFetchingNextPage} disabled={registre.isFetching}
                  onClick={() => registre.fetchNextPage()}>
                  Charger plus d’échéances
                </Bouton>
              )}
            </>
          )}
        </section>
        <SectionOccurrences occurrences={occurrences} fenetre={fenetre} surFenetre={surFenetre} />
      </div>
      {cible && <AnnulationPrevision prevision={cible} action={action} fermer={() => setCible(null)} />}
    </section>
  )
}
