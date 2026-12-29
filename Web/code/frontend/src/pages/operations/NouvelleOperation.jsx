import { useId } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Montant from '../../components/Montant.jsx'
import { messageErreur } from '../../utils/libelles.js'
import './Operations.css'

export function GroupeSaisie({ titre, children }) {
  return <fieldset className="saisie__groupe"><legend>{titre}</legend>{children}</fieldset>
}

export function RecapitulatifSaisie({ compte, destination, devise, montant, simulation }) {
  const titre = useId()
  const valeur = montant?.trim().replace(',', '.')
  const montantLisible = devise && /^\d+(\.\d+)?$/.test(valeur ?? '')
  return (
    <Carte balise="aside" className="saisie__resume" aria-labelledby={titre}>
      <h2 id={titre}>Récapitulatif</h2>
      <dl>
        <div><dt>{destination ? 'Compte source' : 'Compte'}</dt><dd>{compte?.nom ?? 'À choisir'}</dd></div>
        {destination && <div><dt>Destination</dt><dd>{destination.nom}</dd></div>}
        <div><dt>Montant</dt><dd>{montantLisible ? <Montant montant={valeur} devise={devise} /> : 'À saisir'}</dd></div>
      </dl>
      {simulation?.isPending && <p className="legende" role="status">Simulation en cours…</p>}
      {simulation?.isError && <Alerte ton="danger">{messageErreur(simulation.error)}</Alerte>}
      {simulation?.data && (
        <Alerte ton={simulation.data.suffisant ? 'succes' : 'attention'}>
          <p>{simulation.data.suffisant ? 'Fonds suffisants.' : 'Fonds insuffisants.'}</p>
          {simulation.data.solde_apres && (
            <p>Solde après paiement <Montant {...simulation.data.solde_apres} /></p>
          )}
          {!simulation.data.suffisant && (
            <p>Enregistrez le revenu ou le remboursement réel qui alimente ce compte, puis relancez la simulation.</p>
          )}
        </Alerte>
      )}
    </Carte>
  )
}

export function RetourEnregistrement({ mutation, succes, confirmerDoublon }) {
  if (mutation.isSuccess) return <Alerte ton="succes">{succes}</Alerte>
  if (!mutation.isError) return null
  if (mutation.error.code !== 'DOUBLON_POTENTIEL' || !confirmerDoublon) {
    return <Alerte ton="danger">{messageErreur(mutation.error)}</Alerte>
  }
  return (
    <div className="saisie__retour">
      <Alerte ton="attention" role="alert" titre="Doublon potentiel">
        Une opération similaire existe déjà sur ce compte{mutation.error.details?.description_similaire ? ' (description similaire)' : ''}.
      </Alerte>
      <Bouton variante="secondaire" onClick={confirmerDoublon}>C’est légitime, enregistrer quand même</Bouton>
    </div>
  )
}

export function FormulaireSaisie({ titre, resume, actions, enCours, onSubmit, onChange, children }) {
  return (
    <form className="saisie__grille" onSubmit={onSubmit} onChange={onChange} aria-label={titre}
      aria-busy={enCours || undefined}>
      <Carte className="saisie__formulaire">
        <h2>{titre}</h2>
        <fieldset className="saisie__champs" disabled={enCours}>
          {children}
        </fieldset>
        <div className="saisie__actions">{actions}</div>
      </Carte>
      {resume}
    </form>
  )
}

export default function NouvelleOperation({ type, types, choisir, children }) {
  return (
    <section className="operations" aria-labelledby="titre-nouvelle-operation">
      <h1 id="titre-nouvelle-operation">Nouvelle opération</h1>
      <div className="saisie__types" role="group" aria-label="Type d’opération">
        {types.map(texte => (
          <Bouton key={texte} variante="secondaire" aria-pressed={texte === type} onClick={() => choisir(texte)}>
            {texte}
          </Bouton>
        ))}
      </div>
      {children}
    </section>
  )
}
