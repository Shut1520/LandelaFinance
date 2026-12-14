import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  BlocBudgets,
  BlocComparaisonTotaux,
  ListeConstats,
  MontantOuNull,
  TableauRepartition,
} from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_RAPPORTS, lireRapportMensuel, telechargerRapportMensuel } from '../../services/rapports.js'
import { formaterDate, formaterPourcentageServeur, messageErreur } from '../../utils/libelles.js'
import { moisCourant } from '../../utils/periodes.js'
import '../analyses/Analyses.css'

export default function PageRapportMensuel() {
  useTitrePage('Bilan mensuel')
  const [mois, setMois] = useState(moisCourant())
  const valide = /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(mois)
  const requete = useQuery({
    queryKey: CLES_RAPPORTS.mensuel(mois),
    queryFn: () => lireRapportMensuel(mois),
    enabled: valide,
  })
  const donnees = requete.data
  const [erreurExport, setErreurExport] = useState('')
  const [formatEnCours, setFormatEnCours] = useState('')

  const exporter = async (format) => {
    setErreurExport('')
    setFormatEnCours(format)
    try {
      await telechargerRapportMensuel(mois, format)
    } catch (e) {
      setErreurExport(messageErreur(e))
    } finally {
      setFormatEnCours('')
    }
  }

  return (
    <section className="analyses">
      <div className="entete-page">
        <h1>Bilan mensuel</h1>
      </div>
      <div className="analyses__filtres">
        <Champ libelle="Mois" aide="Bilan du mois civil choisi.">
          <input type="month" value={mois} onChange={(e) => setMois(e.target.value)} />
        </Champ>
      </div>
      {!valide && <p className="legende">Choisissez un mois au format AAAA-MM.</p>}
      <EtatRequete requete={requete} chargement={valide ? 'Chargement du bilan mensuel…' : ''} />
      {donnees && (
        <>
          <div className="an-actions">
            <Bouton variante="secondaire" onClick={() => exporter('PDF')} disabled={formatEnCours !== ''}>
              {formatEnCours === 'PDF' ? 'Export en cours…' : 'Exporter en PDF'}
            </Bouton>
            <Bouton variante="secondaire" onClick={() => exporter('XLSX')} disabled={formatEnCours !== ''}>
              {formatEnCours === 'XLSX' ? 'Export en cours…' : 'Exporter en Excel (XLSX)'}
            </Bouton>
          </div>
          {erreurExport && <p className="bandeau-erreur" role="alert">{erreurExport}</p>}
          <div className="an-cartes">
            <div className="an-carte">
              <span className="legende">Revenus ({formaterDate(donnees.periode.debut)} → {formaterDate(donnees.periode.fin)})</span>
              <MontantOuNull montant={donnees.revenus} />
            </div>
            <div className="an-carte">
              <span className="legende">Dépenses nettes</span>
              <MontantOuNull montant={donnees.depenses} />
            </div>
            <div className="an-carte">
              <span className="legende">Épargne nette</span>
              <MontantOuNull montant={donnees.epargne} />
            </div>
            <div className="an-carte">
              <span className="legende">Solde du mois</span>
              <MontantOuNull montant={donnees.solde} />
            </div>
            <div className="an-carte">
              <span className="legende">Taux d’épargne</span>
              <span>{formaterPourcentageServeur(donnees.taux_epargne)}</span>
            </div>
          </div>

          <section className="an-bloc" aria-labelledby="bilan-categories-titre">
            <h2 id="bilan-categories-titre">Répartition des dépenses</h2>
            <h3>Par catégorie</h3>
            <TableauRepartition lignes={donnees.depenses_par_categorie} caption="Dépenses par catégorie" />
            <h3>Par nature</h3>
            <TableauRepartition lignes={donnees.depenses_par_nature} nature caption="Dépenses par nature" />
          </section>

          <section className="an-bloc" aria-labelledby="bilan-budgets-titre">
            <h2 id="bilan-budgets-titre">Budgets et dépassements</h2>
            {donnees.budgets.length === 0 && donnees.depassements.length === 0 && (
              <p className="legende">Aucun budget applicable à ce mois.</p>
            )}
            <BlocBudgets budgets={donnees.budgets} depassements={donnees.depassements} />
          </section>

          <section className="an-bloc" aria-labelledby="bilan-comparaison-titre">
            <h2 id="bilan-comparaison-titre">Comparaison avec le mois précédent</h2>
            <BlocComparaisonTotaux comparaison={donnees.comparaison} />
          </section>

          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}
