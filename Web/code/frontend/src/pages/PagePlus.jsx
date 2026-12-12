import { Link } from 'react-router-dom'
import BoutonDeconnexion from '../components/BoutonDeconnexion.jsx'
import { useTitrePage } from '../hooks/useTitrePage.js'

/** Menu « Plus » du téléphone : les entrées qui ne tiennent pas dans la barre du bas. */
export default function PagePlus() {
  useTitrePage('Plus')
  return (
    <section>
      <h1>Plus</h1>
      <ul>
        <li><Link to="/a-qualifier">À qualifier</Link></li>
        <li><Link to="/doublons">Doublons</Link></li>
        <li><Link to="/taux-de-change">Taux de change</Link></li>
        <li><Link to="/categories">Catégories</Link></li>
        <li><Link to="/epargne">Épargne</Link></li>
        <li><Link to="/dettes">Dettes et créances</Link></li>
        <li><Link to="/budgets">Budgets</Link></li>
        <li><Link to="/previsions">Prévisions</Link></li>
        <li><Link to="/alertes">Alertes</Link></li>
        <li><Link to="/analyses">Analyses</Link></li>
        <li><Link to="/analyses/habitudes">Habitudes et comparaison</Link></li>
        <li><Link to="/rapports/mensuel">Rapports</Link></li>
        <li><Link to="/sauvegardes">Sauvegardes</Link></li>
        <li><Link to="/parametres">Paramètres</Link></li>
      </ul>
      <BoutonDeconnexion className="bouton bouton--secondaire" />
    </section>
  )
}
