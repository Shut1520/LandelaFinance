import { Link } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import { formaterDate, libelle, TYPES_OPERATION, TYPES_SOURCE_FINANCEMENT } from '../../utils/libelles.js'
import './DetailOperation.css'

function DateOperation({ valeur }) {
  return <time dateTime={valeur}>{formaterDate(valeur)}</time>
}

function Resume({ operation }) {
  const annulee = operation.statut === 'ANNULEE'
  return (
    <Carte balise="section" className="detail__carte" aria-labelledby="titre-recapitulatif">
      <div className="detail__sommaire">
        <h2 id="titre-recapitulatif">{operation.description || 'Sans description'}</h2>
        <div className="detail__montant">
          <Montant {...operation.montant} taille="grande" />
          <Badge ton={annulee ? 'danger' : 'info'}>{annulee ? 'Annulée' : 'Active'}</Badge>
        </div>
      </div>
      <dl className="detail__donnees">
        <div><dt>Type</dt><dd>{libelle(TYPES_OPERATION, operation.type_operation)}</dd></div>
        <div><dt>Date de l’opération</dt><dd><DateOperation valeur={operation.date_operation} /></dd></div>
        {operation.compte_id != null && <div><dt>Compte</dt><dd>Compte n° {operation.compte_id}</dd></div>}
        {operation.categorie?.nom && <div><dt>Catégorie</dt><dd>{operation.categorie.nom}</dd></div>}
        {operation.cree_le && <div><dt>Créée le</dt><dd><DateOperation valeur={operation.cree_le} /></dd></div>}
        {operation.annule_le && <div><dt>Annulée le</dt><dd><DateOperation valeur={operation.annule_le} /></dd></div>}
        {operation.motif_annulation && (
          <div className="detail__motif"><dt>Motif d’annulation</dt><dd>{operation.motif_annulation}</dd></div>
        )}
      </dl>
      {['A_QUALIFIER', 'INCONNU'].includes(operation.type_operation) && (
        <p className="legende">En attente de qualification. Le solde du compte tient compte de cette opération. Les revenus, dépenses, budgets et analyses l’intègrent après qualification.</p>
      )}
    </Carte>
  )
}

function SuiviDepense({ data, sources, reaffecter, formulairePaiement, formulaireRemboursement }) {
  const { operation, paiements = [], remboursements = [], allocations = [] } = data
  const { montant, devise } = operation.montant
  const decimales = montant.split('.')[1]?.length ?? 0
  const regle = paiements.reduce((total, p) => total + Number(p.montant.montant), 0)
  const rembourse = remboursements.reduce((total, r) => total + Number(r.montant_applique?.montant ?? 0), 0)
  const restant = data.restant_a_payer ?? { montant: (Number(montant) - regle).toFixed(decimales), devise }
  const net = data.depense_nette ?? { montant: (Number(montant) - rembourse).toFixed(decimales), devise }

  return (
    <>
      <Carte balise="section" className="detail__carte" aria-labelledby="titre-paiements">
        <h2 id="titre-paiements">Paiements</h2>
        <dl className="detail__donnees">
          <div><dt>Déjà réglé</dt><dd><Montant montant={regle.toFixed(decimales)} devise={devise} /></dd></div>
          <div><dt>Restant à payer</dt><dd><Montant {...restant} /></dd></div>
        </dl>
        {paiements.length > 0 ? (
          <ul className="detail__registre" role="list">
            {paiements.map(paiement => (
              <li key={paiement.id}>
                <DateOperation valeur={paiement.date_paiement} />
                <span>Imputé à la dépense <Montant {...paiement.montant} /></span>
                {paiement.montant_paye && paiement.montant_paye.devise !== paiement.montant.devise && (
                  <span>Payé <Montant {...paiement.montant_paye} />
                    {paiement.conversion?.taux && <small className="legende"> · Taux {paiement.conversion.taux}</small>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="legende">Aucun paiement enregistré.</p>}
        {operation.statut === 'ACTIVE' && formulairePaiement}
      </Carte>

      <Carte balise="section" className="detail__carte" aria-labelledby="titre-remboursements">
        <h2 id="titre-remboursements">Remboursements</h2>
        <dl className="detail__donnees">
          <div><dt>Montant brut</dt><dd><Montant {...operation.montant} /></dd></div>
          <div><dt>Remboursé</dt><dd><Montant montant={rembourse.toFixed(decimales)} devise={devise} /></dd></div>
          <div><dt>Dépense nette</dt><dd><Montant {...net} /></dd></div>
        </dl>
        {remboursements.length > 0 ? (
          <ul className="detail__registre" role="list">
            {remboursements.map(ligne => (
              <li key={ligne.operation_id}>
                <DateOperation valeur={ligne.date_operation} />
                <span>Reçu <Montant {...ligne.montant} /></span>
                <span>Appliqué à la dépense <MontantOuNull montant={ligne.montant_applique} indisponible="Indisponible" /></span>
              </li>
            ))}
          </ul>
        ) : <p className="legende">Aucun remboursement reçu.</p>}
        {operation.statut === 'ACTIVE' && formulaireRemboursement}
      </Carte>

      {allocations.length > 0 && (
        <Carte balise="section" className="detail__carte" aria-labelledby="titre-sources">
          <h2 id="titre-sources">Financement</h2>
          <EtatRequete requete={sources} chargement="Chargement des sources…" />
          <ul className="detail__registre" role="list">
            {allocations.map((allocation, index) => {
              const source = sources.data?.find(item => item.id === allocation.source_id)
              const nom = source?.description || TYPES_SOURCE_FINANCEMENT[source?.nature_source] || 'Source n° ' + allocation.source_id
              return (
                <li key={allocation.paiement_id + '-' + index}>
                  <span>{nom}</span>
                  <span>Alloué à la dépense <Montant {...allocation.montant_depense} /></span>
                </li>
              )
            })}
          </ul>
          {operation.statut === 'ACTIVE' && (
            <Bouton variante="secondaire" onClick={reaffecter}>Réaffecter les sources</Bouton>
          )}
        </Carte>
      )}
    </>
  )
}

export default function DetailOperation({ titreRef, detail, recherche = '', sources = {}, modifier, annuler,
  annulable, reaffecter, formulairePaiement, formulaireRemboursement, children }) {
  const operation = detail.data?.operation
  const active = operation?.statut === 'ACTIVE'
  const introuvable = !operation && detail.isError && detail.error?.code === 'NON_TROUVE'

  return (
    <section className="detail" aria-labelledby="titre-detail">
      <div className="detail__entete">
        <Link className="detail__retour" to={{ pathname: '/transactions', search: recherche }}>Retour aux transactions</Link>
        <h1 id="titre-detail" ref={titreRef} tabIndex={-1}>Détail de l’opération</h1>
      </div>
      {introuvable
        ? <EtatVide>Opération introuvable.</EtatVide>
        : <EtatRequete requete={detail} chargement="Chargement de l’opération…" />}
      {detail.isError && operation && <p className="legende" role="status">Dernières données chargées. L’actualisation a échoué.</p>}
      {operation && (
        <>
          <div className={active ? 'detail__grille detail__grille--actions' : 'detail__grille'}>
            <Resume operation={operation} />
            {active && (
              <Carte balise="section" className="detail__carte" aria-labelledby="titre-actions-operation">
                <h2 id="titre-actions-operation">Actions sur l’opération</h2>
                <div className="detail__actions">
                  <Bouton onClick={modifier}>Modifier</Bouton>
                  {annulable !== false && <Bouton variante="danger" onClick={annuler}>Annuler l’opération</Bouton>}
                  {annulable === false && <p className="legende">L’annulation n’est pas disponible pour cette opération.</p>}
                </div>
              </Carte>
            )}
          </div>
          {operation.type_operation === 'DEPENSE' && (
            <SuiviDepense data={detail.data} sources={sources} reaffecter={reaffecter}
              formulairePaiement={formulairePaiement} formulaireRemboursement={formulaireRemboursement} />
          )}
        </>
      )}
      {children}
    </section>
  )
}
