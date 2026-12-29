import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import EtatRequete, { EtatVide } from './EtatRequete'

const meta = preview.meta({ component: EtatRequete })
const erreur = {
  isError: true,
  error: { message: 'Impossible de charger les comptes. Vérifiez votre connexion.' },
  refetch: fn(),
}

export const Chargement = meta.story({
  args: { requete: { isPending: true }, chargement: 'Chargement des comptes…' },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(args.chargement)
  },
})

export const Erreur = meta.story({
  args: { requete: erreur },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(args.requete.error.message)
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Réessayer' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.requete.refetch).toHaveBeenCalledTimes(1)
  },
})

export const ListeVide = meta.story({
  render: () => <EtatVide>Aucune transaction pour cette période.</EtatVide>,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Aucune transaction pour cette période.')
  },
})

export const ChargementSilencieux = meta.story({
  args: { requete: { isPending: true }, chargement: '' },
  render: args => (
    <div>
      <p>Sélectionnez une période pour afficher les transactions.</p>
      <EtatRequete {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('status')).not.toBeInTheDocument()
  },
})

export const DonneesConservees = meta.story({
  name: 'Données conservées',
  args: { requete: { ...erreur, data: ['Compte courant'] } },
  render: args => (
    <div>
      <EtatRequete {...args} />
      <p>{args.requete.data[0]}</p>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
    await expect(canvas.getByText('Compte courant')).toBeVisible()
  },
})
