import EtatRequete from '../../components/EtatRequete.jsx'
import CarteAcces from './CarteAcces.jsx'

export default function VerificationSession({ requete }) {
  return (
    <CarteAcces titre={requete.isError ? 'Vérification de la session impossible' : 'Vérification de la session'}
      afficherMarque focusTitre={requete.isError}>
      <EtatRequete requete={requete} chargement="Vérification en cours…" />
    </CarteAcces>
  )
}
