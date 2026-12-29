import { useId } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, formaterPourcentageServeur, libelle, NATURES_DEPENSE } from '../../utils/libelles.js'
import { verifierPeriode } from '../../utils/periodes.js'
import './AnalyseDepenses.css'

const GROUPES = { CATEGORIE: 'Catégorie', NATURE: 'Nature', COMPTE: 'Compte', MOIS: 'Mois' }
const formatMois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function libellePoste(ligne, groupe) {
  const texte = ligne.libelle || ligne.categorie || ligne.periode || 'Sans libellé'
  if (groupe === 'NATURE') return libelle(NATURES_DEPENSE, texte)
  if (groupe === 'MOIS' && /^\d{4}-(0[1-9]|1[0-2])$/.test(texte)) return formatMois.format(new Date(`${texte}-01T00:00:00Z`))
  return texte
}

function partDuTotal(ligne, total) {
  if (!ligne.montant || !total || ligne.montant.devise !== total.devise || !(Number(total.montant) > 0)) return null
  if (ligne.pourcentage !== undefined) {
    const valeur = Number(ligne.pourcentage)
    return ligne.pourcentage?.trim() && Number.isFinite(valeur)
      ? { valeur, texte: formaterPourcentageServeur(ligne.pourcentage) }
      : null
  }

  // Anciennes réponses sans champ pourcentage.
  const ratio = Number(ligne.montant.montant) / Number(total.montant) * 100
  if (!Number.isFinite(ratio)) return null
  return { valeur: ratio, texte: `${ratio.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` }
}

function Ventilation({ postes, total }) {
  const partsHorsEchelle = postes.some(({ part }) => part && (part.valeur < 0 || part.valeur > 100))
  const comparables = postes.every(({ part }) => part !== null) && !partsHorsEchelle
  return (
    <Carte balise="section" className="analyse-depenses__carte" aria-labelledby="ventilation-depenses">
      <h3 id="ventilation-depenses">{comparables && postes.length > 3 ? 'Principaux postes' : 'Ventilation'}</h3>
      {comparables ? (
        <ul className="analyse-depenses__barres" role="list">
          {postes.slice(0, 3).map(({ cle, texte, part }, index) => (
            <li key={cle}>
              {index === 0 && <span className="legende">Poste le plus élevé</span>}
              <div><strong>{texte}</strong><span>{part.texte}</span></div>
              <div className="analyse-depenses__barre" aria-hidden="true">
                <span style={{ inlineSize: `${part.valeur}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="legende">
          {partsHorsEchelle
            ? 'Certaines parts sortent de l’échelle de 0 à 100 %. Le registre affiche leurs valeurs exactes.'
            : total && Number(total.montant) <= 0
              ? 'Les parts sont indisponibles lorsque le total est nul ou négatif.'
              : 'La ventilation graphique nécessite des parts disponibles pour tous les postes.'}
        </p>
      )}
    </Carte>
  )
}

function Resultats({ donnees, groupe, net }) {
  const { periode, lignes, total } = donnees
  const titre = useId()
  const manqueTaux = total === null && lignes.length > 0
  const postes = lignes.map((ligne, index) => ({
    cle: `${ligne.categorie_id ?? ligne.libelle ?? ligne.periode ?? ligne.categorie}-${index}`,
    texte: libellePoste(ligne, groupe),
    montant: ligne.montant,
    part: partDuTotal(ligne, total),
  }))
  return (
    <section className="analyse-depenses__resultats" aria-labelledby={titre}>
      <header>
        <h2 id={titre}>Résultats</h2>
        <p className="legende analyse-depenses__contexte">
          <span>Du <time dateTime={periode.debut}>{formaterDate(periode.debut)}</time> au <time dateTime={periode.fin}>{formaterDate(periode.fin)}</time></span>
          <span>{GROUPES[groupe]}</span>
          <span>{net ? 'Dépenses nettes' : 'Dépenses brutes'}</span>
        </p>
      </header>
      {manqueTaux && (
        <Alerte ton="attention">Le taux USD/CDF manque pour convertir certaines dépenses.</Alerte>
      )}
      {(total || postes.length > 0) && (
        <div className="analyse-depenses__synthese">
          <Carte balise="section" className="analyse-depenses__carte" aria-labelledby="total-analyse-depenses">
            <h3 id="total-analyse-depenses">Total des dépenses</h3>
            {total ? <Montant {...total} taille="grande" /> : <span>Taux manquant</span>}
            <p className="legende">{net ? 'Remboursements déduits' : 'Avant déduction des remboursements'}</p>
          </Carte>
          {postes.length > 0 && <Ventilation postes={postes} total={total} />}
        </div>
      )}
      {postes.length === 0 ? <EtatVide>Aucune dépense sur cette période.</EtatVide> : (
        <Tableau titre="Détail des dépenses">
          <thead>
            <tr>
              <th scope="col">{GROUPES[groupe]}</th>
              <th scope="col" className="montant-cellule">Montant</th>
              <th scope="col" className="montant-cellule">Part</th>
            </tr>
          </thead>
          <tbody>
            {postes.map(poste => (
              <tr key={poste.cle}>
                <th scope="row">{poste.texte}</th>
                <td className="montant-cellule"><MontantOuNull montant={poste.montant} /></td>
                <td className="montant-cellule">{poste.part ? `${poste.part.texte} du total` : <span className="legende">Indisponible</span>}</td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}
    </section>
  )
}

export default function Analyses({ analyse, periode, groupe, net, surPeriode, surGroupe, surNet }) {
  const erreur = verifierPeriode(periode)
  const datesCompletes = Boolean(periode.debut && periode.fin)
  return (
    <section className="analyse-depenses">
      <header className="entete-page analyse-depenses__entete">
        <h1>Analyses</h1>
        <Link className="bouton bouton--secondaire" to="/analyses/habitudes">Habitudes et comparaison</Link>
      </header>
      <fieldset className="analyse-depenses__filtres">
        <legend>Filtrer les dépenses</legend>
        <ChoixPeriode valeur={periode} onChange={surPeriode} erreurs={erreur && datesCompletes ? { fin: erreur } : undefined} />
        <div className="analyse-depenses__options">
          <Champ libelle="Grouper par">
            <select value={groupe} onChange={e => surGroupe(e.target.value)}>
              {Object.entries(GROUPES).map(([code, texte]) => <option key={code} value={code}>{texte}</option>)}
            </select>
          </Champ>
          <label className="analyse-depenses__case">
            <input type="checkbox" checked={net} onChange={e => surNet(e.target.checked)} />
            <span>Déduire les remboursements</span>
          </label>
        </div>
        {erreur && !datesCompletes && <p className="legende" role="status">{erreur}</p>}
      </fieldset>

      {!erreur && (
        <>
          <EtatRequete requete={analyse} chargement="Chargement de l’analyse…" />
          {analyse.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Les derniers résultats de cette sélection restent affichés.</Alerte>}
          {analyse.data && <Resultats donnees={analyse.data} groupe={groupe} net={net} />}
        </>
      )}
    </section>
  )
}
