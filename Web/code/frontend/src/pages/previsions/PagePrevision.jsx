import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_PREVISIONS, creerPrevision, lirePrevision, modifierPrevision,
} from '../../services/previsions.js'
import {
  FREQUENCES_RECURRENCE, PORTES_PREVISION, REGLES_JOUR_ABSENT,
  REGLES_JOUR_NON_OUVRE, messageErreur,
} from '../../utils/libelles.js'
import './Previsions.css'

/** Écran « créer ou modifier » une prévision (UC-048 / UC-049). */
export default function PagePrevision() {
  useTitrePage('Prévision')
  const { id } = useParams()
  const comptes = useQuery({
    queryKey: CLES_COMPTES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const prevision = useQuery({
    queryKey: CLES_PREVISIONS.detail(id),
    queryFn: () => lirePrevision(id),
    enabled: Boolean(id),
  })

  return (
    <section className="previsions">
      <h1>{id ? 'Modifier la prévision' : 'Nouvelle prévision'}</h1>
      <EtatRequete requete={comptes} chargement="" />
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      {id && <EtatRequete requete={prevision} chargement="Chargement de la prévision…" />}
      {categories.data && comptes.data && (!id || prevision.data) && (
        <FormulairePrevision
          prevision={prevision.data}
          categories={categories.data}
          comptes={comptes.data.elements ?? []}
        />
      )}
    </section>
  )
}

function FormulairePrevision({ prevision, categories, comptes }) {
  const naviguer = useNavigate()
  const edition = Boolean(prevision)
  const [cle] = useState(nouvelleCleIdempotence)
  const [libelle, setLibelle] = useState(prevision?.libelle ?? '')
  const [montant, setMontant] = useState(prevision?.montant.montant ?? '')
  const [estimation, setEstimation] = useState(prevision?.estimation ?? false)
  const [devise, setDevise] = useState(prevision?.devise ?? 'USD')
  const [categorieId, setCategorieId] = useState(prevision ? String(prevision.categorie_id) : '')
  const [compteSuggereId, setCompteSuggereId] = useState(
    prevision?.compte_suggere_id ? String(prevision.compte_suggere_id) : '')
  const [dateEcheance, setDateEcheance] = useState(prevision?.date_echeance ?? '')
  const [avecRecurrence, setAvecRecurrence] = useState(Boolean(prevision?.recurrence))
  const [frequence, setFrequence] = useState(prevision?.recurrence?.frequence ?? 'MENSUELLE')
  const [jourDuMois, setJourDuMois] = useState(
    prevision?.recurrence?.jour_du_mois ? String(prevision.recurrence.jour_du_mois) : '')
  const [regleAbsent, setRegleAbsent] = useState(prevision?.recurrence?.regle_jour_absent ?? 'DERNIER_JOUR')
  const [regleNonOuvre, setRegleNonOuvre] = useState(prevision?.recurrence?.regle_jour_non_ouvre ?? 'AUCUNE')
  const [dateDebut, setDateDebut] = useState(prevision?.recurrence?.date_debut ?? '')
  const [dateFin, setDateFin] = useState(prevision?.recurrence?.date_fin ?? '')
  const [portee, setPortee] = useState('CETTE_OCCURRENCE')
  const [modifierRecurrence, setModifierRecurrence] = useState(false)
  const [frais, setFrais] = useState([{ libelle: '', montant: '' }])

  const recurrenceDemandee = !edition
    ? avecRecurrence
    : portee === 'LES_SUIVANTES' && modifierRecurrence

  const enregistrement = useMutation({
    mutationFn: (corps) => (edition
      ? modifierPrevision(prevision.id, corps)
      : creerPrevision(corps, cle)),
    onSuccess: () => naviguer('/previsions'),
  })

  function corpsRecurrence() {
    return {
      frequence,
      ...(frequence === 'MENSUELLE' && jourDuMois ? { jour_du_mois: Number(jourDuMois) } : {}),
      ...(frequence !== 'HEBDOMADAIRE' ? { regle_jour_absent: regleAbsent } : {}),
      regle_jour_non_ouvre: regleNonOuvre,
      ...(dateDebut ? { date_debut: dateDebut } : {}),
      ...(dateFin ? { date_fin: dateFin } : {}),
    }
  }

  function soumettre(e) {
    e.preventDefault()
    if (edition) {
      enregistrement.mutate({
        libelle: libelle.trim(),
        montant: montant.trim(),
        estimation,
        categorie_id: Number(categorieId),
        compte_suggere_id: compteSuggereId ? Number(compteSuggereId) : null,
        portee,
        ...(portee === 'CETTE_OCCURRENCE' ? { date_echeance: dateEcheance } : {}),
        ...(recurrenceDemandee ? { recurrence: corpsRecurrence() } : {}),
      })
      return
    }
    enregistrement.mutate({
      libelle: libelle.trim(),
      montant: montant.trim(),
      estimation,
      devise,
      categorie_id: Number(categorieId),
      ...(compteSuggereId ? { compte_suggere_id: Number(compteSuggereId) } : {}),
      date_echeance: dateEcheance,
      ...(avecRecurrence ? { recurrence: corpsRecurrence() } : {}),
      frais_prevus: frais.filter((l) => l.libelle.trim() && l.montant.trim())
        .map((l) => ({ libelle: l.libelle.trim(), montant: l.montant.trim() })),
    })
  }

  return (
    <form className="previsions__formulaire" onSubmit={soumettre}>
      <Champ libelle="Libellé" obligatoire>
        <input required maxLength={100} value={libelle} onChange={(e) => setLibelle(e.target.value)} />
      </Champ>
      <Champ libelle="Montant prévu" obligatoire>
        <input required inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} />
      </Champ>
      <Champ libelle="Devise" obligatoire>
        <select value={devise} onChange={(e) => setDevise(e.target.value)} disabled={edition}>
          <option value="USD">USD</option>
          <option value="CDF">CDF</option>
        </select>
      </Champ>
      <Champ libelle="Montant estimé" aide="Cochez si le montant est une estimation, signalée comme telle">
        <input type="checkbox" checked={estimation} onChange={(e) => setEstimation(e.target.checked)} />
      </Champ>
      <Champ libelle="Catégorie" obligatoire>
        <select required value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
          <option value="" disabled>Choisir une catégorie</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </Champ>
      <Champ libelle="Compte suggéré" aide="Proposé à la réalisation, jamais débité avant confirmation">
        <select value={compteSuggereId} onChange={(e) => setCompteSuggereId(e.target.value)}>
          <option value="">Aucun</option>
          {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </Champ>
      <Champ
        libelle="Date d’échéance"
        obligatoire
        aide={!edition && avecRecurrence ? 'Dérivée de la première occurrence de la récurrence' : undefined}
      >
        <input
          required type="date" value={dateEcheance}
          onChange={(e) => setDateEcheance(e.target.value)}
          disabled={recurrenceDemandee}
        />
      </Champ>

      {edition && prevision.recurrence && (
        <>
          <Champ libelle="Portée de la modification">
            <select value={portee} onChange={(e) => setPortee(e.target.value)}>
              {Object.entries(PORTES_PREVISION).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </Champ>
          {portee === 'LES_SUIVANTES' && (
            <Champ libelle="Modifier la règle de récurrence">
              <input type="checkbox" checked={modifierRecurrence} onChange={(e) => setModifierRecurrence(e.target.checked)} />
            </Champ>
          )}
        </>
      )}
      {!edition && (
        <Champ libelle="Récurrence (plusieurs échéances)">
          <input type="checkbox" checked={avecRecurrence} onChange={(e) => setAvecRecurrence(e.target.checked)} />
        </Champ>
      )}

      {recurrenceDemandee && (
        <fieldset className="previsions__recurrence">
          <legend>Règle de récurrence</legend>
          <Champ libelle="Fréquence" obligatoire>
            <select value={frequence} onChange={(e) => setFrequence(e.target.value)}>
              {Object.entries(FREQUENCES_RECURRENCE).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </Champ>
          {frequence === 'MENSUELLE' && (
            <Champ libelle="Jour du mois" aide="Laisser vide pour le jour de la date de début">
              <input type="number" min="1" max="31" value={jourDuMois} onChange={(e) => setJourDuMois(e.target.value)} />
            </Champ>
          )}
          {frequence !== 'HEBDOMADAIRE' && (
            <Champ libelle="Si le jour n’existe pas dans le mois">
              <select value={regleAbsent} onChange={(e) => setRegleAbsent(e.target.value)}>
                {Object.entries(REGLES_JOUR_ABSENT).map(([code, libelle]) => (
                  <option key={code} value={code}>{libelle}</option>
                ))}
              </select>
            </Champ>
          )}
          <Champ libelle="Si le jour est non ouvré (samedi ou dimanche)">
            <select value={regleNonOuvre} onChange={(e) => setRegleNonOuvre(e.target.value)}>
              {Object.entries(REGLES_JOUR_NON_OUVRE).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </Champ>
          <Champ libelle="Première échéance" obligatoire={!edition}>
            <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
          </Champ>
          <Champ libelle="Dernière échéance (vide = sans fin)">
            <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
          </Champ>
        </fieldset>
      )}

      {!edition && (
        <fieldset className="previsions__recurrence">
          <legend>Frais prévus</legend>
          {frais.map((ligne, index) => (
            <div key={index} className="previsions__frais-ligne">
              <Champ libelle="Libellé du frais prévu">
                <input value={ligne.libelle} onChange={(e) => setFrais((actuel) => actuel.map((l, i) => (i === index ? { ...l, libelle: e.target.value } : l)))} />
              </Champ>
              <Champ libelle="Montant du frais prévu">
                <input inputMode="decimal" value={ligne.montant} onChange={(e) => setFrais((actuel) => actuel.map((l, i) => (i === index ? { ...l, montant: e.target.value } : l)))} />
              </Champ>
              <Bouton
                variante="secondaire"
                onClick={() => setFrais((actuel) => actuel.filter((_, i) => i !== index))}
              >
                Retirer
              </Bouton>
            </div>
          ))}
          <Bouton variante="secondaire" onClick={() => setFrais((actuel) => [...actuel, { libelle: '', montant: '' }])}>
            Ajouter un frais prévu
          </Bouton>
        </fieldset>
      )}

      {enregistrement.isError && (
        <p className="bandeau-erreur" role="alert">{messageErreur(enregistrement.error)}</p>
      )}
      <Bouton type="submit" disabled={enregistrement.isPending || !libelle.trim() || !montant.trim() || !categorieId}>
        {enregistrement.isPending ? 'Enregistrement…' : edition ? 'Enregistrer les modifications' : 'Créer la prévision'}
      </Bouton>
      <Bouton variante="secondaire" onClick={() => naviguer('/previsions')}>Retour à la liste</Bouton>
    </form>
  )
}
