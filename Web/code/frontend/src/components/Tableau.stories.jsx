import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import Tableau from './Tableau'
import Montant from './Montant'
import { BlocBudgets, TableauComparaison, TableauRepartition } from './BlocsAnalyse'

const meta = preview.meta({ component: Tableau })
const usd = montant => ({ montant, devise: 'USD' })

export const Registre = meta.story({
  args: { titre: 'Mouvements du compte', masquerTitre: true },
  render: args => (
    <main>
      {['light', 'dark'].map(theme => (
        <section key={theme} data-theme={theme}>
          <Tableau {...args} titre={args.titre + (theme === 'light' ? ' — thème clair' : ' — thème sombre')}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Libellé</th>
                <th scope="col" className="montant-cellule">Montant</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>12/06/2026</td>
                <th scope="row">Virement reçu</th>
                <td className="montant-cellule"><Montant {...usd('1250.00')} signe /></td>
              </tr>
              <tr>
                <td>13/06/2026</td>
                <th scope="row">Entretien du logement</th>
                <td className="montant-cellule"><Montant {...usd('-82.50')} signe /></td>
              </tr>
            </tbody>
          </Tableau>
        </section>
      ))}
    </main>
  ),
  play: async ({ canvas, userEvent, args }) => {
    const tables = canvas.getAllByRole('table', { name: /Mouvements du compte/ })
    await expect(tables).toHaveLength(2)
    await userEvent.tab()
    await expect(canvas.getByRole('region', { name: args.titre + ' — thème clair' })).toHaveFocus()
  },
})

export const Comparaison = meta.story({
  render: () => (
    <TableauComparaison lignes={[{
      libelle: 'Transports', montant_a: usd('120.00'), montant_b: usd('150.00'),
      variation: usd('30.00'), variation_pct: '25', classe: 'HAUSSE', classement: 1,
    }]} />
  ),
})

export const Repartition = meta.story({
  name: 'Répartition',
  render: () => (
    <TableauRepartition lignes={[
      { libelle: 'Alimentation', montant: usd('175.00'), pourcentage: '70' },
      { libelle: 'Transport', montant: usd('75.00'), pourcentage: '30' },
    ]} />
  ),
})

export const SansDonnees = meta.story({
  name: 'Sans données',
  render: () => <TableauRepartition lignes={[]} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Aucune dépense sur cette période.')).toBeVisible()
    await expect(canvas.queryByRole('table')).not.toBeInTheDocument()
  },
})

export const Depassements = meta.story({
  name: 'Dépassements',
  render: () => (
    <BlocBudgets depassements={[{
      budget_id: 1, budget_libelle: 'Budget de juin', categorie: 'Transports',
      limite: usd('120.00'), depense: usd('150.00'), depassement: usd('30.00'), recurrent: true,
    }]} />
  ),
})
