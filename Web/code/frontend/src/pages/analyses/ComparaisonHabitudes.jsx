import Alerte from '../../components/Alerte.jsx'
import { BlocBudgets, ListeConstats, TableauComparaison } from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { MontantOuNull } from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, formaterPourcentageServeur } from '../../utils/libelles.js'
import { periodeEquivalentePrecedente, verifierPeriode } from '../../utils/periodes.js'

const GROUPES = { CATEGORIE: 'Catégorie', NATURE: 'Nature', COMPTE: 'Compte' }

function ChampsPeriode({ lettre, nom, periode, surPeriode, erreur }) {
  return (
    <fieldset className="habitudes__periode">
      <legend>Période {lettre} · {nom}</legend>
      <Champ libelle={`${nom} — début`} obligatoire>
        <input type="date" required value={periode.debut} onChange={e => surPeriode({ ...periode, debut: e.target.value })} />
      </Champ>
      <Champ libelle={`${nom} — fin`} obligatoire erreur={erreur || undefined}>
        <input type="date" required min={periode.debut || undefined} value={periode.fin} onChange={e => surPeriode({ ...periode, fin: e.target.value })} />
      </Champ>
    </fieldset>
  )
}

function TotalPeriode({ nom, periode, montant }) {
  return (
    <Carte className="habitudes__indicateur">
      <h3>{nom}</h3>
      <p className="legende">
        Du <time dateTime={periode.debut}>{formaterDate(periode.debut)}</time> au <time dateTime={periode.fin}>{formaterDate(periode.fin)}</time>
      </p>
      <MontantOuNull montant={montant} />
    </Carte>
  )
}

function Ventilation({ donnees }) {
  const postes = [
    ['Dépenses réelles', donnees.depenses_reelles],
    ['Dont planifiées', donnees.depenses_planifiees],
    ['Dont non planifiées', donnees.depenses_non_planifiees, donnees.indicateur_non_planifiees_calcule ? 'Taux manquant' : 'Non calculées'],
    ['Prévisionnelles (restant à payer)', donnees.depenses_previsionnelles],
  ]
  return (
    <div className="habitudes__ventilation">
      <Tableau titre="Réelles, planifiées, non planifiées, prévisionnelles">
        <thead><tr><th scope="col">Dépenses de la période B</th><th scope="col" className="montant-cellule">Montant</th></tr></thead>
        <tbody>
          {postes.map(([nom, montant, indisponible]) => (
            <tr key={nom}>
              <th scope="row">{nom}</th>
              <td className="montant-cellule"><MontantOuNull montant={montant} indisponible={indisponible} /></td>
            </tr>
          ))}
        </tbody>
      </Tableau>
      <p className="legende">{donnees.justification}</p>
    </div>
  )
}

function ResultatsComparaison({ donnees }) {
  const { total_a: totalA, total_b: totalB, variation, variation_pct: part, nombre_en_hausse: hausses } = donnees
  const referenceNulle = totalA && Number(totalA.montant) === 0
  const incomplet = totalA == null || totalB == null || donnees.lignes.some(ligne => ligne.classe === 'INDETERMINE')
  return (
    <>
      <p className="legende">Regroupement · {GROUPES[donnees.groupe]}</p>
      <div className="habitudes__indicateurs">
        <TotalPeriode nom="Total période A" periode={donnees.periode_a} montant={totalA} />
        <TotalPeriode nom="Total période B" periode={donnees.periode_b} montant={totalB} />
        <Carte className="habitudes__indicateur">
          <h3>Variation de A à B</h3>
          <MontantOuNull montant={variation} />
          <p className="legende">
            {part != null ? formaterPourcentageServeur(part)
              : referenceNulle ? 'Pourcentage indisponible avec une référence à zéro.' : 'Pourcentage indisponible pour ces périodes.'}
          </p>
          <p className="legende">{hausses} poste{hausses === 1 ? '' : 's'} en hausse</p>
        </Carte>
      </div>
      {incomplet && <Alerte ton="attention">Un taux de change manque pour une partie de la comparaison.</Alerte>}
      {donnees.lignes.length > 0 ? (
        <>
          <p className="legende">La variation correspond à B moins A. Le pourcentage rapporte cette différence au montant de A.</p>
          <p className="legende habitudes__aide-registre">Les registres défilent horizontalement sur les écrans étroits.</p>
          <div className="habitudes__registre habitudes__registre--large">
            <TableauComparaison lignes={donnees.lignes} nature={donnees.groupe === 'NATURE'} />
          </div>
        </>
      ) : <EtatVide>Aucune dépense à comparer sur ces périodes.</EtatVide>}
      <Ventilation donnees={donnees.ventilation} />
      {donnees.depassements.length > 0 && (
        <div className="habitudes__registre habitudes__registre--budgets">
          <BlocBudgets depassements={donnees.depassements} />
        </div>
      )}
      <ListeConstats constats={donnees.constats} />
    </>
  )
}

export default function ComparaisonHabitudes({ requete, periodeA, periodeB, groupe, surPeriodeA, surPeriodeB, surGroupe }) {
  const erreurA = verifierPeriode({ ...periodeA, periode: 'PERSONNALISEE' })
  const erreurB = verifierPeriode({ ...periodeB, periode: 'PERSONNALISEE' })
  const valide = !erreurA && !erreurB
  const equivalente = !erreurB && periodeEquivalentePrecedente(periodeB.debut, periodeB.fin)

  return (
    <section id="comparaison-habitudes" className="habitudes__section" aria-labelledby="comparaison-habitudes-titre">
      <h2 id="comparaison-habitudes-titre">Comparer deux périodes</h2>
      <div className="habitudes__dates">
        <ChampsPeriode lettre="A" nom="Référence" periode={periodeA} erreur={erreurA} surPeriode={surPeriodeA} />
        <ChampsPeriode lettre="B" nom="Comparée" periode={periodeB} erreur={erreurB} surPeriode={surPeriodeB} />
      </div>
      <div className="habitudes__options-comparaison">
        <Champ libelle="Grouper par">
          <select value={groupe} onChange={e => surGroupe(e.target.value)}>
            {Object.entries(GROUPES).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
          </select>
        </Champ>
        <Bouton variante="secondaire" disabled={!equivalente} onClick={() => surPeriodeA(equivalente)}>
          Proposer la période équivalente
        </Bouton>
      </div>
      <p className="legende">La proposition place en A une période de même durée que B, juste avant celle-ci.</p>
      {valide && (
        <>
          <EtatRequete requete={requete} chargement="Chargement de la comparaison…" />
          {requete.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. La dernière comparaison reste affichée.</Alerte>}
          {requete.data && <ResultatsComparaison donnees={requete.data} />}
        </>
      )}
    </section>
  )
}
