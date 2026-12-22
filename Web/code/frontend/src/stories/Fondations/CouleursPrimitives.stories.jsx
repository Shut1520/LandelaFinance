import preview from '../../../.storybook/preview'
import { expect } from 'storybook/test'
import '../../styles/tokens/index.css'
import source from '../../styles/tokens/primitives.css?raw'
import './nuancier.css'

const familles = {
  slate: 'Slate', ivory: 'Ivory', ember: 'Ember',
  neutral: 'Neutres', support: 'Couleurs de support',
}
const couleurs = [...source.matchAll(/(--lf-([a-z]+)-[\w-]+):\s*(#[\da-f]{6});/gi)]

function Nuancier() {
  return (
    <main className="lf-nuancier">
      <h1>Couleurs primitives</h1>
      <p>LandelaFinance · V1.0 · {couleurs.length} nuances</p>
      {Object.entries(familles).map(([id, titre]) => (
        <section key={id}>
          <h2>{titre}</h2>
          <ul>
            {couleurs.filter(([, , groupe]) => groupe === id).map(([, nom, , hex]) => (
              <li key={nom}>
                <span aria-hidden="true" style={{ backgroundColor: 'var(' + nom + ')' }} />
                <code>{nom}</code>
                <strong>{hex}</strong>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}

const meta = preview.meta({ title: 'Fondations/Couleurs', component: Nuancier })

export const Palette = meta.story({
  play: async ({ canvas }) => {
    const nuances = canvas.getAllByRole('listitem')
    await expect(nuances).toHaveLength(45)
    const styles = getComputedStyle(document.documentElement)
    for (const [, nom, , hex] of couleurs) {
      await expect(styles.getPropertyValue(nom).trim().toUpperCase()).toBe(hex.toUpperCase())
    }
  },
})
