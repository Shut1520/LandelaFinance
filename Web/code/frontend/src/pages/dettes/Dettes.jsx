import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import { FormulaireEngagement, FormulaireRemboursement } from './FormulairesDettes.jsx'
import './Dettes.css'

const STATUTS = { EN_COURS: 'En cours', SOLDE: 'Soldée', ANNULE: 'Annulée' }
const TONS = { EN_COURS: 'info', SOLDE: 'succes', ANNULE: 'neutre' }
const TYPES = { DETTE: 'Dettes', CREANCE: 'Créances' }

export default function Dettes({
  sens, choisirSens, statut, choisirStatut, tiers, comptes, engagements, creationTier, creation, remboursement,
}) {
  const [creationOuverte, ouvrirCreation] = useState(true)
  const titreCreation = useRef(null)
  const filtre = useRef(null)
  const dette = sens === 'DETTE'
  const choixComptes = comptes.data?.filter(compte => compte.actif !== false)
  const liste = engagements.data?.pages.flatMap(page => page.elements) ?? []
  const enCours = creation.isPending || creationTier.isPending || remboursement.isPending
  const reussi = remboursement.isSuccess && remboursement.variables.sens === sens
  const pagination = engagements.hasNextPage || (engagements.data?.pages.length ?? 0) > 1
  const bloque = engagements.isFetching || !engagements.hasNextPage

  useEffect(() => {
    if (!reussi) return
    const minuterie = setTimeout(() => {
      if (document.activeElement === document.body) filtre.current?.focus()
    }, 0)
    return () => clearTimeout(minuterie)
  }, [reussi, remboursement.submittedAt])

  return (
    <div className="dettes">
      <h1>Dettes et créances</h1>
      <div className="dettes__sens" role="group" aria-label="Type d’engagement">
        {Object.entries(TYPES).map(([code, libelle]) => (
          <Bouton key={code} variante="secondaire" aria-pressed={sens === code} aria-disabled={enCours || undefined}
            onClick={() => {
              if (enCours || sens === code) return
              creation.reset()
              creationTier.reset()
              remboursement.reset()
              choisirSens(code)
            }}>
            {libelle}
          </Bouton>
        ))}
      </div>
      <div className="dettes__grille">
        <Carte balise="details" className="dettes__creation" open={creationOuverte}
          onToggle={e => ouvrirCreation(e.currentTarget.open)}>
          <summary ref={titreCreation}><h2>{dette ? 'Nouvelle dette' : 'Nouvelle créance'}</h2></summary>
          <div className="dettes__creation-contenu">
            <EtatRequete requete={tiers} chargement="Chargement des tiers…" />
            <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
            {((tiers.isError && tiers.data) || (comptes.isError && comptes.data)) && (
              <p className="legende" role="status">Derniers choix chargés. L’actualisation a échoué.</p>
            )}
            {choixComptes?.length === 0 && <p>Aucun compte actif. <Link to="/comptes/nouveau">Créer un compte</Link></p>}
            {tiers.data && choixComptes && (
              <FormulaireEngagement key={sens} sens={sens} tiers={tiers.data.filter(tier => tier.actif !== false)}
                comptes={choixComptes} creation={creation} creationTier={creationTier} enCours={enCours} />
            )}
          </div>
        </Carte>

        <section className="dettes__registre" aria-labelledby="titre-registre-engagements">
          <div className="dettes__entete">
            <h2 id="titre-registre-engagements">{dette ? 'Mes dettes' : 'Mes créances'}</h2>
            <Champ libelle="Filtrer par statut" erreur={engagements.error?.champs?.statut}>
              <select value={statut} ref={filtre} onChange={e => choisirStatut(e.target.value)}>
                <option value="">Tous</option>
                {Object.entries(STATUTS).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
              </select>
            </Champ>
          </div>
          {!engagements.error?.champs?.statut && <EtatRequete requete={engagements} chargement="Chargement des engagements…" />}
          {engagements.isError && engagements.data && !engagements.isFetchNextPageError && (
            <p className="legende" role="status">Derniers engagements chargés. L’actualisation a échoué.</p>
          )}
          {reussi && (
            <div className="dettes__succes" role="status">
              {dette ? 'Remboursement payé enregistré.' : 'Remboursement reçu enregistré.'}
              {remboursement.data?.operation?.id && (
                <> <Link to={`/transactions/${remboursement.data.operation.id}`}>Voir le remboursement</Link></>
              )}
            </div>
          )}
          {remboursement.isError && !liste.some(item => item.id === remboursement.variables.id) && (
            <Alerte ton="danger">{messageErreur(remboursement.error)}</Alerte>
          )}
          {engagements.data && !liste.length && (
            <div className="dettes__vide">
              <EtatVide>Aucune {dette ? 'dette' : 'créance'} pour ce filtre.</EtatVide>
              <Bouton variante="secondaire" onClick={() => { ouvrirCreation(true); titreCreation.current?.focus() }}>
                {dette ? 'Créer une dette' : 'Créer une créance'}
              </Bouton>
            </div>
          )}
          {liste.length > 0 && (
            <div className="dettes__liste">
              {liste.map(engagement => (
                <EngagementCarte key={`${sens}-${engagement.id}`} engagement={engagement}
                  comptes={choixComptes} remboursement={remboursement} enCours={enCours} />
              ))}
            </div>
          )}
          {engagements.isFetchNextPageError && <Alerte ton="danger">Impossible de charger les engagements suivants.</Alerte>}
          {pagination && (
            <div className="dettes__pagination">
              <Bouton variante="secondaire" aria-disabled={bloque || undefined}
                onClick={() => { if (!bloque) engagements.fetchNextPage() }}>
                {engagements.hasNextPage ? 'Afficher plus d’engagements' : 'Fin des résultats'}
              </Bouton>
              {engagements.isFetchingNextPage && <p className="legende" role="status">Chargement des engagements suivants…</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

// Les montants de la réponse sont dans la même devise. La différence reste exacte en unités mineures.
function montantRembourse(initial, restant) {
  const fractions = [initial, restant].map(montant => montant.split('.'))
  const decimales = Math.max(...fractions.map(([, fraction]) => fraction?.length ?? 0))
  const [total, solde] = fractions.map(([entier, fraction = '']) => BigInt(entier + fraction.padEnd(decimales, '0')))
  const difference = total - solde
  const signe = difference < 0n ? '-' : ''
  const chiffres = String(difference < 0n ? -difference : difference).padStart(decimales + 1, '0')
  return signe + (decimales ? chiffres.slice(0, -decimales) + '.' + chiffres.slice(-decimales) : chiffres)
}

function EngagementCarte({ engagement, comptes, remboursement, enCours }) {
  const dette = engagement.sens === 'DETTE'
  const { id, tiers, initial, restant, statut, echeance, date_engagement, operation_initiale_id } = engagement
  const titre = `titre-engagement-${id}`

  return (
    <Carte className="dettes__engagement" aria-labelledby={titre}>
      <header>
        <div><h3 id={titre}>{tiers.nom}</h3><p className="legende">{dette ? 'Dette' : 'Créance'}</p></div>
        <Badge ton={TONS[statut]}>{STATUTS[statut]}</Badge>
      </header>
      <dl className="dettes__montants">
        <div className="dettes__restant">
          <dt>{statut === 'ANNULE' ? 'Restant enregistré' : dette ? 'À payer' : 'À recevoir'}</dt>
          <dd><Montant {...restant} taille="grande" /></dd>
        </div>
        <div><dt>Montant initial</dt><dd><Montant {...initial} /></dd></div>
        <div><dt>Remboursé</dt><dd><Montant montant={montantRembourse(initial.montant, restant.montant)} devise={initial.devise} /></dd></div>
      </dl>
      <dl className="dettes__dates">
        <div><dt>Date de l’engagement</dt><dd><time dateTime={date_engagement}>{formaterDate(date_engagement)}</time></dd></div>
        {echeance && <div><dt>Échéance</dt><dd><time dateTime={echeance}>{formaterDate(echeance)}</time></dd></div>}
      </dl>
      {operation_initiale_id && (
        <Link className="dettes__lien" to={`/transactions/${operation_initiale_id}`}>Voir l’opération d’origine</Link>
      )}
      {statut === 'EN_COURS' && (
        <FormulaireRemboursement engagement={engagement} comptes={comptes} mutation={remboursement} enCours={enCours} />
      )}
    </Carte>
  )
}
