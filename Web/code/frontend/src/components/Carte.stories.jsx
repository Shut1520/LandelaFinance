import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Carte from './Carte'
import Badge from './Badge'
import Bouton from './Bouton'
import Montant from './Montant'

const meta = preview.meta({ component: Carte })

export const Comparaison = meta.story({
  render: () => (
    <main className="lf-cartes">
      {['light', 'dark'].map(theme => (
        <Carte key={theme} data-theme={theme}>
          <header>
            <div>
              <h2>Fonds de sécurité</h2>
              <Badge ton="info">En cours</Badge>
            </div>
            <p>62 %</p>
          </header>
          <Montant montant="1240.00" devise="USD" /> sur <Montant montant="2000.00" devise="USD" />
          <progress aria-label="Épargne constituée" value={62} max={100} />
        </Carte>
      ))}
    </main>
  ),
})

export const Synthese = meta.story({
  name: 'Synthèse',
  args: { balise: 'section', 'aria-labelledby': 'titre-solde' },
  render: args => (
    <Carte {...args}>
      <h2 id="titre-solde">Épargne disponible</h2>
      <Montant montant="1240.00" devise="USD" taille="grande" />
    </Carte>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Épargne disponible' })).toBeVisible()
  },
})

export const AvecAction = meta.story({
  args: { onClick: fn() },
  render: ({ onClick, ...args }) => (
    <Carte {...args}>
      <header>
        <h2>Entretien du logement et remplacement des équipements électroménagers</h2>
        <Badge ton="attention">Reportée</Badge>
      </header>
      <Bouton variante="secondaire" onClick={onClick}>Modifier la prévision</Bouton>
    </Carte>
  ),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Modifier la prévision' }))
    await expect(args.onClick).toHaveBeenCalledTimes(1)
  },
})
