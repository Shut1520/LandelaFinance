import { Plus, Search, Trash2 } from 'lucide-react'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Bouton from './Bouton'

const meta = preview.meta({
  component: Bouton,
  parameters: { layout: 'centered' },
  args: { children: 'Enregistrer', onClick: fn() },
  argTypes: {
    variante: { control: 'select', options: ['primaire', 'secondaire', 'danger', 'lien'] },
    icone: { control: false },
  },
})

export const Primaire = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Enregistrer' })
    await expect(bouton).toHaveAttribute('type', 'button')
    await userEvent.tab()
    await expect(bouton).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledTimes(1)
  },
})
export const Secondaire = meta.story({ args: { variante: 'secondaire', children: 'Annuler' } })
export const Danger = meta.story({ args: { variante: 'danger', children: 'Supprimer', icone: Trash2 } })
export const Lien = meta.story({ args: { variante: 'lien', children: 'Réinitialiser les filtres' } })
export const AvecIcone = meta.story({
  name: 'Avec icône',
  args: { icone: Plus, children: 'Nouvelle opération' },
})
export const IconeSeule = meta.story({
  name: 'Icône seule',
  args: { variante: 'secondaire', icone: Search, children: null, 'aria-label': 'Rechercher' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Rechercher' }))
    await expect(args.onClick).toHaveBeenCalledTimes(1)
  },
})
export const Desactive = meta.story({
  name: 'Désactivé',
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toBeDisabled()
  },
})
export const EnCours = meta.story({
  args: { enCours: true, children: 'Enregistrement…' },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button')
    await expect(bouton).toHaveAttribute('aria-busy', 'true')
    await expect(bouton).toBeDisabled()
    await userEvent.click(bouton)
    await expect(args.onClick).not.toHaveBeenCalled()
  },
})

export const Comparaison = meta.story({
  render: () => (
    <main style={{ display: 'grid', gap: 16, maxWidth: '100%' }}>
      {['light', 'dark'].map(theme => (
        <section key={theme} data-theme={theme} style={{
          padding: 'var(--lf-space-24)', background: 'var(--lf-background-surface)',
          color: 'var(--lf-text-primary)', borderRadius: 'var(--lf-radius-container)',
        }}>
          <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Bouton icone={Plus}>Nouvelle opération</Bouton>
            <Bouton variante="secondaire">Annuler</Bouton>
            <Bouton variante="danger" icone={Trash2}>Supprimer</Bouton>
            <Bouton variante="lien">Détails</Bouton>
            <Bouton variante="secondaire" icone={Search} aria-label="Rechercher" />
            <Bouton disabled>Indisponible</Bouton>
            <Bouton enCours>Enregistrement…</Bouton>
          </div>
        </section>
      ))}
    </main>
  ),
})
