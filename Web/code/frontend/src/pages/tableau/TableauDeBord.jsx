import { Link } from 'react-router-dom'
import Carte from '../../components/Carte.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant, { MontantOuNull } from '../../components/Montant.jsx'
import { formaterDate, formaterPourcentageServeur } from '../../utils/libelles.js'
import { verifierPeriode } from '../../utils/periodes.js'
import './TableauDeBord.css'

function EtatBloc({ requete, chargement }) {
  return (
    <>
      <EtatRequete requete={requete} chargement={chargement} />
      {requete.data && requete.isError && (
        <p className="legende" role="status">Dernières données chargées. L’actualisation a échoué.</p>
      )}
    </>
  )
}

function SoldesParDevise({ montants, vide }) {
  if (!montants.length) return <p className="legende">{vide}</p>
  return (
    <dl className="tableau__lignes">
      {montants.map(montant => (
        <div key={montant.devise}>
          <dt>{montant.devise}</dt>
          <dd><Montant {...montant} /></dd>
        </div>
      ))}
    </dl>
  )
}

export default function TableauDeBord({ periode, onChange, synthese, repartition, evolution }) {
  const erreur = verifierPeriode(periode)
  const datesInversees = erreur && periode.debut && periode.fin
  const data = synthese.data
  const indicateurs = data && [
    ['Revenus', data.revenus],
    ['Dépenses nettes', data.depenses_nettes],
    ['Solde de la période', data.solde_periode],
    ['Épargne nette de la période', data.epargne],
  ]
  const tauxManquant = data?.patrimoine.par_devise.length > 0 && data.patrimoine.total_reference === null
  const periodeAffichee = data?.periode

  return (
    <section className="tableau" aria-labelledby="titre-tableau">
      <h1 id="titre-tableau">Tableau de bord</h1>
      <div className="tableau__filtre">
        <ChoixPeriode valeur={periode} onChange={onChange}
          erreurs={datesInversees ? { fin: erreur } : undefined} />
        {erreur && !datesInversees && <p className="legende" role="status">{erreur}</p>}
      </div>

      {!erreur && (
        <>
          <section aria-labelledby="titre-periode">
            <div className="tableau__titre">
              <h2 id="titre-periode">Sur la période</h2>
              {periodeAffichee?.debut && periodeAffichee?.fin && (
                <p className="legende">
                  Du <time dateTime={periodeAffichee.debut}>{formaterDate(periodeAffichee.debut)}</time>
                  {' au '}<time dateTime={periodeAffichee.fin}>{formaterDate(periodeAffichee.fin)}</time>
                </p>
              )}
            </div>
            <EtatBloc requete={synthese} chargement="Chargement du tableau de bord…" />
            {data && (
              <>
                {(tauxManquant || indicateurs.some(([, montant]) => montant === null)) && (
                  <p className="tableau__taux legende" role="status">
                    Certains totaux sont indisponibles : un taux de change USD/CDF est requis.
                  </p>
                )}
                <div className="tableau__indicateurs">
                  {indicateurs.map(([libelle, montant], index) => (
                    <Carte key={libelle} className={index === 2 ? 'tableau__indicateur tableau__indicateur--solde' : 'tableau__indicateur'}>
                      <h3>{libelle}</h3>
                      {montant && index === 2
                        ? <Montant {...montant} taille="grande" />
                        : <MontantOuNull montant={montant} />}
                    </Carte>
                  ))}
                </div>
              </>
            )}
          </section>

          {data && (
            <div className="tableau__grille">
              <Carte balise="section" className="tableau__panneau" aria-labelledby="titre-patrimoine">
                <h2 id="titre-patrimoine">Patrimoine</h2>
                <SoldesParDevise montants={data.patrimoine.par_devise} vide="Aucun patrimoine enregistré." />
                {data.patrimoine.total_reference && (
                  <p className="tableau__total">
                    <span>Total converti</span>
                    <Montant {...data.patrimoine.total_reference} />
                  </p>
                )}
                {tauxManquant && (
                  <p className="tableau__taux">
                    <span className="legende">Taux manquant</span>
                    <Link to="/taux-de-change">Consulter les taux de change</Link>
                  </p>
                )}
              </Carte>

              <Carte balise="section" className="tableau__panneau" aria-labelledby="titre-soldes-actuels">
                <h2 id="titre-soldes-actuels">Soldes actuels</h2>
                <div className="tableau__soldes-actuels">
                  <div>
                    <h3>Fonds disponibles</h3>
                    <SoldesParDevise montants={data.fonds_disponibles ?? []} vide="Aucun fonds disponible." />
                  </div>
                  <div>
                    <h3>Épargne actuelle</h3>
                    <SoldesParDevise montants={data.soldes_epargne ?? []} vide="Aucune épargne enregistrée." />
                  </div>
                </div>
              </Carte>
            </div>
          )}

          <div className="tableau__grille">
            <Carte balise="section" className="tableau__panneau" aria-labelledby="titre-repartition">
              <h2 id="titre-repartition">Dépenses par catégorie</h2>
              <EtatBloc requete={repartition} chargement="Chargement des dépenses par catégorie…" />
              {repartition.data?.lignes.length === 0 && <EtatVide>Aucune dépense sur cette période.</EtatVide>}
              {repartition.data?.lignes.length > 0 && (
                <dl className="tableau__lignes">
                  {repartition.data.lignes.map(ligne => (
                    <div key={`${ligne.categorie_id}-${ligne.montant.devise}`}>
                      <dt>{ligne.categorie}</dt>
                      <dd>
                        <Montant {...ligne.montant} />
                        {ligne.pourcentage != null && (
                          <span className="legende tableau__part">{formaterPourcentageServeur(ligne.pourcentage)}</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </Carte>

            <Carte balise="section" className="tableau__panneau" aria-labelledby="titre-evolution">
              <h2 id="titre-evolution">Évolution</h2>
              <EtatBloc requete={evolution} chargement="Chargement de l’évolution…" />
              {evolution.data?.lignes.length === 0 && <EtatVide>Aucune évolution sur cette période.</EtatVide>}
              {evolution.data?.lignes.length > 0 && (
                <ol className="tableau__chronologie" role="list">
                  {evolution.data.lignes.map(ligne => (
                    <li key={ligne.periode}>
                      <time dateTime={ligne.periode}>{ligne.periode}</time>
                      <dl>
                        <div><dt>Revenus</dt><dd><MontantOuNull montant={ligne.revenus} /></dd></div>
                        <div><dt>Dépenses</dt><dd><MontantOuNull montant={ligne.depenses} /></dd></div>
                      </dl>
                    </li>
                  ))}
                </ol>
              )}
            </Carte>
          </div>
        </>
      )}
    </section>
  )
}
