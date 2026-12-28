import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { ETATS_PREVISION, FREQUENCES_RECURRENCE, PORTES_PREVISION, formaterDate, messageErreur } from '../../utils/libelles.js'
import RegleRecurrence from './RegleRecurrence.jsx'
import { corpsRecurrence, erreurMontant, erreursRecurrence, montantSaisi } from './previsionFormulaire.js'
import './FormulairePrevision.css'

const MODIFIABLES = ['PREVUE', 'REPORTEE', 'EN_RETARD']
const TONS = { PREVUE: 'info', EN_RETARD: 'danger', REPORTEE: 'attention', REALISEE: 'succes' }
const ETATS_RECURRENCE = { ACTIVE: 'active', SUSPENDUE: 'suspendue', ANNULEE: 'annulée' }

function normaliserZeros(montant) {
  return montant.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function Rappel({ prevision, suivantes }) {
  const dateEffective = prevision.date_report ?? prevision.date_ajustee ?? prevision.date_echeance
  return (
    <Carte balise="aside" className="formulaire-prevision__recap modifier-prevision__rappel" aria-labelledby="rappel-prevision">
      <h2 id="rappel-prevision">Prévision enregistrée</h2>
      <p className="formulaire-prevision__libelle">{prevision.libelle}</p>
      <dl>
        <div><dt>Échéance effective</dt><dd><time dateTime={dateEffective}>{formaterDate(dateEffective)}</time></dd></div>
        <div><dt>Montant prévu</dt><dd><Montant {...prevision.montant} /></dd></div>
        <div><dt>Déjà réglé</dt><dd><Montant {...prevision.montant_paye} /></dd></div>
      </dl>
      {suivantes && (
        <p className="legende">La portée inclut cette occurrence et les suivantes encore ouvertes, à partir du {formaterDate(prevision.date_theorique ?? prevision.date_echeance)} selon leur date théorique.</p>
      )}
    </Carte>
  )
}

function FraisAssocies({ frais }) {
  return (
    <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="frais-prevision-modifier">
      <h2 id="frais-prevision-modifier">Frais associés</h2>
      <p className="legende">Les frais prévus et les frais réels sont en lecture seule sur cet écran.</p>
      {frais.length ? (
        <ul className="modifier-prevision__frais">
          {frais.map(ligne => (
            <li key={ligne.id}>
              <strong>{ligne.libelle}</strong>
              <p>Prévu · <Montant {...ligne.montant_prevu} /></p>
              {ligne.montant_reel && <p>Réel · <Montant {...ligne.montant_reel} /></p>}
            </li>
          ))}
        </ul>
      ) : <p>Aucun frais associé.</p>}
    </Carte>
  )
}

function DossierPrevision({ prevision, categories, comptes, enregistrement, surEnregistrer }) {
  const [origine] = useState(prevision)
  const recurrence = prevision.recurrence
  const dateReference = prevision.date_theorique ?? prevision.date_echeance
  const [saisie, setSaisie] = useState(() => ({
    libelle: prevision.libelle, montant: prevision.montant.montant, estimation: prevision.estimation,
    categorie: String(prevision.categorie_id), compte: String(prevision.compte_suggere_id ?? ''), echeance: prevision.date_echeance,
    portee: 'CETTE_OCCURRENCE', nouvelleRegle: false, frequence: recurrence?.frequence ?? 'MENSUELLE',
    jour: String(recurrence?.jour_du_mois ?? ''), absence: recurrence?.regle_jour_absent ?? 'DERNIER_JOUR',
    nonOuvre: recurrence?.regle_jour_non_ouvre ?? 'AUCUNE', debut: dateReference, fin: recurrence?.date_fin ?? '',
  }))
  const ouverte = MODIFIABLES.includes(prevision.etat)
  const suivantes = Boolean(recurrence && saisie.portee === 'LES_SUIVANTES')
  const nouvelleRegle = suivantes && saisie.nouvelleRegle
  const erreurs = enregistrement.error?.champs ?? {}
  const montant = montantSaisi(saisie.montant, prevision.devise)
  const erreurPrincipal = erreurMontant(saisie.montant, montant, prevision.devise, true)
  const { erreurFin, erreurJour } = erreursRecurrence(saisie, nouvelleRegle, dateReference)
  const categorieChangee = saisie.categorie !== String(origine.categorie_id)
  const compteChange = saisie.compte !== String(origine.compte_suggere_id ?? '')
  const categorieActive = categories.data?.some(ligne => String(ligne.id) === saisie.categorie)
  const compteActif = comptes.data?.some(ligne => String(ligne.id) === saisie.compte)
  const changements = {
    portee: saisie.portee,
    ...(saisie.libelle.trim() !== origine.libelle ? { libelle: saisie.libelle.trim() } : {}),
    ...(montant && normaliserZeros(montant) !== normaliserZeros(origine.montant.montant) ? { montant } : {}),
    ...(saisie.estimation !== origine.estimation ? { estimation: saisie.estimation } : {}),
    ...(categorieChangee ? { categorie_id: Number(saisie.categorie) } : {}),
    ...(compteChange ? { compte_suggere_id: saisie.compte ? Number(saisie.compte) : null } : {}),
    ...(!suivantes && saisie.echeance !== origine.date_echeance ? { date_echeance: saisie.echeance } : {}),
    ...(nouvelleRegle ? { recurrence: corpsRecurrence(saisie) } : {}),
  }
  const possible = ouverte && !enregistrement.isPending && Boolean(saisie.libelle.trim() && montant)
    && !erreurPrincipal && !erreurFin && !erreurJour && (suivantes || Boolean(saisie.echeance))
    && (!categorieChangee || categorieActive) && (!compteChange || !saisie.compte || compteActif)
    && Object.keys(changements).length > 1

  function changer(champ, valeur) {
    enregistrement.reset()
    setSaisie(avant => ({ ...avant, [champ]: valeur }))
  }

  const frais = <FraisAssocies frais={prevision.frais_prevus} />
  if (!ouverte) return (
    <>
      <Alerte ton="attention">Cette prévision est consultable. Son état ne permet plus de la modifier.</Alerte>
      <Rappel prevision={prevision} />
      {frais}
    </>
  )

  return (
    <div className="formulaire-prevision__grille modifier-prevision__grille">
      <Rappel prevision={prevision} suivantes={suivantes} />
      <form className="formulaire-prevision__formulaire modifier-prevision__formulaire" onSubmit={e => {
        e.preventDefault()
        if (possible) surEnregistrer(changements)
      }}>
        <fieldset className="formulaire-prevision__sections" disabled={enregistrement.isPending}>
          <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="details-prevision-modifier">
            <h2 id="details-prevision-modifier">Dépense prévue</h2>
            <div className="formulaire-prevision__champs">
              <div className="formulaire-prevision__large">
                <Champ libelle="Libellé" obligatoire erreur={erreurs.libelle}>
                  <input required maxLength={100} value={saisie.libelle} onChange={e => changer('libelle', e.target.value)} />
                </Champ>
              </div>
              <Champ libelle="Montant prévu" obligatoire erreur={erreurPrincipal || erreurs.montant}>
                <input required inputMode="decimal" maxLength={24} value={saisie.montant} onChange={e => changer('montant', e.target.value)} />
              </Champ>
              <Champ libelle="Devise" aide="La devise est fixée à la création pour conserver la même unité de suivi.">
                <input value={prevision.devise} readOnly />
              </Champ>
              <Champ libelle="Catégorie" obligatoire erreur={erreurs.categorie_id}>
                <select value={saisie.categorie} disabled={!categories.data?.length} onChange={e => changer('categorie', e.target.value)}>
                  {!categorieActive && <option value={saisie.categorie} disabled>Catégorie nº {saisie.categorie}</option>}
                  {categories.data?.map(ligne => <option key={ligne.id} value={ligne.id}>{ligne.nom}</option>)}
                </select>
              </Champ>
              <label className="formulaire-prevision__case">
                <input type="checkbox" checked={saisie.estimation} onChange={e => changer('estimation', e.target.checked)} />
                <span>Montant estimé</span>
              </label>
              <Champ libelle="Compte suggéré" aide="Facultatif." erreur={erreurs.compte_suggere_id}>
                <select value={saisie.compte} onChange={e => changer('compte', e.target.value)}>
                  <option value="">Aucun compte suggéré</option>
                  {saisie.compte && !compteActif && <option value={saisie.compte} disabled>Compte nº {saisie.compte}</option>}
                  {comptes.data?.map(ligne => <option key={ligne.id} value={ligne.id}>{ligne.nom}</option>)}
                </select>
              </Champ>
            </div>
            <EtatRequete requete={categories} chargement="Chargement des catégories…" />
            <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
          </Carte>

          <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="portee-prevision-modifier">
            <h2 id="portee-prevision-modifier">Échéance et portée</h2>
            {recurrence && (
              <Champ libelle="Portée de la modification" erreur={erreurs.portee}>
                <select value={saisie.portee} onChange={e => changer('portee', e.target.value)}>
                  {Object.entries(PORTES_PREVISION).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
                </select>
              </Champ>
            )}
            {suivantes ? (
              <>
                <p className="legende">Seuls les champs modifiés s’appliquent aux occurrences ouvertes. Pour changer une date isolée, choisis « Cette occurrence ».</p>
                <label className="formulaire-prevision__case">
                  <input type="checkbox" checked={saisie.nouvelleRegle} onChange={e => changer('nouvelleRegle', e.target.checked)} />
                  <span>Modifier la règle de récurrence</span>
                </label>
              </>
            ) : (
              <Champ libelle="Date d’échéance" obligatoire erreur={erreurs.date_echeance}
                aide={prevision.date_report ? `Le report enregistré au ${formaterDate(prevision.date_report)} reste prioritaire sur cette date.` : undefined}>
                <input required type="date" value={saisie.echeance} onChange={e => changer('echeance', e.target.value)} />
              </Champ>
            )}
          </Carte>
          {nouvelleRegle && (
            <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="regle-prevision-modifier">
              <h2 id="regle-prevision-modifier">Nouvelle règle de récurrence</h2>
              {erreurs.recurrence && <Alerte ton="danger">{erreurs.recurrence}</Alerte>}
              <RegleRecurrence saisie={saisie} changer={changer} erreurs={erreurs} erreurFin={erreurFin} erreurJour={erreurJour}
                dateParDefaut={dateReference}
                contexte="Le service rattache les occurrences ouvertes concernées à la nouvelle règle. Leurs dates déjà enregistrées restent en vigueur." />
            </Carte>
          )}
          {frais}
        </fieldset>
        {enregistrement.isError && <Alerte ton="danger">{messageErreur(enregistrement.error)}</Alerte>}
        <p className="legende">Les paiements déjà enregistrés restent dans l’historique.</p>
        <Bouton type="submit" disabled={!possible} enCours={enregistrement.isPending}>Enregistrer les modifications</Bouton>
      </form>
    </div>
  )
}

export default function ModifierPrevision({ requete, categories, comptes, enregistrement, surEnregistrer }) {
  const introuvable = requete.error?.statut === 404
  const prevision = introuvable ? undefined : requete.data
  const recurrence = prevision?.recurrence
  return (
    <section className="formulaire-prevision">
      <header className="formulaire-prevision__entete">
        <Link className="bouton bouton--lien" to="/previsions">Retour aux prévisions</Link>
        <h1>Modifier la prévision</h1>
        {prevision && <div className="modifier-prevision__statuts">
          <Badge ton={TONS[prevision.etat]}>{ETATS_PREVISION[prevision.etat]}</Badge>
          {recurrence && <Badge>{FREQUENCES_RECURRENCE[recurrence.frequence]} · {ETATS_RECURRENCE[recurrence.etat]}</Badge>}
        </div>}
      </header>
      {introuvable ? <Alerte ton="danger">Prévision introuvable.</Alerte> : <EtatRequete requete={requete} chargement="Chargement de la prévision…" />}
      {prevision && requete.isError && <Alerte ton="attention">L’actualisation a échoué. Les dernières données disponibles sont affichées.</Alerte>}
      {prevision && (
        <DossierPrevision key={prevision.id} prevision={prevision} categories={categories} comptes={comptes}
          enregistrement={enregistrement} surEnregistrer={surEnregistrer} />
      )}
    </section>
  )
}
