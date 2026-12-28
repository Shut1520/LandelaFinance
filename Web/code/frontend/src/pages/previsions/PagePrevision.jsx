import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES as CLES_COMPTES, listerComptesPourPrevisions } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_PREVISIONS, creerPrevision, lirePrevision, modifierPrevision,
} from '../../services/previsions.js'
import {
  FREQUENCES_RECURRENCE, PORTES_PREVISION, REGLES_JOUR_ABSENT,
  REGLES_JOUR_NON_OUVRE, messageErreur,
} from '../../utils/libelles.js'
import NouvellePrevision from './NouvellePrevision.jsx'
import './Previsions.css'

/** Écran « créer ou modifier » une prévision (UC-048 / UC-049). */
export default function PagePrevision() {
  const { id } = useParams()
  useTitrePage(id ? 'Modifier la prévision' : 'Nouvelle prévision')
  const client = useQueryClient()
  const naviguer = useNavigate()
  const tentative = useRef(null)
  const comptes = useQuery({
    queryKey: CLES_COMPTES.selectionPrevisions,
    queryFn: listerComptesPourPrevisions,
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
  const creation = useMutation({
    mutationFn: ({ corps, cle }) => creerPrevision(corps, cle),
    onSuccess: () => client.invalidateQueries({ queryKey: CLES_PREVISIONS.racine }),
  })

  function enregistrer(corps) {
    if (creation.isPending) return
    const signature = JSON.stringify(corps)
    if (signature !== tentative.current?.signature) {
      tentative.current = { signature, cle: nouvelleCleIdempotence() }
    }
    creation.mutate({ corps, cle: tentative.current.cle }, {
      onSuccess: () => {
        tentative.current = null
        naviguer('/previsions')
      },
    })
  }

  if (!id) {
    return <NouvellePrevision categories={categories} comptes={comptes} enregistrement={creation} surEnregistrer={enregistrer} />
  }

  return (
    <section className="previsions">
      <h1>Modifier la prévision</h1>
      <EtatRequete requete={comptes} chargement="" />
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      <EtatRequete requete={prevision} chargement="Chargement de la prévision…" />
      {categories.data && comptes.data && prevision.data && (
        <FormulairePrevision prevision={prevision.data} categories={categories.data} comptes={comptes.data} />
      )}
    </section>
  )
}

function FormulairePrevision({ prevision, categories, comptes }) {
  const naviguer = useNavigate()
  const [libelle, setLibelle] = useState(prevision?.libelle ?? '')
  const [montant, setMontant] = useState(prevision?.montant.montant ?? '')
  const [estimation, setEstimation] = useState(prevision?.estimation ?? false)
  const [devise, setDevise] = useState(prevision?.devise ?? 'USD')
  const [categorieId, setCategorieId] = useState(prevision ? String(prevision.categorie_id) : '')
  const [compteSuggereId, setCompteSuggereId] = useState(
    prevision?.compte_suggere_id ? String(prevision.compte_suggere_id) : '')
  const [dateEcheance, setDateEcheance] = useState(prevision?.date_echeance ?? '')
  const [frequence, setFrequence] = useState(prevision?.recurrence?.frequence ?? 'MENSUELLE')
  const [jourDuMois, setJourDuMois] = useState(
    prevision?.recurrence?.jour_du_mois ? String(prevision.recurrence.jour_du_mois) : '')
  const [regleAbsent, setRegleAbsent] = useState(prevision?.recurrence?.regle_jour_absent ?? 'DERNIER_JOUR')
  const [regleNonOuvre, setRegleNonOuvre] = useState(prevision?.recurrence?.regle_jour_non_ouvre ?? 'AUCUNE')
  const [dateDebut, setDateDebut] = useState(prevision?.recurrence?.date_debut ?? '')
  const [dateFin, setDateFin] = useState(prevision?.recurrence?.date_fin ?? '')
  const [portee, setPortee] = useState('CETTE_OCCURRENCE')
  const [modifierRecurrence, setModifierRecurrence] = useState(false)

  const recurrenceDemandee = portee === 'LES_SUIVANTES' && modifierRecurrence

  const enregistrement = useMutation({
    mutationFn: (corps) => modifierPrevision(prevision.id, corps),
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
        <select value={devise} onChange={(e) => setDevise(e.target.value)} disabled>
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
      >
        <input
          required type="date" value={dateEcheance}
          onChange={(e) => setDateEcheance(e.target.value)}
          disabled={recurrenceDemandee}
        />
      </Champ>

      {prevision.recurrence && (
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
          <Champ libelle="Première échéance">
            <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
          </Champ>
          <Champ libelle="Dernière échéance (vide = sans fin)">
            <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
          </Champ>
        </fieldset>
      )}


      {enregistrement.isError && (
        <p className="bandeau-erreur" role="alert">{messageErreur(enregistrement.error)}</p>
      )}
      <Bouton type="submit" disabled={enregistrement.isPending || !libelle.trim() || !montant.trim() || !categorieId}>
        {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer les modifications'}
      </Bouton>
      <Bouton variante="secondaire" onClick={() => naviguer('/previsions')}>Retour à la liste</Bouton>
    </form>
  )
}
