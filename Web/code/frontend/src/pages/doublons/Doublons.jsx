import { useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, libelle, messageErreur, NATURES_DEPENSE, TYPES_OPERATION } from '../../utils/libelles.js'
import './Doublons.css'

const NATURES = { ...NATURES_DEPENSE, REGULIER: 'Régulier', EXCEPTIONNEL: 'Exceptionnel' }

function OperationComparee({ operation, titre }) {
  const donnees = {
    Type: libelle(TYPES_OPERATION, operation.type_operation),
    Date: <time dateTime={operation.date_operation}>{formaterDate(operation.date_operation)}</time>,
    Description: operation.description?.trim() || 'Sans description',
    Montant: <Montant {...operation.montant} />,
    Catégorie: operation.categorie?.nom ?? 'Non renseignée',
    Nature: operation.nature ? libelle(NATURES, operation.nature) : 'Non renseignée',
    Note: operation.note?.trim() || 'Sans note',
  }

  return (
    <section className="doublon-operation">
      <h3>{titre}</h3>
      <dl>
        {Object.entries(donnees).map(([champ, valeur]) => <div key={champ}><dt>{champ}</dt><dd>{valeur}</dd></div>)}
      </dl>
      <Link to={`/transactions/${operation.id}`} aria-label={`Voir le détail de l’${titre.toLowerCase()}`}>
        Voir le détail
      </Link>
    </section>
  )
}

export function DialogueFusionDoublon({ paire, decision, fermer, fusionner }) {
  const [champs, choisir] = useState([])
  const a = paire.operation_a
  const b = paire.operation_b
  const typeComparable = a.type_operation === b.type_operation && ['REVENU', 'DEPENSE'].includes(a.type_operation)
  const categorieCompatible = typeComparable && b.categorie?.nom &&
    (b.categorie.active == null || Boolean(b.categorie.active)) &&
    (!b.categorie.sens || b.categorie.sens === a.type_operation)
  const naturesValides = a.type_operation === 'DEPENSE' ? NATURES_DEPENSE : { REGULIER: 'Régulier', EXCEPTIONNEL: 'Exceptionnel' }
  const reportables = [
    ['NOTE', 'Note', b.note?.trim() ? b.note : null],
    ['DESCRIPTION', 'Description', b.description?.trim() ? b.description : null],
    ['CATEGORIE', 'Catégorie', categorieCompatible ? b.categorie.nom : null],
    ['NATURE', 'Nature', typeComparable && b.nature ? naturesValides[b.nature] : null],
  ].filter(([, , valeur]) => Boolean(valeur))
  const apercu = reportables.filter(([code]) => champs.includes(code))

  function basculer(code, coche) {
    choisir(actuels => coche ? [...actuels, code] : actuels.filter(champ => champ !== code))
  }

  return (
    <ConfirmDialog ouvert focusSurTitre titre="Fusionner ce doublon ?" libelleConfirmer="Fusionner"
      libelleAnnuler="Retour à la comparaison" enCours={decision.isPending} onAnnuler={fermer}
      onConfirmer={() => { if (!decision.isPending) fusionner(apercu.map(([code]) => code)) }}>
      <div className="doublon-fusion">
        <p>L’opération comparée n° {b.id} sera annulée et liée à l’opération conservée n° {a.id}. La décision apparaîtra dans l’historique.</p>
        <p>Montant conservé <Montant {...a.montant} /></p>
        {reportables.length > 0 ? (
          <fieldset className="doublon-report" disabled={decision.isPending}>
            <legend>Champs à reporter</legend>
            {reportables.map(([code, titre]) => (
              <label key={code}>
                <input type="checkbox" checked={champs.includes(code)} onChange={e => basculer(code, e.target.checked)} />
                {titre}
              </label>
            ))}
          </fieldset>
        ) : <p className="legende">Aucun champ renseigné et compatible à reporter.</p>}
        {apercu.length > 0 && (
          <section className="doublon-fusion__apercu" aria-label="Valeurs après fusion">
            <h3>Valeurs reportées</h3>
            <dl>
              {apercu.map(([code, titre, valeur]) => <div key={code}><dt>{titre}</dt><dd>{valeur}</dd></div>)}
            </dl>
          </section>
        )}
        {decision.isError && <p className="bandeau-erreur" role="alert">{messageErreur(decision.error)}</p>}
      </div>
    </ConfirmDialog>
  )
}

export default function Doublons({ doublons, decision, ouvrir, accepter, cibleErreur, titreRef, listeRef, succes, children }) {
  const paires = doublons.data ?? []
  return (
    <section className="doublons" aria-labelledby="titre-doublons">
      <header>
        <h1 id="titre-doublons" ref={titreRef} tabIndex={-1}>Doublons potentiels</h1>
        <p className="legende">
          Le serveur signale les opérations de même type, compte, montant et devise dont les dates sont proches.
          Comparez les deux opérations avant de décider.
        </p>
      </header>
      <EtatRequete requete={doublons} chargement="Chargement des doublons potentiels…" />
      {doublons.isError && doublons.data && (
        <p className="legende" role="status">Dernières paires chargées. L’actualisation a échoué.</p>
      )}
      {succes && <p className="doublons__succes" role="status">{succes}</p>}
      {doublons.data && paires.length === 0 && <EtatVide>Aucun doublon potentiel en attente.</EtatVide>}
      <div ref={listeRef} className="doublons__liste">
        {paires.map(paire => {
          const cle = paire.operation_a.id + '-' + paire.operation_b.id
          return (
            <Carte className="doublon-carte" key={cle}>
              <header className="doublon-carte__entete">
                <h2>Doublon potentiel</h2>
                {paire.description_similaire && <Badge ton="attention">Description similaire</Badge>}
              </header>
              <div className="doublon-comparaison">
                <OperationComparee operation={paire.operation_a} titre="Opération conservée" />
                <OperationComparee operation={paire.operation_b} titre="Opération comparée" />
              </div>
              {decision.isError && cibleErreur === cle && (
                <p className="bandeau-erreur" role="alert">{messageErreur(decision.error)}</p>
              )}
              <div className="doublon-actions">
                <Bouton variante="secondaire" disabled={decision.isPending} onClick={() => accepter(paire)}>C’est légitime</Bouton>
                <Bouton data-fusion={cle} disabled={decision.isPending} onClick={() => ouvrir(paire)}>Fusionner</Bouton>
              </div>
            </Carte>
          )
        })}
      </div>
      {children}
    </section>
  )
}
