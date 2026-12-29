import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import { ListeConstats } from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, formaterPourcentageServeur } from '../../utils/libelles.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes.js'
import ComparaisonHabitudes from './ComparaisonHabitudes.jsx'
import './Analyses.css'
import './Habitudes.css'

const SEUIL_RE = /^[0-9]+(?:\.[0-9]{1,4})?$/

function PetitesDepenses({ lignes, incompletes }) {
  if (!lignes.length) return <EtatVide>{incompletes ? 'Aucune petite dépense identifiée parmi les dépenses converties.' : 'Aucune petite dépense sur cette période.'}</EtatVide>
  return (
    <div className="habitudes__registre habitudes__registre--categorie">
      <Tableau titre="Cumuls de petites dépenses par catégorie">
        <thead><tr>
          <th scope="col">Catégorie</th>
          <th scope="col">Nombre</th>
          <th scope="col" className="montant-cellule">Total</th>
          <th scope="col">Part des dépenses</th>
          <th scope="col">Cumul significatif</th>
        </tr></thead>
        <tbody>
          {lignes.map(ligne => (
            <tr key={ligne.categorie_id}>
              <th scope="row">{ligne.categorie}</th>
              <td>{ligne.nombre}</td>
              <td className="montant-cellule"><MontantOuNull montant={ligne.montant_total} /></td>
              <td>{ligne.pourcentage_total == null ? 'Indisponible' : formaterPourcentageServeur(ligne.pourcentage_total)}</td>
              <td>{ligne.significatif === true ? <Badge ton="info">Oui</Badge> : ligne.significatif === false ? 'Non' : 'Indéterminé'}</td>
            </tr>
          ))}
        </tbody>
      </Tableau>
    </div>
  )
}

function DepensesRepetitives({ lignes }) {
  if (!lignes.length) return <EtatVide>Aucune dépense répétitive détectée sur cette période.</EtatVide>
  return (
    <div className="habitudes__registre habitudes__registre--large">
      <Tableau titre="Dépenses répétitives détectées">
        <thead><tr>
          <th scope="col">Description</th>
          <th scope="col">Catégorie</th>
          <th scope="col">Occurrences</th>
          <th scope="col" className="montant-cellule">Total</th>
          <th scope="col" className="montant-cellule">Moyenne</th>
          <th scope="col">Écart moyen</th>
          <th scope="col">Première</th>
          <th scope="col">Dernière</th>
        </tr></thead>
        <tbody>
          {lignes.map(ligne => (
            <tr key={`${ligne.categorie_id}-${ligne.description}`}>
              <th scope="row">{ligne.description}</th>
              <td>{ligne.categorie}</td>
              <td>{ligne.nombre}</td>
              <td className="montant-cellule"><MontantOuNull montant={ligne.montant_total} /></td>
              <td className="montant-cellule"><MontantOuNull montant={ligne.montant_moyen} /></td>
              <td>{ligne.ecart_moyen_jours == null ? 'Indisponible' : `${ligne.ecart_moyen_jours.replace('.', ',')} j`}</td>
              <td><time dateTime={ligne.premiere_date}>{formaterDate(ligne.premiere_date)}</time></td>
              <td><time dateTime={ligne.derniere_date}>{formaterDate(ligne.derniere_date)}</time></td>
            </tr>
          ))}
        </tbody>
      </Tableau>
    </div>
  )
}

function ResultatsHabitudes({ donnees }) {
  const { periode, seuil_utilise: seuil, nombre_petites_depenses: nombre, non_converties: incompletes } = donnees
  return (
    <>
      <p className="legende">
        Du <time dateTime={periode.debut}>{formaterDate(periode.debut)}</time> au <time dateTime={periode.fin}>{formaterDate(periode.fin)}</time> · {seuil.devise}
      </p>
      <div className="habitudes__indicateurs">
        <Carte className="habitudes__indicateur">
          <h3>Seuil appliqué</h3>
          <Montant {...seuil} />
        </Carte>
        <Carte className="habitudes__indicateur">
          <h3>Dépenses nettes de la période</h3>
          <MontantOuNull montant={donnees.total_depenses} />
        </Carte>
        <Carte className="habitudes__indicateur">
          <h3>Cumul des petites dépenses</h3>
          <MontantOuNull montant={donnees.total_petites_depenses} />
          <p className="legende">{nombre} dépense{nombre === 1 ? '' : 's'} retenue{nombre === 1 ? '' : 's'}</p>
          <div>
            <Badge ton={donnees.cumul_significatif === true ? 'info' : 'neutre'}>
              {donnees.cumul_significatif === true ? 'Cumul significatif'
                : donnees.cumul_significatif === false ? 'Cumul non significatif' : 'Significativité indéterminée'}
            </Badge>
          </div>
        </Carte>
      </div>
      <p className="legende">{donnees.regle_significativite}</p>
      {incompletes > 0 && (
        <Alerte ton="attention">
          {incompletes === 1 ? '1 dépense non convertie' : `${incompletes} dépenses non converties`} faute de taux de change applicable.
        </Alerte>
      )}
      {(donnees.petites_depenses.length > 0 || donnees.depenses_repetitives.length > 0) && (
        <p className="legende habitudes__aide-registre">Les registres défilent horizontalement sur les écrans étroits.</p>
      )}
      <PetitesDepenses lignes={donnees.petites_depenses} incompletes={incompletes} />
      <DepensesRepetitives lignes={donnees.depenses_repetitives} />
      <ListeConstats constats={donnees.constats} />
    </>
  )
}

function SectionHabitudes({ requete, filtresAppliques, surAppliquer }) {
  const titre = useId()
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [seuil, setSeuil] = useState('')
  const seuilTexte = seuil.trim().replace(',', '.')
  const erreurSeuil = seuilTexte !== '' && (!SEUIL_RE.test(seuilTexte) || !/[1-9]/.test(seuilTexte))
    ? 'Indiquez un montant décimal positif, par exemple 5.00.'
    : undefined
  const erreurPeriode = verifierPeriode(periode)
  const datesCompletes = Boolean(periode.debut && periode.fin)
  const filtres = { ...parametresPeriode(periode), ...(seuilTexte ? { seuil_petite_depense: seuilTexte } : {}) }
  const modifie = JSON.stringify(filtres) !== JSON.stringify(filtresAppliques)
  const possible = modifie && !erreurSeuil && !erreurPeriode

  return (
    <section className="habitudes__section" aria-labelledby={titre}>
      <h2 id={titre}>Petites dépenses et dépenses répétitives</h2>
      <form className="habitudes__formulaire" onSubmit={e => {
        e.preventDefault()
        if (possible) surAppliquer(filtres)
      }}>
        <fieldset className="habitudes__filtres">
          <legend>Filtres des habitudes</legend>
          <ChoixPeriode valeur={periode} onChange={setPeriode}
            erreurs={erreurPeriode && datesCompletes ? { fin: erreurPeriode } : undefined} />
          <Champ libelle="Seuil d’une petite dépense"
            aide={`Devise de référence${requete.data ? ` · ${requete.data.seuil_utilise.devise}` : ''}. Laisser vide pour utiliser le seuil des paramètres.`}
            erreur={erreurSeuil}>
            <input inputMode="decimal" value={seuil} onChange={e => setSeuil(e.target.value)} />
          </Champ>
          {erreurPeriode && !datesCompletes && <p className="legende" role="status">{erreurPeriode}</p>}
        </fieldset>
        <Bouton type="submit" disabled={!possible}>Appliquer les filtres</Bouton>
      </form>
      <EtatRequete requete={requete} chargement="Chargement des habitudes…" />
      {requete.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Les derniers résultats de ces filtres restent affichés.</Alerte>}
      {requete.data && <ResultatsHabitudes donnees={requete.data} />}
    </section>
  )
}

export default function Habitudes({ habitudes, comparaison }) {
  return (
    <section className="habitudes">
      <header className="entete-page habitudes__entete">
        <div>
          <Link className="bouton bouton--lien" to="/analyses">Retour aux analyses</Link>
          <h1>Habitudes et comparaison</h1>
        </div>
        <a className="bouton bouton--lien" href="#comparaison-habitudes">Aller à la comparaison</a>
      </header>
      <SectionHabitudes {...habitudes} />
      <ComparaisonHabitudes {...comparaison} />
    </section>
  )
}
