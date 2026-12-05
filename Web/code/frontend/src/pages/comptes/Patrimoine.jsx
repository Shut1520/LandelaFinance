import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { CLES, lirePatrimoine } from '../../services/comptes.js'
import { formaterMontant, formaterTaux } from '../../utils/montants.js'

const texteMontant = (m) => `${formaterMontant(m.montant)}\u00A0${m.devise}`

/** Patrimoine des comptes actifs (CPT-11) : total converti et détail par devise, jamais additionnées. */
export default function Patrimoine() {
  const patrimoine = useQuery({ queryKey: CLES.patrimoine, queryFn: lirePatrimoine })
  const p = patrimoine.data
  return (
    <section className="patrimoine" aria-labelledby="titre-patrimoine">
      <h2 id="titre-patrimoine" className="legende">Patrimoine total</h2>
      <EtatRequete requete={patrimoine} />
      {p && p.total_reference && (
        <>
          <p className="patrimoine__total"><Montant {...p.total_reference} taille="grande" /></p>
          {p.par_devise.length > 0 && (
            <p className="legende">
              {p.par_devise.map(texteMontant).join(' et ')}
              {p.taux_utilise && `, convertis au taux de ${formaterTaux(p.taux_utilise.taux)} CDF pour 1 USD`}.
            </p>
          )}
        </>
      )}
      {p && !p.total_reference && (
        <>
          <ul className="patrimoine__devises">
            {p.par_devise.map((m) => <li key={m.devise}><Montant {...m} taille="grande" /></li>)}
          </ul>
          <p className="legende">
            Le total converti apparaîtra quand le taux USD/CDF sera fixé : <Link to="/taux-de-change">fixer le taux</Link>.
          </p>
        </>
      )}
    </section>
  )
}
