import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_TABLEAU, lireEvolution, lireRepartition, lireTableau } from '../../services/tableau.js'
import { parametresPeriode } from '../../utils/periodes.js'
import './TableauDeBord.css'

function MontantOuIndisponible({ montant }) {
  return montant
    ? <Montant {...montant} />
    : <span className="legende">Taux manquant</span>
}

export default function PageTableauDeBord() {
  useTitrePage('Tableau de bord')
  const [periode, setPeriode] = useState({ periode: '', debut: '', fin: '' })
  const filtres = parametresPeriode(periode)
  const filtresComplets = filtres || undefined

  const synthese = useQuery({
    queryKey: CLES_TABLEAU.synthese(filtresComplets),
    queryFn: () => lireTableau(filtresComplets || {}),
    enabled: periode.periode !== 'PERSONNALISEE' || Boolean(periode.debut && periode.fin),
  })
  const repartition = useQuery({
    queryKey: CLES_TABLEAU.repartition(filtresComplets),
    queryFn: () => lireRepartition(filtresComplets || {}),
    enabled: periode.periode !== 'PERSONNALISEE' || Boolean(periode.debut && periode.fin),
  })
  const evolution = useQuery({
    queryKey: CLES_TABLEAU.evolution(filtresComplets),
    queryFn: () => lireEvolution({ ...(filtresComplets || {}), pas: 'MOIS' }),
    enabled: periode.periode !== 'PERSONNALISEE' || Boolean(periode.debut && periode.fin),
  })

  return (
    <section className="tableau">
      <div className="entete-page">
        <h1>Tableau de bord</h1>
        <Link className="bouton bouton--primaire" to="/operations/nouvelle">Nouvelle opération</Link>
      </div>
      <div className="tableau__periode">
        <ChoixPeriode valeur={periode} onChange={setPeriode} />
      </div>
      {periode.periode === 'PERSONNALISEE' && (!periode.debut || !periode.fin) && (
        <p className="legende">Choisissez les deux dates de la période.</p>
      )}

      <EtatRequete requete={synthese} chargement="Chargement du tableau de bord…" />
      {synthese.data && (
        <>
          {[
            synthese.data.revenus,
            synthese.data.depenses_nettes,
            synthese.data.solde_periode,
            synthese.data.epargne,
            synthese.data.patrimoine.total_reference,
          ].some((montant) => montant === null) && (
            <p className="legende" role="status">
              Certains totaux sont indisponibles : un taux de change USD/CDF est requis.
            </p>
          )}
          <div className="tableau__soldes" aria-label="Synthèse financière">
            <article>
              <span className="legende">Revenus</span>
              <MontantOuIndisponible montant={synthese.data.revenus} />
            </article>
            <article>
              <span className="legende">Dépenses nettes</span>
              <MontantOuIndisponible montant={synthese.data.depenses_nettes} />
            </article>
            <article>
              <span className="legende">Solde de la période</span>
              <MontantOuIndisponible montant={synthese.data.solde_periode} />
            </article>
            <article>
              <span className="legende">Épargne nette de la période</span>
              <MontantOuIndisponible montant={synthese.data.epargne} />
            </article>
          </div>

          <div className="tableau__grille">
            <section aria-labelledby="titre-patrimoine">
              <h2 id="titre-patrimoine">Patrimoine</h2>
              {synthese.data.patrimoine.par_devise.map((montant) => (
                <p key={montant.devise}><span>{montant.devise}</span><Montant {...montant} /></p>
              ))}
              {synthese.data.patrimoine.total_reference && (
                <p className="tableau__total"><span>Total</span><Montant {...synthese.data.patrimoine.total_reference} /></p>
              )}
            </section>

            <section aria-labelledby="titre-soldes-actuels">
              <h2 id="titre-soldes-actuels">Soldes actuels</h2>
              <h3>Fonds disponibles</h3>
              {synthese.data.fonds_disponibles.length === 0 && (
                <p className="legende">Aucun fonds disponible.</p>
              )}
              {synthese.data.fonds_disponibles.map((montant) => (
                <p key={`disponible-${montant.devise}`}>
                  <span>{montant.devise}</span><Montant {...montant} />
                </p>
              ))}
              <h3>Épargne actuelle</h3>
              {synthese.data.soldes_epargne.length === 0 && (
                <p className="legende">Aucune épargne enregistrée.</p>
              )}
              {synthese.data.soldes_epargne.map((montant) => (
                <p key={`epargne-${montant.devise}`}>
                  <span>{montant.devise}</span><Montant {...montant} />
                </p>
              ))}
            </section>

            <section aria-labelledby="titre-repartition">
              <h2 id="titre-repartition">Dépenses par catégorie</h2>
              <EtatRequete requete={repartition} chargement="Chargement…" />
              {repartition.data?.lignes.length === 0 && <p className="legende">Aucune dépense sur cette période.</p>}
              {repartition.data?.lignes.map((ligne) => (
                <p key={`${ligne.categorie_id}-${ligne.montant.devise}`}>
                  <span>{ligne.categorie}</span><Montant {...ligne.montant} />
                </p>
              ))}
            </section>
          </div>

          <section className="tableau__evolution" aria-labelledby="titre-evolution">
            <h2 id="titre-evolution">Évolution</h2>
            <EtatRequete requete={evolution} chargement="Chargement…" />
            {evolution.data?.lignes.length === 0 && <p className="legende">Aucune évolution sur cette période.</p>}
            {evolution.data?.lignes.map((ligne) => (
              <div className="tableau__evolution-ligne" key={ligne.periode}>
                <span>{ligne.periode}</span>
                <span>Revenus <MontantOuIndisponible montant={ligne.revenus} /></span>
                <span>Dépenses <MontantOuIndisponible montant={ligne.depenses} /></span>
              </div>
            ))}
          </section>
        </>
      )}
    </section>
  )
}
