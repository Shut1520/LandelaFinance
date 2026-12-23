import Tableau from '../../components/Tableau.jsx'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  BlocComparaisonTotaux,
  ListeConstats,
  MontantOuNull,
  TableauRepartition,
} from '../../components/BlocsAnalyse.jsx'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_RAPPORTS, lireSyntheseAnnuelle, telechargerSyntheseAnnuelle } from '../../services/rapports.js'
import { formaterPourcentageServeur, messageErreur } from '../../utils/libelles.js'
import { moisCourant } from '../../utils/periodes.js'
import '../analyses/Analyses.css'

const NOMS_MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

export default function PageSyntheseAnnuelle() {
  useTitrePage('Synthèse annuelle')
  const [anneeTexte, setAnneeTexte] = useState(moisCourant().slice(0, 4))
  const annee = Number(anneeTexte)
  const valide = Number.isInteger(annee) && annee >= 1 && annee <= 9999
  const requete = useQuery({
    queryKey: CLES_RAPPORTS.annuel(annee),
    queryFn: () => lireSyntheseAnnuelle(annee),
    enabled: valide,
  })
  const donnees = requete.data
  const [erreurExport, setErreurExport] = useState('')
  const [formatEnCours, setFormatEnCours] = useState('')

  const exporter = async (format) => {
    setErreurExport('')
    setFormatEnCours(format)
    try {
      await telechargerSyntheseAnnuelle(annee, format)
    } catch (e) {
      setErreurExport(messageErreur(e))
    } finally {
      setFormatEnCours('')
    }
  }

  return (
    <section className="analyses">
      <div className="entete-page">
        <h1>Synthèse annuelle</h1>
      </div>
      <div className="analyses__filtres">
        <Champ libelle="Année" aide="Synthèse de l’année civile choisie.">
          <input
            type="number"
            min="1"
            max="9999"
            value={anneeTexte}
            onChange={(e) => setAnneeTexte(e.target.value)}
          />
        </Champ>
      </div>
      {!valide && <p className="legende">Indiquez une année entre 1 et 9999.</p>}
      <EtatRequete requete={requete} chargement={valide ? 'Chargement de la synthèse annuelle…' : ''} />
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
              <span className="legende">Revenus {donnees.annee}</span>
              <MontantOuNull montant={donnees.totaux.revenus} />
            </div>
            <div className="an-carte">
              <span className="legende">Dépenses nettes</span>
              <MontantOuNull montant={donnees.totaux.depenses} />
            </div>
            <div className="an-carte">
              <span className="legende">Épargne nette</span>
              <MontantOuNull montant={donnees.totaux.epargne} />
            </div>
            <div className="an-carte">
              <span className="legende">Solde annuel</span>
              <MontantOuNull montant={donnees.totaux.solde} />
            </div>
            <div className="an-carte">
              <span className="legende">Taux d’épargne annuel</span>
              <span>{formaterPourcentageServeur(donnees.totaux.taux_epargne)}</span>
            </div>
          </div>

          <section className="an-bloc" aria-labelledby="synthese-mois-titre">
            <h2 id="synthese-mois-titre">Mois par mois</h2>
            <Tableau titre="Revenus, dépenses, épargne et solde de chaque mois">
              <thead>
                <tr>
                  <th scope="col">Mois</th>
                  <th scope="col" className="montant-cellule">Revenus</th>
                  <th scope="col" className="montant-cellule">Dépenses nettes</th>
                  <th scope="col" className="montant-cellule">Épargne nette</th>
                  <th scope="col" className="montant-cellule">Solde</th>
                  <th scope="col">Taux d’épargne</th>
                </tr>
              </thead>
              <tbody>
                {donnees.mois.map((ligneMois, index) => (
                  <tr key={ligneMois.mois}>
                    <th scope="row">{NOMS_MOIS[index]} {donnees.annee}</th>
                    <td className="montant-cellule"><MontantOuNull montant={ligneMois.revenus} /></td>
                    <td className="montant-cellule"><MontantOuNull montant={ligneMois.depenses} /></td>
                    <td className="montant-cellule"><MontantOuNull montant={ligneMois.epargne} /></td>
                    <td className="montant-cellule"><MontantOuNull montant={ligneMois.solde} /></td>
                    <td>{formaterPourcentageServeur(ligneMois.taux_epargne)}</td>
                  </tr>
                ))}
              </tbody>
            </Tableau>
          </section>

          <section className="an-bloc" aria-labelledby="synthese-repartition-titre">
            <h2 id="synthese-repartition-titre">Répartition annuelle</h2>
            <h3>Par catégorie</h3>
            <TableauRepartition lignes={donnees.depenses_par_categorie} caption="Dépenses annuelles par catégorie" />
            <h3>Par nature</h3>
            <TableauRepartition lignes={donnees.depenses_par_nature} nature caption="Dépenses annuelles par nature" />
          </section>

          <section className="an-bloc" aria-labelledby="synthese-comparaison-titre">
            <h2 id="synthese-comparaison-titre">Comparaison avec l’année précédente</h2>
            <BlocComparaisonTotaux comparaison={donnees.comparaison} />
          </section>

          <ListeConstats constats={donnees.constats} />
        </>
      )}
    </section>
  )
}
