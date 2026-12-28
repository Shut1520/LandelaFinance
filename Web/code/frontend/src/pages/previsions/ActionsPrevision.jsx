import { useRef, useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { NATURES_DEPENSE, PORTES_PREVISION, formaterDate, messageErreur } from '../../utils/libelles.js'

function estAction(action, prevision, type) {
  return action.variables?.id === prevision.id && action.variables.type === type
}

export function PaiementPrevision({ prevision, comptes, action }) {
  const tentative = useRef(null)
  const [compteId, setCompteId] = useState('')
  const [montantReel, setMontantReel] = useState(prevision.montant_restant.montant)
  const [devise, setDevise] = useState(prevision.devise)
  const [nature, setNature] = useState('NECESSAIRE')
  const [dateOperation, setDateOperation] = useState('')
  const [taux, setTaux] = useState('')
  const [frais, setFrais] = useState([])
  const courant = estAction(action, prevision, 'paiement')
  const fraisIncomplets = frais.some(ligne => Boolean(ligne.libelle.trim()) !== Boolean(ligne.montant_reel.trim()))
  const possible = compteId && montantReel.trim() && !fraisIncomplets && !action.isPending

  function modifierFrais(index, champ, valeur) {
    setFrais(avant => avant.map((ligne, i) => i === index ? { ...ligne, [champ]: valeur } : ligne))
  }

  function soumettre(e) {
    e.preventDefault()
    if (!possible) return
    const corps = {
      compte_id: Number(compteId),
      montant_reel: montantReel.trim(),
      devise,
      nature,
      ...(dateOperation ? { date_operation: `${dateOperation}:00Z` } : {}),
      ...(taux.trim() ? { taux: taux.trim() } : {}),
      frais: frais
        .filter(ligne => ligne.libelle.trim() && ligne.montant_reel.trim())
        .map(ligne => ({ libelle: ligne.libelle.trim(), montant_reel: ligne.montant_reel.trim() })),
    }
    const signature = JSON.stringify(corps)
    if (tentative.current?.signature !== signature) {
      tentative.current = { signature, cle: nouvelleCleIdempotence() }
    }
    action.mutate({ id: prevision.id, libelle: prevision.libelle, type: 'paiement', corps, cle: tentative.current.cle }, {
      onSuccess: () => {
        tentative.current = null
        setFrais([])
        setDateOperation('')
        setTaux('')
      },
    })
  }

  return (
    <details className="previsions__details previsions__sous-action">
      <summary>Réaliser (payer)</summary>
      <form className="previsions__action-form" onSubmit={soumettre}>
        <p className="legende">Reste prévu · <Montant {...prevision.montant_restant} /></p>
        <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
        {comptes.data?.length === 0 && <EtatVide>Aucun compte actif pour enregistrer un paiement.</EtatVide>}
        <fieldset className="previsions__action-champs" disabled={action.isPending}>
          <Champ libelle="Compte" obligatoire>
            <select required value={compteId} onChange={e => setCompteId(e.target.value)}>
              <option value="" disabled>Choisir un compte</option>
              {comptes.data?.map(compte => <option key={compte.id} value={compte.id}>{compte.nom}</option>)}
            </select>
          </Champ>
          <Champ libelle="Devise du paiement" obligatoire>
            <select value={devise} onChange={e => {
              setDevise(e.target.value)
              setMontantReel('')
              setTaux('')
              setFrais(avant => avant.map(ligne => ({ ...ligne, montant_reel: '' })))
            }}>
              <option value="USD">USD</option>
              <option value="CDF">CDF</option>
            </select>
          </Champ>
          <Champ libelle="Montant réellement payé" obligatoire aide={`Saisir le montant en ${devise}.`}>
            <input required inputMode="decimal" value={montantReel} onChange={e => setMontantReel(e.target.value)} />
          </Champ>
          <Champ libelle="Nature" obligatoire>
            <select value={nature} onChange={e => setNature(e.target.value)}>
              {Object.entries(NATURES_DEPENSE).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
            </select>
          </Champ>
          <Champ libelle="Date et heure du paiement (UTC)">
            <input type="datetime-local" value={dateOperation} onChange={e => setDateOperation(e.target.value)} />
          </Champ>
          <Champ libelle="Taux ponctuel" aide="Nombre de CDF pour 1 USD. Laisser vide pour utiliser le taux courant.">
            <input inputMode="decimal" maxLength={24} value={taux} onChange={e => setTaux(e.target.value)} />
          </Champ>
          <fieldset className="previsions__frais-reels">
            <legend>Frais réels en {devise}</legend>
            {frais.map((ligne, index) => (
              <div key={index} className="previsions__frais-saisie">
                <Champ libelle={`Libellé du frais ${index + 1}`}>
                  <input maxLength={100} value={ligne.libelle} onChange={e => modifierFrais(index, 'libelle', e.target.value)} />
                </Champ>
                <Champ
                  libelle={`Montant du frais ${index + 1}`}
                  erreur={ligne.libelle.trim() && !ligne.montant_reel.trim() ? 'Saisis le montant ou efface le libellé.' : undefined}
                >
                  <input inputMode="decimal" value={ligne.montant_reel} onChange={e => modifierFrais(index, 'montant_reel', e.target.value)} />
                </Champ>
                {!ligne.libelle.trim() && ligne.montant_reel.trim() && <p className="legende">Renseigne le libellé ou efface le montant.</p>}
              </div>
            ))}
            <Bouton variante="secondaire" onClick={() => setFrais(avant => [...avant, { libelle: '', montant_reel: '' }])}>
              Ajouter un frais réel
            </Bouton>
          </fieldset>
        </fieldset>
        {courant && action.isError && <Alerte ton="danger">{messageErreur(action.error)}</Alerte>}
        <Bouton type="submit" disabled={!possible} enCours={courant && action.isPending}>Confirmer le paiement</Bouton>
      </form>
    </details>
  )
}

export function ReportPrevision({ prevision, echeance, action }) {
  const [dateReport, setDateReport] = useState('')
  const courant = estAction(action, prevision, 'report')
  const invalide = Boolean(dateReport && dateReport <= echeance)
  const possible = dateReport && !invalide && !action.isPending

  return (
    <details className="previsions__details previsions__sous-action">
      <summary>Reporter</summary>
      <form className="previsions__action-form" onSubmit={e => {
        e.preventDefault()
        if (!possible) return
        action.mutate({ id: prevision.id, libelle: prevision.libelle, type: 'report', corps: { date_report: dateReport } }, {
          onSuccess: () => setDateReport(''),
        })
      }}>
        <Champ
          libelle="Nouvelle échéance"
          aide={`Date postérieure au ${formaterDate(echeance)}.`}
          erreur={invalide ? 'La date doit être postérieure à l’échéance actuelle.' : undefined}
          obligatoire
        >
          <input required type="date" min={echeance} disabled={action.isPending} value={dateReport} onChange={e => setDateReport(e.target.value)} />
        </Champ>
        {courant && action.isError && <Alerte ton="danger">{messageErreur(action.error)}</Alerte>}
        <Bouton type="submit" disabled={!possible} enCours={courant && action.isPending}>Confirmer le report</Bouton>
      </form>
    </details>
  )
}

export function AnnulationPrevision({ prevision, action, fermer }) {
  const [motif, setMotif] = useState('')
  const [portee, setPortee] = useState('CETTE_OCCURRENCE')
  const courant = estAction(action, prevision, 'annulation')
  return (
    <ConfirmDialog
      ouvert
      titre={`Annuler « ${prevision.libelle} » ?`}
      libelleAnnuler="Garder la prévision"
      libelleConfirmer={portee === 'LES_SUIVANTES' ? 'Annuler et arrêter la récurrence' : 'Confirmer l’annulation'}
      enCours={courant && action.isPending}
      focusSurTitre
      onAnnuler={fermer}
      onConfirmer={() => action.mutate({
        id: prevision.id, type: 'annulation', libelle: prevision.libelle,
        corps: { ...(motif.trim() ? { motif: motif.trim() } : {}), portee },
      }, { onSuccess: fermer })}
    >
      <p>
        {portee === 'LES_SUIVANTES'
          ? 'Cette occurrence et les suivantes non réalisées seront annulées. La récurrence sera arrêtée.'
          : 'Cette prévision sera annulée et restera visible dans le registre avec le filtre correspondant.'}
      </p>
      <Champ libelle="Motif">
        <textarea rows={2} maxLength={500} disabled={action.isPending} value={motif} onChange={e => setMotif(e.target.value)} />
      </Champ>
      {prevision.recurrence && (
        <Champ libelle="Portée">
          <select disabled={action.isPending} value={portee} onChange={e => setPortee(e.target.value)}>
            {Object.entries(PORTES_PREVISION).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
          </select>
        </Champ>
      )}
      {courant && action.isError && <Alerte ton="danger">{messageErreur(action.error)}</Alerte>}
    </ConfirmDialog>
  )
}
