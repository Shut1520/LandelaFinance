import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import Badge from './Badge'
import './statuts-stories.css'

const meta = preview.meta({ component: Badge, parameters: { layout: 'centered' } })

export const Neutre = meta.story({ args: { children: 'Clôturé' } })
export const Information = meta.story({ args: { ton: 'info', children: 'En cours' } })
export const Succes = meta.story({ name: 'Succès', args: { ton: 'succes', children: 'Atteint' } })
export const Attention = meta.story({ args: { ton: 'attention', children: 'Reportée' } })
export const Danger = meta.story({ args: { ton: 'danger', children: 'En retard' } })
export const Comparaison = meta.story({
  render: () => (
    <main className="lf-statuts-demo">
      {['light', 'dark'].map(theme => (
        <section key={theme} data-theme={theme}>
          <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
          <div className="lf-statuts-ligne">
            <Badge>Clôturé</Badge>
            <Badge ton="info">En cours</Badge>
            <Badge ton="succes">Atteint</Badge>
            <Badge ton="attention">Reportée</Badge>
            <Badge ton="danger">En retard</Badge>
          </div>
        </section>
      ))}
    </main>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('En retard')).toHaveLength(2)
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
})
