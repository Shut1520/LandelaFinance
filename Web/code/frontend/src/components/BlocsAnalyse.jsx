import Montant from './Montant.jsx'
import { formaterDate, formaterPourcentageServeur, libelle, NATURES_DEPENSE } from '../utils/libelles.js'

/** Montant du serveur, ou mention explicite quand la conversion est indisponible. */
export function MontantOuNull({ montant, indisponible = 'Taux manquant' }) {
  return montant ? <Montant {...montant} /> : <span className="legende">{indisponible}</span>
}

export function Badge({ children, ton = 'neutre' }) {
  return <span className={`an-badge an-badge--${ton}`}>{children}</span>
}

/** Constats justifiés renvoyés par le serveur (EF-AN-010), sans jugement ajouté. */
export function ListeConstats({ constats }) {
  if (!constats?.length) return null
  return (
    <ul className="an-constats">
      {constats.map((constat, index) => (
        <li key={`${constat.code}-${index}`} className="an-constat">
          <strong>{constat.libelle}</strong>
          <p>{constat.justification}</p>
        </li>
      ))}
    </ul>
  )
}

/** Répartition par catégorie ou par nature (lignes ANA-01 avec pourcentage serveur). */
export function TableauRepartition({ lignes, nature = false, caption }) {
  if (!lignes?.length) return <p className="legende">Aucune dépense sur cette période.</p>
  return (
    <div className="an-table-wrap">
      <table className="an-table">
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            <th scope="col">Poste</th>
            <th scope="col">Montant</th>
            <th scope="col">Part du total</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne, index) => (
            <tr key={`${ligne.libelle ?? ligne.categorie ?? ligne.periode}-${index}`}>
              <th scope="row">
                {nature ? libelle(NATURES_DEPENSE, ligne.libelle ?? ligne.categorie) : (ligne.libelle ?? ligne.categorie ?? ligne.periode)}
              </th>
              <td><MontantOuNull montant={ligne.montant ?? ligne.depenses} /></td>
              <td>{formaterPourcentageServeur(ligne.pourcentage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const CLASSES = {
  HAUSSE: 'En hausse',
  BAISSE: 'En baisse',
  STABLE: 'Stable',
  INDETERMINE: 'Indéterminée',
}

/** Lignes d'une comparaison de deux périodes (ANA-03, comparaisons des rapports). */
export function TableauComparaison({ lignes, nature = false }) {
  if (!lignes?.length) return <p className="legende">Aucune catégorie sur ces périodes.</p>
  return (
    <div className="an-table-wrap">
      <table className="an-table">
        <thead>
          <tr>
            <th scope="col">Poste</th>
            <th scope="col">Période de référence</th>
            <th scope="col">Période comparée</th>
            <th scope="col">Variation</th>
            <th scope="col">Variation %</th>
            <th scope="col">Évolution</th>
            <th scope="col">Rang</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.libelle}>
              <th scope="row">
                {nature ? libelle(NATURES_DEPENSE, ligne.libelle) : ligne.libelle}
                {ligne.plus_forte_hausse && (
                  <>
                    {' '}<Badge ton="hausse">Plus forte hausse</Badge>
                  </>
                )}
                {ligne.depassement && (
                  <span className="legende an-depassement-ligne">
                    {' '}Dépassement : <Montant {...ligne.depassement.depassement} />
                    {ligne.depassement.recurrent ? ' (récurrent)' : ''}
                  </span>
                )}
              </th>
              <td><MontantOuNull montant={ligne.montant_a} /></td>
              <td><MontantOuNull montant={ligne.montant_b} /></td>
              <td><MontantOuNull montant={ligne.variation} /></td>
              <td>{formaterPourcentageServeur(ligne.variation_pct)}</td>
              <td>{CLASSES[ligne.classe] ?? ligne.classe}</td>
              <td>{ligne.classement ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const PORTEES_BUDGET = { GLOBAL: 'Budget global', PAR_CATEGORIE: 'Budget par catégorie' }

/** Budgets applicables à la période du rapport et leurs dépassements. */
export function BlocBudgets({ budgets, depassements }) {
  return (
    <>
      {budgets?.length > 0 && (
        <>
          <h3>Budgets</h3>
          {budgets.map((budget) => (
            <div className="an-carte" key={budget.budget_id} style={{ marginBottom: 12 }}>
              <span className="legende">
                {budget.libelle} — {PORTEES_BUDGET[budget.portee] ?? budget.portee}
                {' '}({formaterDate(budget.periode_debut)} → {formaterDate(budget.periode_fin)})
              </span>
              <span>
                Dépense <Montant {...budget.depense} /> sur limite <Montant {...budget.limite} />
                {' '}({formaterPourcentageServeur(budget.consommation_pct)} consommés)
              </span>
              {budget.depassement && (
                <span className="legende">Dépassement : <Montant {...budget.depassement} /></span>
              )}
              {budget.par_categorie?.length > 0 && (
                <div className="an-table-wrap">
                  <table className="an-table">
                    <caption>Limites par catégorie — {budget.libelle}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Catégorie</th>
                        <th scope="col">Limite</th>
                        <th scope="col">Dépense</th>
                        <th scope="col">Reste</th>
                        <th scope="col">Consommation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {budget.par_categorie.map((ligne) => (
                        <tr key={ligne.categorie_id}>
                          <th scope="row">{ligne.categorie}</th>
                          <td><Montant {...ligne.limite} /></td>
                          <td><Montant {...ligne.depense} /></td>
                          <td><Montant {...ligne.reste} /></td>
                          <td>{formaterPourcentageServeur(ligne.consommation_pct)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </>
      )}
      {depassements?.length > 0 && (
        <>
          <h3>Dépassements</h3>
          <div className="an-table-wrap">
            <table className="an-table">
              <caption>Dépassements de budget sur la période</caption>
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
                {depassements.map((d, index) => (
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
    </>
  )
}

/** Totaux comparés d'un rapport mensuel ou annuel (revenus, dépenses, épargne). */
export function BlocComparaisonTotaux({ comparaison }) {
  const blocs = [
    ['Revenus', comparaison.revenus_a, comparaison.revenus_b, comparaison.variation_revenus, comparaison.variation_revenus_pct],
    ['Dépenses nettes', comparaison.depenses_a, comparaison.depenses_b, comparaison.variation_depenses, comparaison.variation_depenses_pct],
    ['Épargne nette', comparaison.epargne_a, comparaison.epargne_b, comparaison.variation_epargne, comparaison.variation_epargne_pct],
  ]
  return (
    <>
      <div className="an-cartes">
        {blocs.map(([titre, avant, apres, variation, pct]) => (
          <div className="an-carte" key={titre}>
            <span className="legende">{titre}</span>
            <MontantOuNull montant={apres} />
            <span className="legende">
              avant : <MontantOuNull montant={avant} indisponible="—" />
            </span>
            <span className="legende">
              variation : <MontantOuNull montant={variation} indisponible="—" />
              {pct !== null && pct !== undefined ? ` (${formaterPourcentageServeur(pct)})` : ''}
            </span>
          </div>
        ))}
      </div>
      <TableauComparaison lignes={comparaison.lignes} />
    </>
  )
}
