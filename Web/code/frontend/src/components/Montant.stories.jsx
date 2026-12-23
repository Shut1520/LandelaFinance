import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import Montant, { MontantOuNull } from './Montant'
import './montant-stories.css'

const meta = preview.meta({
  component: Montant,
  args: { montant: '1240.00', devise: 'USD' },
  parameters: { layout: 'centered' },
})

export const Standard = meta.story({})
export const Solde = meta.story({ args: { taille: 'grande' } })
export const Entree = meta.story({ name: 'Entrée', args: { montant: '95000', devise: 'CDF', signe: true } })
export const Sortie = meta.story({ args: { montant: '-35.50' } })
export const Zero = meta.story({ name: 'Zéro', args: { montant: '0.00', signe: true } })
export const ConversionIndisponible = meta.story({ render: () => <MontantOuNull montant={null} /> })
export const Comparaison = meta.story({
  parameters: { layout: 'fullscreen' },
  render: () => (
    <main className="lf-montants-demo">
      <h1>Montants et devises</h1>
      <p>Exemples fictifs · Les montants en USD et en CDF restent séparés.</p>
      <div>
        {['light', 'dark'].map(theme => (
          <section key={theme} data-theme={theme}>
            <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
            <dl>
              <dt>Solde disponible</dt>
              <dd><Montant montant="1240.00" devise="USD" taille="grande" /></dd>
              <dt>Entrée</dt>
              <dd><Montant montant="95000" devise="CDF" signe /></dd>
              <dt>Sortie</dt>
              <dd><Montant montant="-35.50" devise="USD" signe /></dd>
              <dt>Solde nul</dt>
              <dd><MontantOuNull montant={{ montant: '0.00', devise: 'USD' }} /></dd>
              <dt>Conversion</dt>
              <dd><MontantOuNull montant={null} /></dd>
              <dt>Moyenne</dt>
              <dd><MontantOuNull montant={null} indisponible="Sans données" /></dd>
            </dl>
          </section>
        ))}
      </div>
    </main>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('Taux manquant')).toHaveLength(2)
    await expect(canvas.getAllByText('Sans données')).toHaveLength(2)
    await expect(canvas.getAllByText('0,00')).toHaveLength(2)
    await expect(canvas.getAllByText('−35,50')).toHaveLength(2)
    await expect(canvas.getAllByText('+95 000')).toHaveLength(2)
  },
})
