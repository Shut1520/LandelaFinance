import Carte from '../../components/Carte.jsx'
import Badge from '../../components/Badge.jsx'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_PREVISIONS, annulerPrevision, listerPrevisions, occurrencesPrevisions,
  realiserPrevision, reprendrePrevision, reporterPrevision, suspendrePrevision,
} from '../../services/previsions.js'
import {
  ETATS_PREVISION, FREQUENCES_RECURRENCE, NATURES_DEPENSE, PORTES_PREVISION,
  formaterDate, messageErreur,
} from '../../utils/libelles.js'
import './Previsions.css'

const ETATS_OUVERTS = ['PREVUE', 'REPORTEE', 'EN_RETARD']

function dateEffective(prevision) {
  return prevision.date_report ?? prevision.date_ajustee ?? prevision.date_echeance
}

export default function PagePrevisions() {
  useTitrePage('Prévisions')
  const naviguer = useNavigate()
  const [etat, setEtat] = useState('')
  const [du, setDu] = useState('')
  const [au, setAu] = useState('')
  const previsions = useQuery({
    queryKey: CLES_PREVISIONS.liste(etat, du, au),
    queryFn: () => listerPrevisions({ etat: etat || undefined, du: du || undefined, au: au || undefined }),
  })
  const comptes = useQuery({
    queryKey: CLES_COMPTES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const nomsComptes = Object.fromEntries((comptes.data?.elements ?? []).map((c) => [c.id, c.nom]))
  const nomsCategories = Object.fromEntries((categories.data ?? []).map((c) => [c.id, c.nom]))

  return (
    <section className="previsions">
      <div className="entete-page">
        <h1>Prévisions</h1>
        <Bouton onClick={() => naviguer('/previsions/nouvelle')}>Nouvelle prévision</Bouton>
      </div>
      <p className="legende">
        Une prévision n’est pas de l’argent dépensé : seul le paiement réel la réalise.
        Les échéances dépassées passent automatiquement « en retard » à l’ouverture du tableau de bord.
      </p>

      <SectionOccurrences />

      <div className="previsions__filtres">
        <Champ libelle="État">
          <select value={etat} onChange={(e) => setEtat(e.target.value)}>
            <option value="">Tous les états</option>
            {Object.entries(ETATS_PREVISION).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Du">
          <input type="date" value={du} onChange={(e) => setDu(e.target.value)} />
        </Champ>
        <Champ libelle="Au">
          <input type="date" value={au} onChange={(e) => setAu(e.target.value)} />
        </Champ>
      </div>
      <EtatRequete requete={previsions} chargement="Chargement des prévisions…" />
      {previsions.data?.elements.length === 0 && (
        <p className="legende">Aucune prévision pour ce filtre.</p>
      )}
      <div className="lf-cartes">
        {(previsions.data?.elements ?? []).map((prevision) => (
          <CartePrevision
            key={prevision.id}
            prevision={prevision}
            comptes={comptes.data?.elements ?? []}
            nomCompte={nomsComptes[prevision.compte_suggere_id]}
            nomCategorie={nomsCategories[prevision.categorie_id]}
          />
        ))}
      </div>
    </section>
  )
}

function SectionOccurrences() {
  const [du, setDu] = useState('')
  const [au, setAu] = useState('')
  const [fenetre, setFenetre] = useState(null)
  const occurrences = useQuery({
    queryKey: CLES_PREVISIONS.occurrences(fenetre?.du, fenetre?.au),
    queryFn: () => occurrencesPrevisions(fenetre.du, fenetre.au),
    enabled: fenetre !== null,
  })
  return (
    <section className="previsions__occurrences">
      <h2>Occurrences à venir</h2>
      <p className="legende">
        Les occurrences futures d’une récurrence sont calculées à la demande (fenêtre de 366 jours
        au plus) et matérialisées dans la liste ci-dessous, sans créer aucune dépense.
      </p>
      <form
        className="previsions__occurrences-form"
        onSubmit={(e) => { e.preventDefault(); setFenetre({ du, au }) }}
      >
        <Champ libelle="Du" obligatoire>
          <input required type="date" value={du} onChange={(e) => setDu(e.target.value)} />
        </Champ>
        <Champ libelle="Au" obligatoire>
          <input required type="date" value={au} onChange={(e) => setAu(e.target.value)} />
        </Champ>
        <Bouton type="submit">Afficher les occurrences</Bouton>
      </form>
      <EtatRequete requete={occurrences} chargement="Calcul des occurrences…" />
      {occurrences.data && occurrences.data.length === 0 && (
        <p className="legende">Aucune occurrence dans cette fenêtre.</p>
      )}
      {occurrences.data && occurrences.data.length > 0 && (
        <ul className="previsions__occurrences-liste">
          {occurrences.data.map((prevision) => (
            <li key={prevision.id}>
              {formaterDate(prevision.date_theorique ?? prevision.date_echeance)} — {prevision.libelle} :{' '}
              <Montant {...prevision.montant} /> ({ETATS_PREVISION[prevision.etat]})
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function CartePrevision({ prevision, comptes, nomCompte, nomCategorie }) {
  const client = useQueryClient()
  const naviguer = useNavigate()
  const rafraichir = () => client.invalidateQueries({ queryKey: CLES_PREVISIONS.racine })
  const bascule = useMutation({
    mutationFn: () => (prevision.recurrence.etat === 'ACTIVE'
      ? suspendrePrevision(prevision.id)
      : reprendrePrevision(prevision.id)),
    onSuccess: rafraichir,
  })
  const ouvert = ETATS_OUVERTS.includes(prevision.etat)
  const payeNonNul = prevision.montant_paye.montant !== '0' && prevision.montant_paye.montant !== '0.00'

  return (
    <Carte>
      <header>
        <div>
          <h2>{prevision.libelle}</h2>
          <Badge ton={{ PREVUE: 'info', REALISEE: 'succes', REPORTEE: 'attention', EN_RETARD: 'danger' }[prevision.etat]}>
            {ETATS_PREVISION[prevision.etat]}
          </Badge>
          {prevision.estimation && <span className="previsions__estimation">Montant estimé</span>}
        </div>
        <p className="previsions__echeance">
          Échéance : {formaterDate(dateEffective(prevision))}
          {prevision.date_report && <span> (reportée du {formaterDate(prevision.date_echeance)})</span>}
        </p>
      </header>
      <p>Montant prévu : <Montant {...prevision.montant} /></p>
      {nomCategorie && <p>Catégorie : {nomCategorie}</p>}
      {nomCompte && <p>Compte suggéré : {nomCompte}</p>}
      {payeNonNul && (
        <p>
          Déjà réglé : <Montant {...prevision.montant_paye} /> — Reste à régler :{' '}
          <Montant {...prevision.montant_restant} />
          {prevision.depassement.montant !== '0' && prevision.depassement.montant !== '0.00' && (
            <> — Dépassement : <Montant {...prevision.depassement} /></>
          )}
        </p>
      )}
      {prevision.recurrence && (
        <p>
          Récurrence {FREQUENCES_RECURRENCE[prevision.recurrence.frequence]} ({prevision.recurrence.etat === 'ACTIVE' ? 'active' : prevision.recurrence.etat === 'SUSPENDUE' ? 'suspendue' : 'annulée'})
          {prevision.recurrence.jour_du_mois ? `, chaque ${prevision.recurrence.jour_du_mois} du mois` : ''}
          {prevision.recurrence.date_fin ? `, jusqu’au ${formaterDate(prevision.recurrence.date_fin)}` : ', sans date de fin'}
        </p>
      )}
      {prevision.frais_prevus.length > 0 && (
        <ul className="previsions__frais">
          {prevision.frais_prevus.map((frais) => (
            <li key={frais.id}>
              {frais.libelle} : prévu <Montant {...frais.montant_prevu} />
              {frais.montant_reel && <> — réel <Montant {...frais.montant_reel} /></>}
            </li>
          ))}
        </ul>
      )}
      {ouvert && (
        <div className="previsions__actions">
          <Bouton variante="secondaire" onClick={() => naviguer(`/previsions/${prevision.id}/modifier`)}>
            Modifier
          </Bouton>
          {prevision.recurrence && prevision.recurrence.etat !== 'ANNULEE' && (
            <Bouton variante="secondaire" onClick={() => bascule.mutate()} disabled={bascule.isPending}>
              {prevision.recurrence.etat === 'ACTIVE' ? 'Suspendre la récurrence' : 'Reprendre la récurrence'}
            </Bouton>
          )}
          <FormulaireRealisation prevision={prevision} comptes={comptes} onSuccess={rafraichir} />
          <FormulaireReport prevision={prevision} onSuccess={rafraichir} />
          <FormulaireAnnulation prevision={prevision} onSuccess={rafraichir} />
          {bascule.isError && <p className="bandeau-erreur" role="alert">{messageErreur(bascule.error)}</p>}
        </div>
      )}
    </Carte>
  )
}

function FormulaireRealisation({ prevision, comptes, onSuccess }) {
  const [cle, setCle] = useState(nouvelleCleIdempotence)
  const [compteId, setCompteId] = useState('')
  const [montantReel, setMontantReel] = useState(prevision.montant_restant.montant)
  const [devise, setDevise] = useState(prevision.devise)
  const [nature, setNature] = useState('NECESSAIRE')
  const [dateOperation, setDateOperation] = useState('')
  const [taux, setTaux] = useState('')
  const [frais, setFrais] = useState([{ libelle: '', montant_reel: '' }])
  const realisation = useMutation({
    mutationFn: (corps) => realiserPrevision(prevision.id, corps, cle),
    onSuccess: () => { setCle(nouvelleCleIdempotence()); onSuccess() },
  })

  function soumettre(e) {
    e.preventDefault()
    const corps = {
      compte_id: Number(compteId),
      montant_reel: montantReel.trim(),
      devise,
      nature,
      ...(dateOperation ? { date_operation: `${dateOperation}:00Z` } : {}),
      ...(taux.trim() ? { taux: taux.trim() } : {}),
      frais: frais.filter((l) => l.libelle.trim() && l.montant_reel.trim()),
    }
    realisation.mutate(corps)
  }

  return (
    <details className="previsions__sous-formulaire">
      <summary>Réaliser (payer)</summary>
      <form onSubmit={soumettre}>
        <Champ libelle="Compte" obligatoire>
          <select required value={compteId} onChange={(e) => setCompteId(e.target.value)}>
            <option value="" disabled>Choisir un compte</option>
            {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </Champ>
        <Champ libelle="Montant réellement payé" obligatoire>
          <input required inputMode="decimal" value={montantReel} onChange={(e) => setMontantReel(e.target.value)} />
        </Champ>
        <Champ libelle="Devise du paiement" obligatoire>
          <select value={devise} onChange={(e) => setDevise(e.target.value)}>
            <option value="USD">USD</option>
            <option value="CDF">CDF</option>
          </select>
        </Champ>
        <Champ libelle="Nature" obligatoire>
          <select value={nature} onChange={(e) => setNature(e.target.value)}>
            {Object.entries(NATURES_DEPENSE).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Date et heure du paiement">
          <input type="datetime-local" value={dateOperation} onChange={(e) => setDateOperation(e.target.value)} />
        </Champ>
        <Champ libelle="Taux ponctuel (si autre devise)" aide="1 USD = … CDF ; vide = taux courant">
          <input inputMode="decimal" value={taux} onChange={(e) => setTaux(e.target.value)} />
        </Champ>
        <fieldset className="previsions__frais-champs">
          <legend>Frais réels</legend>
          {frais.map((ligne, index) => (
            <div key={index} className="previsions__frais-ligne">
              <Champ libelle="Libellé du frais">
                <input value={ligne.libelle} onChange={(e) => setFrais((actuel) => actuel.map((l, i) => (i === index ? { ...l, libelle: e.target.value } : l)))} />
              </Champ>
              <Champ libelle="Montant réel">
                <input inputMode="decimal" value={ligne.montant_reel} onChange={(e) => setFrais((actuel) => actuel.map((l, i) => (i === index ? { ...l, montant_reel: e.target.value } : l)))} />
              </Champ>
            </div>
          ))}
          <Bouton variante="secondaire" onClick={() => setFrais((actuel) => [...actuel, { libelle: '', montant_reel: '' }])}>
            Ajouter un frais réel
          </Bouton>
        </fieldset>
        {realisation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(realisation.error)}</p>}
        {realisation.isSuccess && <p className="legende" role="status">Paiement enregistré.</p>}
        <Bouton type="submit" disabled={realisation.isPending || !compteId || !montantReel.trim()}>
          {realisation.isPending ? 'Enregistrement…' : 'Confirmer le paiement'}
        </Bouton>
      </form>
    </details>
  )
}

function FormulaireReport({ prevision, onSuccess }) {
  const [dateReport, setDateReport] = useState('')
  const report = useMutation({
    mutationFn: () => reporterPrevision(prevision.id, { date_report: dateReport }),
    onSuccess,
  })
  return (
    <details className="previsions__sous-formulaire">
      <summary>Reporter</summary>
      <form onSubmit={(e) => { e.preventDefault(); report.mutate() }}>
        <Champ libelle="Nouvelle échéance" obligatoire>
          <input required type="date" value={dateReport} onChange={(e) => setDateReport(e.target.value)} />
        </Champ>
        {report.isError && <p className="bandeau-erreur" role="alert">{messageErreur(report.error)}</p>}
        <Bouton type="submit" disabled={report.isPending || !dateReport}>Reporter</Bouton>
      </form>
    </details>
  )
}

function FormulaireAnnulation({ prevision, onSuccess }) {
  const [motif, setMotif] = useState('')
  const [portee, setPortee] = useState('CETTE_OCCURRENCE')
  const annulation = useMutation({
    mutationFn: () => annulerPrevision(prevision.id, {
      ...(motif.trim() ? { motif: motif.trim() } : {}), portee,
    }),
    onSuccess,
  })
  return (
    <details className="previsions__sous-formulaire">
      <summary>Annuler</summary>
      <form onSubmit={(e) => { e.preventDefault(); annulation.mutate() }}>
        <Champ libelle="Motif">
          <input maxLength={500} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </Champ>
        {prevision.recurrence && (
          <Champ libelle="Portée">
            <select value={portee} onChange={(e) => setPortee(e.target.value)}>
              {Object.entries(PORTES_PREVISION).map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          </Champ>
        )}
        {annulation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(annulation.error)}</p>}
        <Bouton variante="danger" type="submit" disabled={annulation.isPending}>
          {portee === 'LES_SUIVANTES' ? 'Annuler et arrêter la récurrence' : 'Annuler cette prévision'}
        </Bouton>
      </form>
    </details>
  )
}
