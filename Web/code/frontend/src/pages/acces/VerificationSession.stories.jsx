import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import VerificationSession from './VerificationSession.jsx'

const meta = preview.meta({
  component: VerificationSession,
  decorators: [(Story, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <style>{base}</style>
      <Story />
    </Theme>
  )],
  parameters: { viewport: { options: {
    mobile: { name: 'Téléphone compact', styles: { width: '320px', height: '480px' } },
  } } },
})

export const VerificationEnCours = meta.story({
  args: { requete: { isPending: true } },
  globals: { viewport: { value: 'mobile' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Vérification de la session' })).toBeVisible()
    await expect(canvas.getByRole('status')).toHaveTextContent('Vérification en cours…')
    await expect(canvas.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument()
  },
})

export const ErreurEtRelance = meta.story({
  args: { requete: { isError: true, error: { code: 'RESEAU' }, refetch: fn() } },
  globals: { viewport: { value: 'mobile' }, apparence: 'dark' },
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getByRole('heading', { name: 'Vérification de la session impossible' })).toHaveFocus()
    await expect(canvas.getByRole('alert')).toHaveTextContent(/ne répond pas/)
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Réessayer' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.requete.refetch).toHaveBeenCalledTimes(1)
  },
})
