import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import Alerte from './Alerte'
import './statuts-stories.css'

const meta = preview.meta({ component: Alerte, parameters: { layout: 'centered' } })
export const Information = meta.story({ args: { children: 'Aucune alerte pour ce filtre.' } })
export const Succes = meta.story({
  name: 'Succès',
  args: { ton: 'succes', children: 'Évaluation terminée.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Évaluation terminée.')
  },
})
export const Attention = meta.story({
  args: { ton: 'attention', titre: 'Taux manquant', children: 'La conversion en USD est indisponible.' },
})
export const Erreur = meta.story({
  args: { ton: 'danger', children: 'Échec de l’évaluation. Réessayez.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Échec de l’évaluation.')
  },
})
export const Comparaison = meta.story({
  render: () => (
    <main className="lf-statuts-demo">
      {['light', 'dark'].map(theme => (
        <section key={theme} data-theme={theme}>
          <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
          <Alerte role="note">Aucune alerte pour ce filtre.</Alerte>
          <Alerte role="note" ton="succes">Évaluation terminée.</Alerte>
          <Alerte role="note" ton="attention" titre="Taux manquant">La conversion en USD est indisponible.</Alerte>
          <Alerte role="note" ton="danger">Échec de l’évaluation. Réessayez.</Alerte>
        </section>
      ))}
    </main>
  ),
})
