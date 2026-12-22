import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import './accueil.css'

const chapitres = [
  ['Couleurs', 'couleurs--palette', 'Réserve les 45 nuances à la définition des thèmes. Dans un écran, choisis une couleur selon son rôle.', 'color: var(--lf-text-primary)'],
  ['Thèmes', 'thèmes--comparaison', 'Associe le fond d’action au texte prévu pour cet accent. Garde un libellé explicite pour chaque statut.', 'background: var(--lf-accent-primary); color: var(--lf-accent-foreground)'],
  ['Typographie', 'typographie--comparaison', 'Réserve le style Display au montant dominant. Aligne les colonnes de montants à droite et conserve la devise.', 'font: var(--lf-font-display); font-variant-numeric: var(--lf-numeric)'],
  ['Géométrie', 'géométrie--apercu', 'Choisis les espaces sur la base de 4 px. Utilise un rayon de 6 px pour les champs, 8 px pour les conteneurs et 12 px pour les fenêtres modales.', 'padding: var(--lf-space-16); border-radius: var(--lf-radius-container)'],
  ['Iconographie', 'iconographie--catalogue', 'Importe les icônes Lucide par leur nom. Si le texte décrit déjà l’action, masque le dessin aux lecteurs d’écran.', '<Search className="lf-icon" aria-hidden="true" />'],
  ['Grilles', 'grilles--apercu', 'Applique la classe lf-grid au contenu après la navigation. La grille passe de 4 à 8 colonnes à 768 px, puis à 12 dès 1 024 px.', 'grid-column: 1 / -1'],
]

function Accueil() {
  return (
    <main className="lf-guide">
      <header>
        <span>LandelaFinance · V1.0</span>
        <h1>Guide des fondations</h1>
        <p>Utilise le sélecteur de thème de la barre d’outils pour vérifier les contrastes.
          Les comparaisons affichent toujours les deux thèmes.</p>
        <div aria-hidden="true">
          {['slate-600', 'ivory-200', 'ember-500', 'neutral-ink', 'neutral-silver'].map(nom =>
            <i key={nom} style={{ background: 'var(--lf-' + nom + ')' }} />)}
        </div>
      </header>
      <h2>Choisir les variables CSS</h2>
      <p>Les variables sont chargées par <code>src/styles/tokens/index.css</code> dans l’application et Storybook.</p>
      <ol>
        {chapitres.map(([titre, id, conseil, exemple]) => (
          <li key={id}>
            <a target="_top" href={'./?path=/story/fondations-' + id}>
              {titre} <span aria-hidden="true">→</span>
            </a>
            <div>
              <p>{conseil}</p>
              <code>{exemple}</code>
            </div>
          </li>
        ))}
      </ol>
    </main>
  )
}

const meta = preview.meta({ component: Accueil })
export const Guide = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('link')).toHaveLength(chapitres.length)
    for (const [titre, id] of chapitres) {
      await expect(canvas.getByRole('link', { name: titre })).toHaveAttribute('href', './?path=/story/fondations-' + id)
    }
  },
})
