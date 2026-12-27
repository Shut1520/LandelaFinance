import { useState } from 'react'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterDate, libelle, messageErreur, NATURES_DEPENSE, SENS_A_QUALIFIER } from '../../utils/libelles.js'
import './AQualifier.css'

const NATURES_REVENU = { REGULIER: 'Régulier', EXCEPTIONNEL: 'Exceptionnel' }
const TYPES = {
  REVENU: 'Revenu',
  DEPENSE: 'Dépense',
  TRANSFERT: 'Transfert',
  REMBOURSEMENT_DEPENSE: 'Remboursement de dépense',
  REMBOURSEMENT_ENGAGEMENT: 'Remboursement de dette ou créance',
  ENGAGEMENT_INITIAL: 'Dette ou créance initiale',
}
const ACTIONS = {
  REVENU: { titre: 'Catégorie', champ: 'categorie_id', ressource: 'categories', vide: 'Aucune catégorie de revenu active.' },
  DEPENSE: { titre: 'Catégorie', champ: 'categorie_id', ressource: 'categories', vide: 'Aucune catégorie de dépense active.' },
  TRANSFERT: { titre: 'Compte de contrepartie', champ: 'compte_contrepartie_id', ressource: 'comptes', vide: 'Aucun compte de contrepartie disponible.' },
  REMBOURSEMENT_DEPENSE: { titre: 'Dépense remboursée', champ: 'depense_id', ressource: 'depenses', vide: 'Aucune dépense active à rattacher.' },
  REMBOURSEMENT_ENGAGEMENT: { titre: 'Engagement remboursé', champ: 'engagement_id', ressource: 'engagements', vide: 'Aucun engagement en cours pour ce sens.' },
  ENGAGEMENT_INITIAL: { titre: 'Tiers', champ: 'tiers_id', ressource: 'tiers', vide: 'Aucun tiers actif. Créez-en un dans Dettes et créances.' },
}

function libelleChoix(type, element) {
  if (type === 'REMBOURSEMENT_DEPENSE') {
    return [formaterDate(element.date_operation), element.description || 'Sans description', element.montant.montant + ' ' + element.montant.devise].join(' · ')
  }
  if (type === 'REMBOURSEMENT_ENGAGEMENT') {
    return [element.sens === 'DETTE' ? 'Dette' : 'Créance', element.tiers?.nom, element.restant.montant + ' ' + element.restant.devise].filter(Boolean).join(' · ')
  }
  return element.nom
}

export default function DialogueQualification({ operation, type, changerType, nomCompte, ressources, mutation, fermer }) {
  const [entiteId, choisirEntite] = useState('')
  const [devise, choisirDevise] = useState('')
  const [taux, saisirTaux] = useState('')
  const [echeance, saisirEcheance] = useState('')
  const natures = type === 'DEPENSE' ? NATURES_DEPENSE : NATURES_REVENU
  const [nature, choisirNature] = useState(Object.keys(natures)[0])
  const source = ACTIONS[type]
  const requete = ressources[source.ressource]
  const elements = Array.isArray(requete?.data) ? requete.data : requete?.data?.elements ?? []
  const options = elements.filter(element =>
    element.actif !== false && (type !== 'TRANSFERT' || element.id !== operation.compte_id))
  const cible = options.find(element => String(element.id) === entiteId)
  const devises = cible?.devises ?? []
  const deviseCible = type === 'TRANSFERT' ? devise : cible?.montant?.devise ?? cible?.restant?.devise
  const tauxApplicable = Boolean(deviseCible && deviseCible !== operation.montant.devise)
  const categorie = type === 'REVENU' || type === 'DEPENSE'
  const types = Object.entries(TYPES).filter(([code]) => operation.sens === 'ENTREE'
    ? code !== 'DEPENSE' : code !== 'REVENU' && code !== 'REMBOURSEMENT_DEPENSE')
  const valide = Boolean(cible && !requete?.isError &&
    (type !== 'TRANSFERT' || devises.some(item => item.devise === devise)))
  const erreurs = mutation.isError ? mutation.error?.champs ?? {} : {}

  function choisirType(suivant) {
    choisirEntite('')
    choisirDevise('')
    saisirTaux('')
    saisirEcheance('')
    choisirNature(suivant === 'DEPENSE' ? 'NECESSAIRE' : 'REGULIER')
    changerType(suivant)
  }

  function confirmer() {
    if (!valide || mutation.isPending) return
    mutation.mutate({
      type_operation: type,
      [source.champ]: Number(entiteId),
      ...(categorie ? { nature } : {}),
      ...(type === 'TRANSFERT' ? { devise_contrepartie: devise } : {}),
      ...(tauxApplicable && taux.trim() ? { taux: taux.trim() } : {}),
      ...(type === 'ENGAGEMENT_INITIAL' && echeance ? { echeance } : {}),
    })
  }

  return (
    <ConfirmDialog ouvert titre="Qualifier cette opération" libelleAnnuler="Fermer" focusSurTitre
      libelleConfirmer="Qualifier" enCours={mutation.isPending} confirmationPossible={valide}
      onAnnuler={fermer} onConfirmer={confirmer}>
      <div className="qualification">
        <div className="qualification__origine">
          <strong>{operation.description || 'Sans description'}</strong>
          <Montant {...operation.montant} />
          <p className="legende">
            <time dateTime={operation.date_operation}>{formaterDate(operation.date_operation)}</time>
            {' · '}{nomCompte(operation.compte_id)}{' · '}{libelle(SENS_A_QUALIFIER, operation.sens)}
          </p>
        </div>
        <p className="legende">Le mouvement d’origine est déjà comptabilisé sur ce compte.</p>
        <fieldset className="qualification__champs" disabled={mutation.isPending}>
          <legend>Qualification</legend>
          <Champ libelle="Nature de l’opération" obligatoire erreur={erreurs.type_operation}>
            <select value={type} onChange={e => choisirType(e.target.value)}>
              {types.map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
            </select>
          </Champ>
          {requete && <EtatRequete requete={requete} chargement="Chargement des choix…" />}
          {requete?.data && !options.length && <p className="legende" role="status">{source.vide}</p>}
          <Champ libelle={source.titre} obligatoire erreur={erreurs[source.champ]}
            aide={type === 'TRANSFERT' ? 'Le serveur crée le mouvement sur le compte de contrepartie.' : undefined}>
            <select value={entiteId} disabled={options.length === 0} onChange={e => {
              choisirEntite(e.target.value)
              choisirDevise('')
              saisirTaux('')
            }}>
              <option value="">Choisir…</option>
              {options.map(element => <option key={element.id} value={element.id}>{libelleChoix(type, element)}</option>)}
            </select>
          </Champ>
          {categorie && (
            <Champ libelle="Nature" obligatoire erreur={erreurs.nature}>
              <select value={nature} onChange={e => choisirNature(e.target.value)}>
                {Object.entries(natures).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
              </select>
            </Champ>
          )}
          {type === 'TRANSFERT' && cible && (
            <Champ libelle="Devise de contrepartie" obligatoire erreur={erreurs.devise_contrepartie}>
              <select value={devise} onChange={e => { choisirDevise(e.target.value); saisirTaux('') }}>
                <option value="">Choisir une devise…</option>
                {devises.map(({ devise: code }) => <option key={code} value={code}>{code}</option>)}
              </select>
            </Champ>
          )}
          {tauxApplicable && (
            <Champ libelle="Taux de change" aide="Laisser vide pour le taux courant." erreur={erreurs.taux}>
              <input inputMode="decimal" value={taux} onChange={e => saisirTaux(e.target.value)} />
            </Champ>
          )}
          {type === 'ENGAGEMENT_INITIAL' && (
            <Champ libelle="Échéance" erreur={erreurs.echeance}>
              <input type="date" value={echeance} onChange={e => saisirEcheance(e.target.value)} />
            </Champ>
          )}
        </fieldset>
        {mutation.isError && (
          <p className="bandeau-erreur" role="alert">
            {messageErreur(mutation.error)}
            {mutation.error.details?.restant_remboursable && (
              <> Restant remboursable <Montant {...mutation.error.details.restant_remboursable} /></>
            )}
          </p>
        )}
      </div>
    </ConfirmDialog>
  )
}
