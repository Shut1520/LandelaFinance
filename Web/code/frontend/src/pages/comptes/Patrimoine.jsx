import { Link } from 'react-router-dom'
import Carte from '../../components/Carte.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { formaterMontant, formaterTaux } from '../../utils/montants.js'
import './ComptesListe.css'

const texteMontant = m => formaterMontant(m.montant) + '\u00a0' + m.devise

export default function Patrimoine({ patrimoine }) {
  const data = patrimoine.data
  const soldes = data?.par_devise ?? []
  return (
    <Carte balise="section" className="patrimoine" aria-labelledby="titre-patrimoine-comptes">
      <h2 id="titre-patrimoine-comptes">Patrimoine des comptes actifs</h2>
      <p className="legende">Épargne comprise.</p>
      <EtatRequete requete={patrimoine} chargement="Chargement du patrimoine…" />
      {patrimoine.isError && data && (
        <p className="legende" role="status">Dernier patrimoine chargé. L’actualisation a échoué.</p>
      )}
      {data && (
        <>
          {data.total_reference && <p className="patrimoine__total"><Montant {...data.total_reference} taille="grande" /></p>}
          {soldes.length > 0 && (
            <dl className="patrimoine__devises">
              {soldes.map(solde => (
                <div key={solde.devise}><dt>{solde.devise}</dt><dd><Montant {...solde} /></dd></div>
              ))}
            </dl>
          )}
          {!data.total_reference && soldes.length === 0 && <p className="legende">Aucun solde à présenter.</p>}
          {!data.total_reference && soldes.length > 0 && (
            <p className="legende">Total converti indisponible. Vous pouvez <Link to="/taux-de-change">fixer le taux</Link>.</p>
          )}
          {data.total_reference && data.taux_utilise && soldes.length > 0 && (
            <p className="legende">
              {soldes.map(texteMontant).join(' et ')}
              {', convertis au taux de ' + formaterTaux(data.taux_utilise.taux) + ' CDF pour 1 USD.'}
            </p>
          )}
        </>
      )}
    </Carte>
  )
}
