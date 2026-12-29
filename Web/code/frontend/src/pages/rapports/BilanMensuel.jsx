import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import { BlocBudgets, ListeConstats, TableauComparaison, TableauRepartition } from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, formaterPourcentageServeur } from '../../utils/libelles.js'
import '../analyses/Analyses.css'
import './BilanMensuel.css'

const moisFrancais = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function Plage({ periode }) {
  return <>Du <time dateTime={periode.debut}>{formaterDate(periode.debut)}</time> au <time dateTime={periode.fin}>{formaterDate(periode.fin)}</time></>
}

function Comparaison({ donnees }) {
  const lignes = [
    ['Revenus', donnees.revenus_a, donnees.revenus_b, donnees.variation_revenus, donnees.variation_revenus_pct],
    ['Dépenses nettes', donnees.depenses_a, donnees.depenses_b, donnees.variation_depenses, donnees.variation_depenses_pct],
    ['Épargne nette', donnees.epargne_a, donnees.epargne_b, donnees.variation_epargne, donnees.variation_epargne_pct],
  ]
  return (
    <section className="bilan-mensuel__bloc" aria-labelledby="bilan-comparaison-titre">
      <h2 id="bilan-comparaison-titre">Comparaison avec le mois précédent</h2>
      <p className="legende">Référence A · <Plage periode={donnees.periode_a} /></p>
      <p className="legende">Mois B · <Plage periode={donnees.periode_b} /></p>
      <p className="legende">La variation correspond à B moins A. Le pourcentage utilise A comme référence.</p>
      <Tableau titre="Variation des totaux">
        <thead><tr>
          <th scope="col">Indicateur</th>
          <th scope="col" className="montant-cellule">Référence A</th>
          <th scope="col" className="montant-cellule">Mois B</th>
          <th scope="col" className="montant-cellule">Variation</th>
          <th scope="col" className="montant-cellule">Variation %</th>
        </tr></thead>
        <tbody>{lignes.map(([nom, avant, apres, variation, part]) => (
          <tr key={nom}>
            <th scope="row">{nom}</th>
            <td className="montant-cellule"><MontantOuNull montant={avant} /></td>
            <td className="montant-cellule"><MontantOuNull montant={apres} /></td>
            <td className="montant-cellule">{variation ? <Montant {...variation} signe /> : <span className="legende">Indisponible</span>}</td>
            <td className="montant-cellule">{part != null ? formaterPourcentageServeur(part)
              : avant && Number(avant.montant) === 0 ? 'Base nulle' : 'Indisponible'}</td>
          </tr>
        ))}</tbody>
      </Tableau>
      {donnees.lignes.length > 0 && <TableauComparaison lignes={donnees.lignes} />}
    </section>
  )
}

export default function BilanMensuel({ mois, valide, requete, surMois, exportation, surExporter }) {
  const donnees = valide ? requete.data : undefined
  const peutExporter = Boolean(donnees && donnees.mois === mois && !exportation.format)
  return (
    <section className="bilan-mensuel">
      <header className="entete-page bilan-mensuel__ligne">
        <h1>Bilan mensuel</h1>
        <nav aria-label="Périodicité du rapport" className="bilan-mensuel__ligne">
          <Link className="bouton bouton--secondaire" to="/rapports/mensuel" aria-current="page">Mensuel</Link>
          <Link className="bouton bouton--lien" to="/rapports/annuel">Synthèse annuelle</Link>
        </nav>
      </header>
      <Carte balise="section" className="bilan-mensuel__commandes" aria-label="Mois et exports">
        <Champ libelle="Mois" erreur={!valide ? 'Choisissez un mois au format AAAA-MM.' : undefined}>
          <input type="month" value={mois} disabled={Boolean(exportation.format)} onChange={e => surMois(e.target.value)} />
        </Champ>
        <div className="bilan-mensuel__ligne">
          <Bouton variante="secondaire" disabled={!peutExporter} enCours={exportation.format === 'PDF'} onClick={() => surExporter('PDF')}>
            {exportation.format === 'PDF' ? 'Export PDF en cours…' : 'Exporter en PDF'}
          </Bouton>
          <Bouton variante="secondaire" disabled={!peutExporter} enCours={exportation.format === 'XLSX'} onClick={() => surExporter('XLSX')}>
            {exportation.format === 'XLSX' ? 'Export XLSX en cours…' : 'Exporter en Excel (XLSX)'}
          </Bouton>
        </div>
        {exportation.erreur && <Alerte ton="danger">{exportation.erreur}</Alerte>}
        {exportation.succes && <Alerte ton="succes">Export {exportation.succes} transmis au navigateur.</Alerte>}
      </Carte>
      {valide && <EtatRequete requete={requete} chargement="Chargement du bilan mensuel…" />}
      {donnees && requete.isRefetchError && <Alerte ton="attention">L’actualisation a échoué. Le dernier bilan du mois reste affiché.</Alerte>}
      {donnees && (
        <>
          <section className="bilan-mensuel__bloc" aria-labelledby="bilan-resume">
            <h2 id="bilan-resume">Résumé de {moisFrancais.format(new Date(`${donnees.mois}-01T00:00:00Z`))}</h2>
            <p className="legende"><Plage periode={donnees.periode} /></p>
            <div className="bilan-mensuel__indicateurs">
              {[
                ['Revenus', donnees.revenus], ['Dépenses nettes', donnees.depenses],
                ['Épargne nette', donnees.epargne], ['Solde du mois', donnees.solde],
              ].map(([titre, montant]) => <Carte key={titre}><h3>{titre}</h3><MontantOuNull montant={montant} /></Carte>)}
              <Carte><h3>Taux d’épargne</h3><span>{donnees.taux_epargne == null ? 'Indisponible' : formaterPourcentageServeur(donnees.taux_epargne)}</span></Carte>
            </div>
          </section>
          <section className="bilan-mensuel__bloc" aria-labelledby="bilan-categories-titre">
            <h2 id="bilan-categories-titre">Répartition des dépenses</h2>
            <div className="bilan-mensuel__repartition">
              <div><TableauRepartition lignes={donnees.depenses_par_categorie} caption="Dépenses par catégorie" /></div>
              <div><TableauRepartition lignes={donnees.depenses_par_nature} nature caption="Dépenses par nature" /></div>
            </div>
          </section>
          <section className="bilan-mensuel__bloc bilan-mensuel__budgets" aria-labelledby="bilan-budgets-titre">
            <h2 id="bilan-budgets-titre">Budgets et dépassements</h2>
            {donnees.budgets.length === 0 && donnees.depassements.length === 0
              ? <EtatVide>Aucun budget applicable à ce mois.</EtatVide>
              : <BlocBudgets budgets={donnees.budgets} depassements={donnees.depassements} />}
          </section>
          <Comparaison donnees={donnees.comparaison} />
          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}
