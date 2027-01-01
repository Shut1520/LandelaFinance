import { Link } from 'react-router-dom'
import Carte from '../../components/Carte.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import './PageTutoriel.css'

const CHAPITRES = [
  {
    id: 'acces',
    titre: 'Activer et récupérer ton accès',
    contenu: (
      <ol>
        <li>Si tu viens de recevoir ton code d’activation, ouvre <strong>Mot de passe oublié ?</strong> sur l’écran Connexion.</li>
        <li>Saisis le code dans <strong>Code de récupération</strong>, puis choisis et confirme un mot de passe de 10 caractères minimum.</li>
        <li>Enregistre le nouveau code affiché dans ton gestionnaire de mots de passe, coche <strong>J’ai noté ce code</strong> et retourne à la connexion. Utilise ensuite ton nom d’utilisateur et le mot de passe choisi.</li>
      </ol>
    ),
  },
  {
    id: 'comptes',
    titre: 'Configurer tes comptes et devises',
    contenu: (
      <ul>
        <li>Dans <strong>Comptes → Nouveau compte</strong>, choisis un nom et un type, puis indique chaque devise tenue et son <strong>Solde de départ</strong>. Prends le solde réel au début de ton suivi.</li>
        <li>Pour vérifier un solde, ouvre le compte et consulte ses mouvements. Pour un solde initial déjà saisi trop bas, tu peux enregistrer l’écart comme <strong>Entrée d’argent</strong> dans <strong>À qualifier</strong>, avec la description « Correction du solde de départ ». Garde cette correction à qualifier pour qu’elle reste en dehors des revenus et des budgets.</li>
        <li>Utilise <strong>Taux de change</strong> pour renseigner les conversions entre tes devises, par exemple USD et CDF. Les mouvements conservent leur devise d’origine.</li>
      </ul>
    ),
    liens: [['/comptes', 'Voir les comptes'], ['/taux-de-change', 'Gérer les taux de change']],
  },
  {
    id: 'operations',
    titre: 'Enregistrer et corriger tes opérations',
    contenu: (
      <>
        <p>Ouvre <strong>Nouvelle opération</strong>, ou <strong>Saisir</strong> sur mobile, puis choisis le type de mouvement.</p>
        <ul>
          <li><strong>Dépense</strong> pour un paiement. Choisis le compte, la devise, le montant, la catégorie et la nature. Le bouton <strong>Simuler</strong> permet de vérifier les fonds disponibles.</li>
          <li><strong>Revenu</strong> pour une entrée de l’extérieur, comme un salaire. Sélectionne le compte qui reçoit l’argent.</li>
          <li><strong>Transfert</strong> pour un mouvement entre tes comptes. Indique le compte source, le compte destination et le montant déplacé.</li>
          <li><strong>À qualifier</strong> pour saisir un mouvement dont tu dois encore préciser la nature. Le solde s’ajuste dès l’enregistrement. Tu peux traiter la qualification plus tard dans la file dédiée.</li>
        </ul>
        <p>Dans <strong>Transactions</strong>, ouvre une ligne pour voir son détail ou utiliser les actions disponibles. Dans <strong>Doublons</strong>, vérifie les opérations similaires avant de décider quoi conserver.</p>
      </>
    ),
    liens: [['/operations/nouvelle', 'Saisir une opération'], ['/transactions', 'Voir les transactions'], ['/a-qualifier', 'Voir les opérations à qualifier'], ['/doublons', 'Vérifier les doublons']],
  },
  {
    id: 'budgets',
    titre: 'Créer et suivre un budget',
    contenu: (
      <ol>
        <li>Dans <strong>Budgets</strong>, déplie <strong>Nouveau budget</strong>. Renseigne son libellé, sa devise et les dates de début et de fin.</li>
        <li>Choisis <strong>Global</strong> pour une enveloppe unique, par exemple 150 USD sur un mois. Choisis <strong>Par catégorie</strong> pour attribuer des limites séparées, par exemple 200 000 CDF pour l’alimentation et 80 000 CDF pour le transport.</li>
        <li>Clique sur <strong>Créer le budget</strong>. Après avoir enregistré une dépense dans la période, vérifie le montant consommé et ce qu’il reste sur la fiche. Utilise <strong>Catégories</strong> pour organiser le classement de tes dépenses et revenus.</li>
      </ol>
    ),
    liens: [['/budgets', 'Ouvrir les budgets'], ['/categories', 'Gérer les catégories']],
  },
  {
    id: 'planification',
    titre: 'Planifier ton épargne, tes dettes et tes échéances',
    contenu: (
      <ul>
        <li>Dans <strong>Épargne</strong>, crée un objectif, puis enregistre les contributions ou retraits entre le compte d’épargne associé et un compte disponible.</li>
        <li>Dans <strong>Dettes et créances</strong>, enregistre ce que tu dois ou ce qui t’est dû. Ouvre l’engagement pour saisir un remboursement payé ou reçu et contrôler le reste.</li>
        <li>Dans <strong>Prévisions</strong>, ajoute une dépense à venir avec son montant et son échéance. Quand elle est payée, utilise l’action de réalisation pour enregistrer l’opération réelle.</li>
      </ul>
    ),
    liens: [['/epargne', 'Suivre l’épargne'], ['/dettes', 'Voir les dettes et créances'], ['/previsions', 'Voir les prévisions']],
  },
  {
    id: 'suivi',
    titre: 'Lire les alertes, analyses et rapports',
    contenu: (
      <ul>
        <li>Choisis la période du <strong>Tableau de bord</strong> pour consulter ton solde et les indicateurs correspondants.</li>
        <li>Ouvre <strong>Alertes</strong> pour retrouver les situations à examiner, puis <strong>Analyses</strong> et <strong>Habitudes et comparaison</strong> pour lire la répartition de tes opérations et les écarts entre périodes.</li>
        <li>Dans <strong>Rapports</strong>, sélectionne le mois ou l’année à consulter. Le rapport mensuel propose aussi un export en PDF ou en Excel.</li>
      </ul>
    ),
    liens: [['/', 'Ouvrir le tableau de bord'], ['/alertes', 'Voir les alertes'], ['/analyses', 'Ouvrir les analyses'], ['/analyses/habitudes', 'Comparer les habitudes'], ['/rapports/mensuel', 'Ouvrir le rapport mensuel'], ['/rapports/annuel', 'Ouvrir la synthèse annuelle']],
  },
  {
    id: 'sauvegardes',
    titre: 'Sauvegardes et dépannage',
    contenu: (
      <ul>
        <li>Sur le pilote hébergé, la sauvegarde chiffrée de la base vers Backblaze est planifiée à 02 h 17 UTC. Garde la phrase de déchiffrement dans ton gestionnaire de mots de passe, dans une entrée distincte du code de récupération du compte.</li>
        <li>Pour un fichier de consultation, utilise <strong>Exporter les transactions</strong> dans <strong>Sauvegardes</strong>. Pour reprendre après une perte de données, contacte l’administrateur du pilote avec la date de l’archive souhaitée.</li>
        <li>Si une page ne s’affiche pas, clique sur <strong>Réessayer</strong>, puis actualise la page si nécessaire. Si l’erreur revient, note l’adresse de la page, l’action que tu venais de faire et le message affiché.</li>
      </ul>
    ),
    liens: [['/sauvegardes', 'Ouvrir les sauvegardes'], ['/parametres', 'Ouvrir les paramètres']],
  },
]

export default function PageTutoriel() {
  useTitrePage('Tutoriel')

  return (
    <section className="tutoriel" aria-labelledby="titre-tutoriel">
      <header className="entete-page"><h1 id="titre-tutoriel">Tutoriel</h1></header>
      <div className="tutoriel__grille">
        <Carte balise="nav" className="tutoriel__sommaire" aria-labelledby="titre-sommaire">
          <h2 id="titre-sommaire">Sommaire</h2>
          <ul>
            {CHAPITRES.map(({ id, titre }) => (
              <li key={id}><a href={`#${id}`}>{titre}</a></li>
            ))}
          </ul>
        </Carte>
        <div className="tutoriel__chapitres">
          {CHAPITRES.map(({ id, titre, contenu, liens }) => (
            <Carte balise="section" className="tutoriel__chapitre" key={id} aria-labelledby={id}>
              <h2 id={id} tabIndex={-1}>{titre}</h2>
              {contenu}
              {liens && (
                <ul className="tutoriel__liens" aria-label={`Raccourcis pour ${titre.toLowerCase()}`} role="list">
                  {liens.map(([chemin, libelle]) => <li key={chemin}><Link to={chemin}>{libelle}</Link></li>)}
                </ul>
              )}
            </Carte>
          ))}
        </div>
      </div>
    </section>
  )
}
