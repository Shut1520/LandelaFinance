import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import { ListeConstats, TableauComparaison, TableauRepartition } from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterPourcentageServeur } from '../../utils/libelles.js'
import '../analyses/Analyses.css'
import './SyntheseAnnuelle.css'

const NOMS_MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]
const INDICATEURS = [
  ['revenus', 'Revenus'], ['depenses', 'Dépenses nettes'],
  ['epargne', 'Épargne nette'], ['solde', 'Solde'],
]

function taux(valeur) {
  return valeur == null ? 'Indisponible' : formaterPourcentageServeur(valeur)
}

function RegistreMensuel({ lignes, annee }) {
  return (
    <Tableau titre="Revenus, dépenses, épargne et solde de chaque mois">
      <thead>
        <tr>
          <th scope="col">Mois</th>
          {INDICATEURS.map(([cle, titre]) => <th key={cle} scope="col" className="montant-cellule">{titre}</th>)}
          <th scope="col">Taux d’épargne</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map(ligne => (
          <tr key={ligne.mois}>
            <th scope="row">
              <time dateTime={ligne.mois}>{NOMS_MOIS[Number(ligne.mois.slice(-2)) - 1]} {annee}</time>
            </th>
            {INDICATEURS.map(([cle]) => (
              <td key={cle} className="montant-cellule"><MontantOuNull montant={ligne[cle]} /></td>
            ))}
            <td>{taux(ligne.taux_epargne)}</td>
          </tr>
        ))}
      </tbody>
    </Tableau>
  )
}

function ComparaisonAnnuelle({ annee, comparaison }) {
  if (annee === 1) return <EtatVide>Aucune année précédente à comparer.</EtatVide>
  return (
    <>
      <p className="legende">La variation correspond à B moins A. Le pourcentage utilise A comme référence.</p>
      <Tableau titre="Variation des totaux annuels">
        <thead>
          <tr>
            <th scope="col">Indicateur</th>
            <th scope="col" className="montant-cellule">A · {Number(comparaison.periode_a.debut.slice(0, 4))}</th>
            <th scope="col" className="montant-cellule">B · {Number(comparaison.periode_b.debut.slice(0, 4))}</th>
            <th scope="col" className="montant-cellule">Variation</th>
            <th scope="col" className="montant-cellule">Variation %</th>
          </tr>
        </thead>
        <tbody>
          {INDICATEURS.slice(0, 3).map(([cle, titre]) => {
            const base = comparaison[cle + '_a']
            const variation = comparaison['variation_' + cle]
            const part = comparaison['variation_' + cle + '_pct']
            return (
              <tr key={cle}>
                <th scope="row">{titre}</th>
                <td className="montant-cellule"><MontantOuNull montant={base} /></td>
                <td className="montant-cellule"><MontantOuNull montant={comparaison[cle + '_b']} /></td>
                <td className="montant-cellule">{variation ? <Montant {...variation} signe /> : 'Indisponible'}</td>
                <td className="montant-cellule">{part == null && base && Number(base.montant) === 0 ? 'Base nulle' : taux(part)}</td>
              </tr>
            )
          })}
        </tbody>
      </Tableau>
      {comparaison.lignes.length > 0 && <TableauComparaison lignes={comparaison.lignes} />}
    </>
  )
}

export default function SyntheseAnnuelle({ anneeTexte, valide, requete, exportation, surAnnee, surExporter }) {
  const annee = Number(anneeTexte)
  const donnees = valide && requete.data?.annee === annee ? requete.data : undefined

  return (
    <section className="synthese-annuelle">
      <header className="entete-page synthese-annuelle__ligne">
        <h1>Synthèse annuelle</h1>
        <nav aria-label="Périodicité du rapport" className="synthese-annuelle__ligne">
          <Link className="bouton bouton--lien" to="/rapports/mensuel">Mensuel</Link>
          <Link className="bouton bouton--secondaire" to="/rapports/annuel" aria-current="page">Synthèse annuelle</Link>
        </nav>
      </header>

      <Carte balise="section" className="synthese-annuelle__commandes" aria-label="Année et exports">
        <Champ libelle="Année" aide="Synthèse de l’année civile choisie." erreur={!valide ? 'Indiquez une année entre 1 et 9999.' : undefined}>
          <input type="number" min="1" max="9999" step="1" value={anneeTexte}
            disabled={Boolean(exportation.format)} onChange={e => surAnnee(e.target.value)} />
        </Champ>
        <div className="synthese-annuelle__ligne">
          {[['PDF', 'Exporter en PDF'], ['XLSX', 'Exporter en Excel (XLSX)']].map(([format, libelle]) => (
            <Bouton key={format} variante="secondaire" disabled={!donnees || Boolean(exportation.format)}
              enCours={exportation.format === format} onClick={() => surExporter(format)}>
              {exportation.format === format ? 'Export ' + format + ' en cours…' : libelle}
            </Bouton>
          ))}
        </div>
        {exportation.erreur && <Alerte ton="danger">{exportation.erreur}</Alerte>}
        {exportation.succes && <Alerte ton="succes">Export {exportation.succes} transmis au navigateur.</Alerte>}
      </Carte>

      {valide && <EtatRequete requete={requete} chargement="Chargement de la synthèse annuelle…" />}
      {donnees && requete.isRefetchError && (
        <Alerte ton="attention">L’actualisation a échoué. La dernière synthèse de cette année reste affichée.</Alerte>
      )}
      {donnees && (
        <>
          <section className="synthese-annuelle__bloc" aria-labelledby="synthese-resume">
            <h2 id="synthese-resume">Résumé de l’année {donnees.annee}</h2>
            <div className="synthese-annuelle__indicateurs">
              {INDICATEURS.map(([cle, titre]) => (
                <Carte key={cle}>
                  <h3>{cle === 'solde' ? 'Solde annuel' : titre}</h3>
                  <MontantOuNull montant={donnees.totaux[cle]} />
                </Carte>
              ))}
              <Carte><h3>Taux d’épargne annuel</h3><span>{taux(donnees.totaux.taux_epargne)}</span></Carte>
            </div>
          </section>
          <section className="synthese-annuelle__bloc synthese-annuelle__registre" aria-labelledby="synthese-mois-titre">
            <h2 id="synthese-mois-titre">Mois par mois</h2>
            <RegistreMensuel lignes={donnees.mois} annee={donnees.annee} />
          </section>
          <section className="synthese-annuelle__bloc" aria-labelledby="synthese-repartition-titre">
            <h2 id="synthese-repartition-titre">Répartition annuelle</h2>
            {donnees.depenses_par_categorie.length === 0 && donnees.depenses_par_nature.length === 0
              ? <EtatVide>Aucune dépense à répartir sur cette année.</EtatVide>
              : (
                <div className="synthese-annuelle__repartition">
                  <TableauRepartition lignes={donnees.depenses_par_categorie} caption="Dépenses annuelles par catégorie" />
                  <TableauRepartition lignes={donnees.depenses_par_nature} nature caption="Dépenses annuelles par nature" />
                </div>
              )}
          </section>
          <section className="synthese-annuelle__bloc synthese-annuelle__registre" aria-labelledby="synthese-comparaison-titre">
            <h2 id="synthese-comparaison-titre">Comparaison avec l’année précédente</h2>
            <ComparaisonAnnuelle annee={donnees.annee} comparaison={donnees.comparaison} />
          </section>
          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}
