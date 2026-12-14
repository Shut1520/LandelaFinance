import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import {
  CLE_NOTIFICATIONS, configurerNotifications, lireNotifications,
} from '../../services/notifications.js'
import { formaterDate, messageErreur } from '../../utils/libelles.js'

const LIBELLES_STATUT = {
  EN_ATTENTE: 'En attente',
  ENVOYEE: 'Envoyée',
  NON_ENVOYEE: 'Non envoyée',
}

const LIBELLES_CANAL = { EMAIL: 'E-mail', MESSAGERIE: 'Messagerie' }

function formaterDateHeure(texte) {
  if (!texte) return '—'
  const heure = texte.slice(11, 16)
  return heure ? `${formaterDate(texte)} ${heure}` : formaterDate(texte)
}

/**
 * Notifications externes (ALE-04, ALE-05 ; EF-AL-005) : facultatives, désactivées par défaut.
 * Sans connecteur d'envoi configuré dans cette installation, chaque nouvelle alerte est
 * journalisée ci-dessous (statut « Non envoyée ») sans être réellement envoyée.
 */
export default function FormulaireNotifications() {
  const clientRequetes = useQueryClient()
  const requete = useQuery({ queryKey: CLE_NOTIFICATIONS, queryFn: lireNotifications })
  // Saisie locale en cours seulement : tant qu'elle est null, le formulaire suit la configuration relue.
  const [saisie, setSaisie] = useState(null)
  const [message, setMessage] = useState('')

  const donneesConfig = requete.data
  const actif = saisie?.actif ?? donneesConfig?.actif ?? false
  const canal = saisie?.canal ?? donneesConfig?.canal ?? ''
  const destination = saisie?.destination ?? donneesConfig?.destination ?? ''
  const modifierSaisie = (correctif) => setSaisie({ actif, canal, destination, ...correctif })

  const enregistrement = useMutation({
    mutationFn: () => configurerNotifications({
      actif,
      canal: canal || null,
      destination: destination.trim() || null,
    }),
    onSuccess: () => {
      setSaisie(null)
      setMessage('Configuration enregistrée.')
      clientRequetes.invalidateQueries({ queryKey: CLE_NOTIFICATIONS })
    },
  })

  if (requete.isPending) return <p className="legende" role="status">Chargement…</p>
  if (requete.isError) {
    return (
      <div role="alert">
        <p className="bandeau-erreur">{messageErreur(requete.error)}</p>
        <Bouton variante="secondaire" onClick={() => requete.refetch()}>Réessayer</Bouton>
      </div>
    )
  }

  const donnees = requete.data
  const soumettre = (e) => {
    e.preventDefault()
    setMessage('')
    enregistrement.mutate()
  }

  return (
    <>
      <p className="legende">
        Désactivées par défaut. Sans connecteur d’envoi configuré dans cette installation,
        les tentatives sont journalisées ci-dessous sans être envoyées.
      </p>
      <form noValidate onSubmit={soumettre} aria-busy={enregistrement.isPending}>
        <Champ libelle="Notifications externes">
          <label>
            <input
              type="checkbox"
              checked={actif}
              onChange={(e) => modifierSaisie({ actif: e.target.checked })}
            />{' '}
            Les activer
          </label>
        </Champ>
        <Champ libelle="Canal" aide="Requis lorsque les notifications sont activées.">
          <select value={canal} onChange={(e) => modifierSaisie({ canal: e.target.value })} disabled={!actif}>
            <option value="">Choisir…</option>
            <option value="EMAIL">E-mail</option>
            <option value="MESSAGERIE">Messagerie</option>
          </select>
        </Champ>
        <Champ libelle="Destination" aide="Adresse ou identifiant destinataire.">
          <input
            type="text"
            value={destination}
            onChange={(e) => modifierSaisie({ destination: e.target.value })}
            disabled={!actif}
          />
        </Champ>
        {enregistrement.isError && (
          <p className="bandeau-erreur" role="alert">{messageErreur(enregistrement.error)}</p>
        )}
        <Bouton type="submit" disabled={enregistrement.isPending}>
          {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Bouton>
        {message && <p className="message-succes" role="status">{message}</p>}
      </form>
      {donnees.dernieres_notifications.length > 0 && (
        <div>
          <h3>Dernières tentatives</h3>
          <ul>
            {donnees.dernieres_notifications.map((n) => (
              <li key={n.id}>
                {formaterDateHeure(n.cree_le)} — {LIBELLES_CANAL[n.canal] ?? n.canal} {n.destination} :{' '}
                {LIBELLES_STATUT[n.statut] ?? n.statut}
                {n.raison ? ` (${n.raison})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
