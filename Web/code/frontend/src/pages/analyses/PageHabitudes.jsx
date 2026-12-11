import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import {
  Badge,
  ListeConstats,
  MontantOuNull,
  TableauComparaison,
} from '../../components/BlocsAnalyse.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_ANALYSES, lireAnalyseHabitudes, lireComparaison } from '../../services/analyses.js'
import { formaterDate, formaterPourcentageServeur, libelle, NATURES_DEPENSE } from '../../utils/libelles.js'
import {
  bornesDuMois,
  bornesDuMoisPrecedent,
  parametresPeriode,
  periodeEquivalentePrecedente,
  PERIODE_PAR_DEFAUT,
} from '../../utils/periodes.js'
import './Analyses.css'

const GROUPES_COMPARAISON = { CATEGORIE: 'Catégorie', NATURE: 'Nature', COMPTE: 'Compte' }
const SEUIL_RE = /^[0-9]+(\.[0-9]{1,4})?$/

function SectionHabitudes() {
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [seuil, setSeuil] = useState('')
  const seuilTexte = seuil.trim()
  const seuilInvalide = seuilTexte !== '' && (!SEUIL_RE.test(seuilTexte) || Number(seuilTexte) <= 0)
  const paramsPeriode = parametresPeriode(periode)
  const pret = paramsPeriode !== null && !seuilInvalide
  const filtres = {
    ...(paramsPeriode || {}),
    ...(seuilTexte ? { seuil_petite_depense: seuilTexte } : {}),
  }
  const requete = useQuery({
    queryKey: CLES_ANALYSES.habitudes(filtres),
    queryFn: () => lireAnalyseHabitudes(filtres),
    enabled: pret,
  })
  const donnees = requete.data

  return (
    <section className="an-bloc" aria-labelledby="habitudes-titre">
      <h2 id="habitudes-titre">Petites dépenses et dépenses répétitives</h2>
      <div className="analyses__filtres">
        <div className="analyses__periode">
          <ChoixPeriode valeur={periode} onChange={setPeriode} />
        </div>
        <Champ
          libelle="Seuil d’une petite dépense"
          aide="Vide : seuil des paramètres, en devise de référence."
          erreur={seuilInvalide ? 'Indiquez un montant décimal positif, par exemple 5.00.' : undefined}
        >
          <input
            type="text"
            inputMode="decimal"
            value={seuil}
            onChange={(e) => setSeuil(e.target.value)}
            placeholder="5.00"
          />
        </Champ>
      </div>
      {periode.periode === 'PERSONNALISEE' && (!periode.debut || !periode.fin) && (
        <p className="legende">Choisissez les deux dates de la période.</p>
      )}
      <EtatRequete requete={requete} chargement={pret ? 'Chargement des habitudes…' : ''} />
      {donnees && (
        <>
          <div className="an-cartes">
            <div className="an-carte">
              <span className="legende">Seuil appliqué</span>
              <Montant {...donnees.seuil_utilise} />
            </div>
            <div className="an-carte">
              <span className="legende">Dépenses nettes de la période</span>
              <MontantOuNull montant={donnees.total_depenses} />
            </div>
            <div className="an-carte">
              <span className="legende">Cumul des petites dépenses</span>
              <MontantOuNull montant={donnees.total_petites_depenses} />
              <span className="legende">
                {donnees.nombre_petites_depenses} dépense(s)
                {donnees.cumul_significatif === true && <> — <Badge ton="hausse">Cumul significatif</Badge></>}
                {donnees.cumul_significatif === false && ' — non significatif'}
              </span>
            </div>
          </div>
          <p className="legende">{donnees.regle_significativite}</p>
          {donnees.non_converties > 0 && (
            <p className="legende" role="status">
              {donnees.non_converties} dépense(s) non convertie(s) faute de taux de change applicable.
            </p>
          )}

          <h3>Petites dépenses par catégorie</h3>
          {donnees.petites_depenses.length === 0 ? (
            <p className="legende">Aucune petite dépense sur cette période.</p>
          ) : (
            <div className="an-table-wrap">
              <table className="an-table">
                <caption>Cumuls de petites dépenses par catégorie</caption>
                <thead>
                  <tr>
                    <th scope="col">Catégorie</th>
                    <th scope="col">Nombre</th>
                    <th scope="col">Total</th>
                    <th scope="col">Part des dépenses</th>
                    <th scope="col">Cumul significatif</th>
                  </tr>
                </thead>
                <tbody>
                  {donnees.petites_depenses.map((groupe) => (
                    <tr key={groupe.categorie_id}>
                      <th scope="row">{groupe.categorie}</th>
                      <td>{groupe.nombre}</td>
                      <td><MontantOuNull montant={groupe.montant_total} /></td>
                      <td>{formaterPourcentageServeur(groupe.pourcentage_total)}</td>
                      <td>
                        {groupe.significatif === true ? <Badge ton="hausse">Oui</Badge>
                          : groupe.significatif === false ? 'Non' : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3>Dépenses répétitives</h3>
          {donnees.depenses_repetitives.length === 0 ? (
            <p className="legende">Aucune dépense répétitive détectée sur cette période.</p>
          ) : (
            <div className="an-table-wrap">
              <table className="an-table">
                <caption>Dépenses répétitives détectées</caption>
                <thead>
                  <tr>
                    <th scope="col">Description</th>
                    <th scope="col">Catégorie</th>
                    <th scope="col">Occurrences</th>
                    <th scope="col">Total</th>
                    <th scope="col">Montant moyen</th>
                    <th scope="col">Écart moyen</th>
                    <th scope="col">Première</th>
                    <th scope="col">Dernière</th>
                  </tr>
                </thead>
                <tbody>
                  {donnees.depenses_repetitives.map((groupe) => (
                    <tr key={`${groupe.categorie_id}-${groupe.description}`}>
                      <th scope="row">{groupe.description}</th>
                      <td>{groupe.categorie}</td>
                      <td>{groupe.nombre}</td>
                      <td><MontantOuNull montant={groupe.montant_total} /></td>
                      <td><MontantOuNull montant={groupe.montant_moyen} /></td>
                      <td>{groupe.ecart_moyen_jours ? `${groupe.ecart_moyen_jours} jours` : '—'}</td>
                      <td>{formaterDate(groupe.premiere_date)}</td>
                      <td>{formaterDate(groupe.derniere_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}

function SectionComparaison() {
  const courante = bornesDuMois('')
  const precedente = bornesDuMoisPrecedent('')
  const [periodeA, setPeriodeA] = useState(precedente)
  const [periodeB, setPeriodeB] = useState(courante)
  const [groupe, setGroupe] = useState('CATEGORIE')
  const datesValides = periodeA.debut && periodeA.fin && periodeB.debut && periodeB.fin
    && periodeA.debut <= periodeA.fin && periodeB.debut <= periodeB.fin
  const filtres = {
    debut_a: periodeA.debut, fin_a: periodeA.fin,
    debut_b: periodeB.debut, fin_b: periodeB.fin, groupe,
  }
  const requete = useQuery({
    queryKey: CLES_ANALYSES.comparaison(filtres),
    queryFn: () => lireComparaison(filtres),
    enabled: datesValides,
  })
  const donnees = requete.data

  const proposerEquivalente = () => {
    const equivalente = periodeEquivalentePrecedente(periodeB.debut, periodeB.fin)
    if (equivalente) setPeriodeA(equivalente)
  }

  return (
    <section className="an-bloc" aria-labelledby="comparaison-titre">
      <h2 id="comparaison-titre">Comparer deux périodes</h2>
      <div className="an-dates">
        <Champ libelle="Référence — début"><input type="date" value={periodeA.debut} onChange={(e) => setPeriodeA({ ...periodeA, debut: e.target.value })} /></Champ>
        <Champ libelle="Référence — fin"><input type="date" value={periodeA.fin} onChange={(e) => setPeriodeA({ ...periodeA, fin: e.target.value })} /></Champ>
        <Champ libelle="Comparée — début"><input type="date" value={periodeB.debut} onChange={(e) => setPeriodeB({ ...periodeB, debut: e.target.value })} /></Champ>
        <Champ libelle="Comparée — fin"><input type="date" value={periodeB.fin} onChange={(e) => setPeriodeB({ ...periodeB, fin: e.target.value })} /></Champ>
        <Champ libelle="Grouper par">
          <select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
            {Object.entries(GROUPES_COMPARAISON).map(([code, texte]) => (
              <option key={code} value={code}>{texte}</option>
            ))}
          </select>
        </Champ>
      </div>
      <div className="an-actions">
        <Bouton variante="secondaire" onClick={proposerEquivalente}>
          Proposer la période équivalente
        </Bouton>
      </div>
      {!datesValides && (
        <p className="legende">Vérifiez les dates des deux périodes (début avant fin).</p>
      )}
      <EtatRequete requete={requete} chargement={datesValides ? 'Chargement de la comparaison…' : ''} />
      {donnees && (
        <>
          <div className="an-cartes">
            <div className="an-carte">
              <span className="legende">Total période de référence</span>
              <MontantOuNull montant={donnees.total_a} />
            </div>
            <div className="an-carte">
              <span className="legende">Total période comparée</span>
              <MontantOuNull montant={donnees.total_b} />
            </div>
            <div className="an-carte">
              <span className="legende">Variation</span>
              <MontantOuNull montant={donnees.variation} />
              <span className="legende">
                {formaterPourcentageServeur(donnees.variation_pct)}
                {' — '}{donnees.nombre_en_hausse} poste(s) en hausse
              </span>
            </div>
          </div>

          <TableauComparaison lignes={donnees.lignes} nature={groupe === 'NATURE'} />

          {donnees.plus_forte_hausse && (
            <p className="an-constat">
              <strong>Plus forte hausse :</strong>{' '}
              {groupe === 'NATURE'
                ? libelle(NATURES_DEPENSE, donnees.plus_forte_hausse.libelle)
                : donnees.plus_forte_hausse.libelle}
              {' — '}<Montant {...donnees.plus_forte_hausse.variation} />
              {donnees.plus_forte_hausse.variation_pct
                ? ` (${formaterPourcentageServeur(donnees.plus_forte_hausse.variation_pct)})` : ''}
            </p>
          )}

          <h3>Réelles, planifiées, non planifiées, prévisionnelles</h3>
          <div className="an-cartes">
            <div className="an-carte">
              <span className="legende">Dépenses réelles</span>
              <MontantOuNull montant={donnees.ventilation.depenses_reelles} />
            </div>
            <div className="an-carte">
              <span className="legende">Dont planifiées</span>
              <MontantOuNull montant={donnees.ventilation.depenses_planifiees} />
            </div>
            <div className="an-carte">
              <span className="legende">Dont non planifiées</span>
              <MontantOuNull
                montant={donnees.ventilation.depenses_non_planifiees}
                indisponible={donnees.ventilation.indicateur_non_planifiees_calcule ? 'Taux manquant' : 'Non calculées'}
              />
            </div>
            <div className="an-carte">
              <span className="legende">Prévisionnelles (restant à payer)</span>
              <MontantOuNull montant={donnees.ventilation.depenses_previsionnelles} />
            </div>
          </div>
          <p className="legende">{donnees.ventilation.justification}</p>

          {donnees.depassements.length > 0 && (
            <>
              <h3>Dépassements de budget</h3>
              <div className="an-table-wrap">
                <table className="an-table">
                  <caption>Dépassements sur la période comparée</caption>
                  <thead>
                    <tr>
                      <th scope="col">Budget</th>
                      <th scope="col">Catégorie</th>
                      <th scope="col">Limite</th>
                      <th scope="col">Dépense</th>
                      <th scope="col">Dépassement</th>
                      <th scope="col">Récurrent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donnees.depassements.map((d, index) => (
                      <tr key={`${d.budget_id}-${d.categorie_id ?? 'global'}-${index}`}>
                        <th scope="row">{d.budget_libelle}</th>
                        <td>{d.categorie ?? 'Global'}</td>
                        <td><Montant {...d.limite} /></td>
                        <td><Montant {...d.depense} /></td>
                        <td><Montant {...d.depassement} /></td>
                        <td>{d.recurrent ? <Badge ton="hausse">Oui</Badge> : 'Non'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}

export default function PageHabitudes() {
  useTitrePage('Habitudes et comparaison')
  return (
    <section className="analyses">
      <div className="entete-page">
        <h1>Habitudes et comparaison</h1>
      </div>
      <SectionHabitudes />
      <SectionComparaison />
    </section>
  )
}
