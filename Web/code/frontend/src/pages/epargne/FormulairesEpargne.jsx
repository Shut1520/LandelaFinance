import { useRef, useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { messageErreur } from '../../utils/libelles.js'

const VALEURS_VIDES = { nom: '', cible: '', date_limite: '', description: '' }

function valeursObjectif(objectif) {
  return {
    nom: objectif.nom, cible: objectif.cible.montant,
    date_limite: objectif.date_limite ?? '', description: objectif.description ?? '',
  }
}

function ChampsObjectif({ valeurs, changer, erreurs, libelleNom, libelleCible = 'Montant cible', children }) {
  return (
    <>
      <Champ libelle={libelleNom} obligatoire erreur={erreurs.nom}>
        <input required maxLength={100} value={valeurs.nom} onChange={e => changer('nom', e.target.value)} />
      </Champ>
      {children}
      <Champ libelle={libelleCible} obligatoire erreur={erreurs.cible}>
        <input required inputMode="decimal" value={valeurs.cible} onChange={e => changer('cible', e.target.value)} />
      </Champ>
      <Champ libelle="Date limite" erreur={erreurs.date_limite}>
        <input type="date" value={valeurs.date_limite} onChange={e => changer('date_limite', e.target.value)} />
      </Champ>
      <Champ libelle="Description" erreur={erreurs.description}>
        <textarea rows={2} maxLength={500} value={valeurs.description} onChange={e => changer('description', e.target.value)} />
      </Champ>
    </>
  )
}

export function FormulaireObjectif({ comptes, creation, enCours }) {
  const [valeurs, setValeurs] = useState(VALEURS_VIDES)
  const [compteId, setCompteId] = useState('')
  const [deviseChoisie, choisirDevise] = useState('')
  const cle = useRef(null)
  const compte = comptes.find(item => String(item.id) === compteId) ?? comptes[0]
  const devises = compte?.devises.map(item => item.devise) ?? []
  const devise = devises.includes(deviseChoisie) ? deviseChoisie : devises[0]
  const erreurs = creation.error?.champs ?? {}
  const valide = Boolean(valeurs.nom.trim() && valeurs.cible.trim() && compte && devise)

  function changer(champ, valeur) {
    creation.reset()
    setValeurs(avant => ({ ...avant, [champ]: valeur }))
  }

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !valide) return
    cle.current ??= nouvelleCleIdempotence()
    const description = valeurs.description.trim()
    const corps = {
      nom: valeurs.nom.trim(), cible: valeurs.cible.trim(), compte_epargne_id: compte.id, devise,
      ...(valeurs.date_limite ? { date_limite: valeurs.date_limite } : {}),
      ...(description ? { description } : {}),
    }
    creation.mutate({ corps, cle: cle.current }, {
      onSuccess: () => { setValeurs(VALEURS_VIDES); cle.current = null },
    })
  }

  return (
    <form onSubmit={soumettre}>
      {creation.isError && !Object.keys(erreurs).some(champ => champ in VALEURS_VIDES || champ === 'devise' || champ === 'compte_epargne_id') && <Alerte ton="danger">{messageErreur(creation.error)}</Alerte>}
      <fieldset className="epargne__champs" disabled={creation.isPending}>
        <ChampsObjectif valeurs={valeurs} changer={changer} erreurs={erreurs} libelleNom="Nom de l’objectif">
          <Champ libelle="Compte d’épargne" obligatoire erreur={erreurs.compte_epargne_id}>
            <select value={String(compte.id)} onChange={e => {
              creation.reset()
              setCompteId(e.target.value)
              choisirDevise('')
            }}>
              {comptes.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
            </select>
          </Champ>
          <Champ libelle="Devise" obligatoire erreur={erreurs.devise}>
            <select value={devise ?? ''} onChange={e => { creation.reset(); choisirDevise(e.target.value) }}>
              {devises.map(code => <option key={code} value={code}>{code}</option>)}
            </select>
          </Champ>
        </ChampsObjectif>
      </fieldset>
      <Bouton type="submit" disabled={!valide && !creation.isSuccess}
        aria-disabled={enCours || !valide || undefined} aria-busy={creation.isPending || undefined}>
        {creation.isPending ? 'Création…' : 'Créer l’objectif'}
      </Bouton>
      {creation.isSuccess && <p className="epargne__succes" role="status">Objectif créé.</p>}
    </form>
  )
}

export function FormulaireOperation({ mode, objectif, comptes, mutation, enCours }) {
  const contribution = mode === 'CONTRIBUTION'
  const verbe = contribution ? 'Contribuer' : 'Retirer'
  const [compteId, setCompteId] = useState('')
  const [deviseChoisie, choisirDevise] = useState('')
  const [montant, saisirMontant] = useState('')
  const cle = useRef(null)
  const compte = comptes?.find(item => String(item.id) === compteId) ?? comptes?.[0]
  const devises = contribution ? compte?.devises.map(item => item.devise) ?? [] : [objectif.cible.devise]
  const devise = devises.includes(deviseChoisie) ? deviseChoisie : devises[0]
  const champCompte = contribution ? 'compte_source_id' : 'compte_destination_id'
  const erreurs = mutation.error?.champs ?? {}
  const valide = Boolean(compte && devise && montant.trim())

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !valide) return
    cle.current ??= nouvelleCleIdempotence()
    mutation.envoyer({ [champCompte]: compte.id, montant: montant.trim(), devise }, {
      cle: cle.current,
      onSuccess: () => { saisirMontant(''); cle.current = null },
    })
  }

  return (
    <details className="epargne__action">
      <summary>{verbe}</summary>
      {compte ? (
        <form onSubmit={soumettre}>
          <p className="legende">{contribution
            ? 'Transfert d’un compte disponible vers le compte d’épargne de cet objectif.'
            : 'Transfert vers un compte disponible dans la devise de l’objectif.'}</p>
          {mutation.isError && !Object.keys(erreurs).some(champ => [champCompte, 'devise', 'montant'].includes(champ))
            && <Alerte ton="danger">{messageErreur(mutation.error)}</Alerte>}
          <fieldset className="epargne__champs" disabled={mutation.isPending}>
            <Champ libelle={contribution ? 'Compte source' : 'Compte de destination'} obligatoire erreur={erreurs[champCompte]}>
              <select value={String(compte.id)} onChange={e => {
                mutation.reset()
                setCompteId(e.target.value)
                choisirDevise('')
              }}>
                {comptes.map(item => <option key={item.id} value={item.id}>{item.nom}</option>)}
              </select>
            </Champ>
            {contribution ? (
              <Champ libelle="Devise source" obligatoire erreur={erreurs.devise}>
                <select value={devise ?? ''} onChange={e => { mutation.reset(); choisirDevise(e.target.value) }}>
                  {devises.map(code => <option key={code} value={code}>{code}</option>)}
                </select>
              </Champ>
            ) : <p className="legende">Devise du retrait · {devise}</p>}
            <Champ libelle={contribution ? 'Montant de la contribution' : 'Montant du retrait'} obligatoire erreur={erreurs.montant || (!contribution ? erreurs.devise : undefined)}>
              <input required inputMode="decimal" value={montant}
                onChange={e => { mutation.reset(); saisirMontant(e.target.value) }} />
            </Champ>
          </fieldset>
          <Bouton type="submit" disabled={!valide && !mutation.isSuccess}
            aria-disabled={enCours || !valide || undefined} aria-busy={mutation.isPending || undefined}>
            {mutation.isPending ? 'Enregistrement…' : verbe}
          </Bouton>
        </form>
      ) : (
        <p className="legende">{!comptes ? 'Les comptes de transfert sont indisponibles.'
          : contribution ? 'Aucun compte disponible pour contribuer.' : 'Aucun compte disponible dans cette devise.'}</p>
      )}
    </details>
  )
}

export function FormulaireModification({ objectif, mutation, enCours }) {
  const [saisie, setSaisie] = useState(null)
  const valeurs = saisie ?? valeursObjectif(objectif)
  const erreurs = mutation.error?.champs ?? {}
  const valide = Boolean(valeurs.nom.trim() && valeurs.cible.trim())

  function soumettre(e) {
    e.preventDefault()
    if (enCours || !valide) return
    mutation.envoyer({
      nom: valeurs.nom.trim(),
      cible: valeurs.cible.trim(),
      date_limite: valeurs.date_limite || null,
      description: valeurs.description.trim() || null,
    }, { onSuccess: () => setSaisie(null) })
  }

  return (
    <details className="epargne__action">
      <summary>Modifier</summary>
      <form onSubmit={soumettre}>
        {mutation.isError && !Object.keys(erreurs).some(champ => champ in VALEURS_VIDES)
          && <Alerte ton="danger">{messageErreur(mutation.error)}</Alerte>}
        <fieldset className="epargne__champs" disabled={mutation.isPending}>
          <ChampsObjectif valeurs={valeurs} erreurs={erreurs} libelleNom="Nom" libelleCible="Nouvelle cible" changer={(champ, valeur) => {
            mutation.reset()
            setSaisie({ ...valeurs, [champ]: valeur })
          }} />
        </fieldset>
        <Bouton type="submit" disabled={!valide} aria-disabled={enCours || undefined} aria-busy={mutation.isPending || undefined}>
          {mutation.isPending ? 'Enregistrement…' : 'Enregistrer les modifications'}
        </Bouton>
      </form>
    </details>
  )
}
