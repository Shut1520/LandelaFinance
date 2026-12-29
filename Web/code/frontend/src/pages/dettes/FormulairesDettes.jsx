import { useRef, useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { messageErreur } from '../../utils/libelles.js'

function clePour(reference, corps) {
  const contenu = JSON.stringify(corps)
  if (reference.current?.contenu !== contenu) reference.current = { contenu, cle: nouvelleCleIdempotence() }
  return reference.current.cle
}

function ErreurFormulaire({ erreur, champs }) {
  if (!erreur || champs.some(champ => erreur.champs?.[champ])) return null
  return <Alerte ton="danger">{messageErreur(erreur)}</Alerte>
}

export function FormulaireEngagement({ sens, tiers, comptes, creation, creationTier, enCours }) {
  const [tiersId, choisirTier] = useState('')
  const [compteId, choisirCompte] = useState('')
  const [deviseChoisie, choisirDevise] = useState('')
  const [montant, saisirMontant] = useState('')
  const [date, saisirDate] = useState('')
  const [echeance, saisirEcheance] = useState('')
  const cle = useRef(null)
  const dette = sens === 'DETTE'
  const compte = comptes.find(item => String(item.id) === compteId)
  const devises = compte?.devises.map(item => item.devise) ?? []
  const devise = devises.includes(deviseChoisie) ? deviseChoisie : devises[0]
  const tier = tiers.find(item => String(item.id) === tiersId)
  const valide = Boolean(tier && compte && devise && montant.trim())
  const erreurs = creation.error?.champs ?? {}

  function modifier(changer, valeur) {
    creation.reset()
    changer(valeur)
  }

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !valide) return
    const corps = {
      tiers_id: tier.id, compte_id: compte.id, montant: montant.trim(), devise,
      ...(date ? { date_engagement: date } : {}),
      ...(echeance ? { echeance } : {}),
    }
    creation.mutate({ sens, corps, cle: clePour(cle, corps) }, {
      onSuccess: () => {
        cle.current = null
        saisirMontant('')
        saisirDate('')
        saisirEcheance('')
      },
    })
  }

  return (
    <>
      {comptes.length > 0 && (
        <form onSubmit={soumettre} className="dettes__formulaire">
          <ErreurFormulaire erreur={creation.error} champs={['tiers_id', 'compte_id', 'devise', 'montant', 'date_engagement', 'echeance']} />
          <fieldset className="dettes__champs" disabled={creation.isPending}>
            <Champ libelle="Tier / personne" obligatoire erreur={erreurs.tiers_id}>
              <select required value={tier ? tiersId : ''} onChange={e => modifier(choisirTier, e.target.value)}>
                <option value="">Choisir un tiers</option>
                {tiers.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
              </select>
            </Champ>
            <Champ libelle={dette ? 'Compte qui reçoit le prêt' : 'Compte qui verse le prêt'} obligatoire erreur={erreurs.compte_id}>
              <select required value={compte ? compteId : ''} onChange={e => {
                modifier(choisirCompte, e.target.value)
                choisirDevise('')
              }}>
                <option value="">Choisir un compte</option>
                {comptes.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
              </select>
            </Champ>
            <Champ libelle="Devise de l’engagement" obligatoire erreur={erreurs.devise}>
              <select required value={devise ?? ''} disabled={!devises.length} onChange={e => modifier(choisirDevise, e.target.value)}>
                {!devises.length && <option value="">Choisir d’abord un compte</option>}
                {devises.map(code => <option key={code} value={code}>{code}</option>)}
              </select>
            </Champ>
            <Champ libelle="Montant initial" obligatoire erreur={erreurs.montant}>
              <input required inputMode="decimal" value={montant} onChange={e => modifier(saisirMontant, e.target.value)} />
            </Champ>
            <div className="dettes__saisie-dates">
              <Champ libelle="Date de l’engagement" erreur={erreurs.date_engagement}>
                <input type="date" value={date} onChange={e => modifier(saisirDate, e.target.value)} />
              </Champ>
              <Champ libelle="Échéance" erreur={erreurs.echeance}>
                <input type="date" value={echeance} onChange={e => modifier(saisirEcheance, e.target.value)} />
              </Champ>
            </div>
          </fieldset>
          <Bouton type="submit" disabled={!valide && !creation.isSuccess}
            aria-disabled={enCours || !valide || undefined} aria-busy={creation.isPending || undefined}>
            {creation.isPending ? 'Enregistrement…' : dette ? 'Enregistrer la dette' : 'Enregistrer la créance'}
          </Bouton>
          {creation.isSuccess && <p className="dettes__succes" role="status">{dette ? 'Dette enregistrée.' : 'Créance enregistrée.'}</p>}
        </form>
      )}
      <CreationTier creation={creationTier} enCours={enCours} selectionner={id => modifier(choisirTier, String(id))} />
    </>
  )
}

function CreationTier({ creation, enCours, selectionner }) {
  const [nom, saisirNom] = useState('')

  return (
    <details className="dettes__nouveau-tier">
      <summary>Ajouter un tiers</summary>
      <form onSubmit={e => {
        e.preventDefault()
        if (enCours || !nom.trim()) return
        creation.mutate({ nom: nom.trim(), type_tiers: 'PERSONNE' }, {
          onSuccess: resultat => { selectionner(resultat.id); saisirNom('') },
        })
      }}>
        <ErreurFormulaire erreur={creation.error} champs={['nom']} />
        <Champ libelle="Nom du tiers" obligatoire erreur={creation.error?.champs?.nom}>
          <input required maxLength={100} value={nom} disabled={creation.isPending}
            onChange={e => { creation.reset(); saisirNom(e.target.value) }} />
        </Champ>
        <Bouton type="submit" variante="secondaire" disabled={!nom.trim() && !creation.isSuccess}
          aria-disabled={enCours || !nom.trim() || undefined} aria-busy={creation.isPending || undefined}>
          {creation.isPending ? 'Création…' : 'Créer le tiers'}
        </Bouton>
        {creation.isSuccess && <p className="dettes__succes" role="status">Tiers créé.</p>}
      </form>
    </details>
  )
}

export function FormulaireRemboursement({ engagement, comptes, mutation, enCours }) {
  const { id, sens, initial } = engagement
  const dette = sens === 'DETTE'
  const [compteId, choisirCompte] = useState('')
  const [deviseChoisie, choisirDevise] = useState('')
  const [montant, saisirMontant] = useState('')
  const cle = useRef(null)
  const compte = comptes?.find(item => String(item.id) === compteId)
  const devises = compte?.devises.map(item => item.devise) ?? []
  const devise = devises.includes(deviseChoisie) ? deviseChoisie
    : devises.includes(initial.devise) ? initial.devise : devises[0]
  const cible = mutation.variables?.id === id && mutation.variables?.sens === sens
  const courante = cible && mutation.isPending
  const erreur = cible ? mutation.error : null
  const valide = Boolean(compte && devise && montant.trim())

  function modifier(changer, valeur) {
    if (cible) mutation.reset()
    changer(valeur)
  }

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !valide) return
    const corps = { compte_id: compte.id, montant: montant.trim(), devise }
    mutation.mutate({ sens, id, corps, cle: clePour(cle, corps) }, {
      onSuccess: () => { cle.current = null; saisirMontant('') },
    })
  }

  return (
    <details className="dettes__remboursement">
      <summary>{dette ? 'Rembourser la dette' : 'Enregistrer un remboursement reçu'}</summary>
      {comptes?.length ? (
        <form onSubmit={soumettre}>
          <ErreurFormulaire erreur={erreur} champs={['compte_id', 'montant', 'devise']} />
          <fieldset className="dettes__champs" disabled={courante}>
            <Champ libelle={dette ? 'Compte à débiter' : 'Compte à créditer'} obligatoire erreur={erreur?.champs?.compte_id}>
              <select required value={compte ? compteId : ''} onChange={e => {
                modifier(choisirCompte, e.target.value)
                choisirDevise('')
              }}>
                <option value="">Choisir un compte</option>
                {comptes.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
              </select>
            </Champ>
            <div className="dettes__saisie-remboursement">
              <Champ libelle="Montant du remboursement" obligatoire erreur={erreur?.champs?.montant}>
                <input required inputMode="decimal" value={montant} onChange={e => modifier(saisirMontant, e.target.value)} />
              </Champ>
              <Champ libelle="Devise du remboursement" obligatoire erreur={erreur?.champs?.devise}>
                <select required value={devise ?? ''} disabled={!devises.length} onChange={e => modifier(choisirDevise, e.target.value)}>
                  {!devises.length && <option value="">Choisir un compte</option>}
                  {devises.map(code => <option key={code} value={code}>{code}</option>)}
                </select>
              </Champ>
            </div>
          </fieldset>
          {devise && devise !== initial.devise && (
            <p className="legende">Le serveur applique le taux courant. Le restant est suivi en {initial.devise}.</p>
          )}
          <Bouton type="submit" disabled={!valide && !(cible && mutation.isSuccess)}
            aria-disabled={enCours || !valide || undefined} aria-busy={courante || undefined}>
            {courante ? 'Enregistrement…' : 'Enregistrer le remboursement'}
          </Bouton>
        </form>
      ) : (
        <p className="legende">{comptes ? 'Aucun compte actif pour ce remboursement.' : 'Les comptes ne sont pas disponibles.'}</p>
      )}
    </details>
  )
}
