import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { formaterDate, messageErreur } from '../../utils/libelles.js'

const STATUTS = {
  EN_ATTENTE: ['attention', 'En attente'],
  ENVOYEE: ['succes', 'Envoyée'],
  NON_ENVOYEE: ['danger', 'Non envoyée'],
}
const CANAUX = { EMAIL: 'E-mail', MESSAGERIE: 'Messagerie' }

function config(donnees) {
  return { actif: donnees?.actif ?? false, canal: donnees?.canal ?? '', destination: donnees?.destination ?? '' }
}

export default function FormulaireNotifications({ requete, surEnregistrer }) {
  const donnees = requete.data
  const [saisie, setSaisie] = useState(null)
  const [verifier, setVerifier] = useState(false)
  const actuelle = config(donnees)
  const { actif, canal, destination } = saisie ?? actuelle
  const enregistrement = useMutation({ mutationFn: surEnregistrer, onSuccess: () => setSaisie(null) })
  const inchange = actif === actuelle.actif && canal === actuelle.canal && destination.trim() === actuelle.destination
  const canalManquant = actif && !canal
  const destinationManquante = actif && !destination.trim()
  const erreurs = enregistrement.error?.champs ?? {}
  const erreurCanal = (verifier && canalManquant ? 'Choisissez un canal.' : undefined) ?? erreurs.canal
  const erreurDestination = (verifier && destinationManquante ? 'La destination est requise lorsque les notifications externes sont actives.' : undefined) ?? erreurs.destination

  function modifier(correctif) {
    enregistrement.reset()
    setSaisie({ actif, canal, destination, ...correctif })
  }

  function soumettre(e) {
    e.preventDefault()
    if (inchange || enregistrement.isPending) return
    setVerifier(true)
    if (canalManquant || destinationManquante) return
    enregistrement.mutate({ actif, canal: canal || null, destination: destination.trim() || null })
  }

  return (
    <>
      <EtatRequete requete={requete} chargement="Chargement des notifications externes…" />
      {requete.isRefetchError && <Alerte ton="attention">Actualisation impossible. La dernière configuration reste affichée.</Alerte>}
      {donnees && (
        <>
          <Alerte ton={donnees.envoi_actif ? 'info' : 'attention'} role="note">
            {donnees.envoi_actif ? 'Le connecteur d’envoi est disponible.' : 'Aucun connecteur d’envoi actif. Les tentatives sont journalisées.'}
          </Alerte>
          <form className="parametres__formulaire" noValidate onSubmit={soumettre} aria-busy={enregistrement.isPending}>
            <div className="parametres__activation">
              <label><input type="checkbox" checked={actif} disabled={enregistrement.isPending}
                onChange={e => modifier({ actif: e.target.checked })} /> Activer les notifications externes</label>
              <Badge ton={actuelle.actif ? 'info' : 'neutre'}>{actuelle.actif ? 'Activées' : 'Désactivées'}</Badge>
            </div>
            <Champ libelle="Canal" obligatoire={actif} erreur={erreurCanal}>
              <select value={canal} onChange={e => modifier({ canal: e.target.value })} disabled={!actif || enregistrement.isPending}>
                <option value="">Choisir…</option>
                {Object.entries(CANAUX).map(([code, nom]) => <option key={code} value={code}>{nom}</option>)}
              </select>
            </Champ>
            <Champ libelle="Destination" obligatoire={actif} aide="Adresse ou identifiant destinataire." erreur={erreurDestination}>
              <input value={destination} maxLength={512} onChange={e => modifier({ destination: e.target.value })}
                disabled={!actif || enregistrement.isPending} />
            </Champ>
            {enregistrement.error && Object.keys(erreurs).length === 0 && <Alerte ton="danger">{messageErreur(enregistrement.error)}</Alerte>}
            <Bouton type="submit" disabled={inchange} enCours={enregistrement.isPending}>
              {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Bouton>
            {enregistrement.isSuccess && <Alerte ton="succes">Configuration enregistrée.</Alerte>}
          </form>
          <h3>Dernières tentatives</h3>
          {donnees.dernieres_notifications.length === 0 ? <EtatVide>Aucune tentative pour le moment.</EtatVide> : (
            <ul className="parametres__tentatives">
              {donnees.dernieres_notifications.map(tentative => {
                const [ton, statut] = STATUTS[tentative.statut] ?? ['neutre', tentative.statut]
                return (
                  <li key={tentative.id}>
                    <div>
                      <span>{CANAUX[tentative.canal] ?? tentative.canal}</span>{' · '}
                      <time dateTime={tentative.cree_le}>{formaterDate(tentative.cree_le)} {tentative.cree_le.slice(11, 16)}</time>
                    </div>
                    <Badge ton={ton}>{statut}</Badge>
                    {tentative.raison && <p className="legende">{tentative.raison}</p>}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </>
  )
}
