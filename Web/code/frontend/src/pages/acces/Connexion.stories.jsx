import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import Connexion from './Connexion.jsx'

const meta = preview.meta({
  component: Connexion,
  args: { surConnecter: fn(async () => {}), onMotDePasseOublie: fn() },
  decorators: [(Story, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <style>{base}</style>
      <Story />
    </Theme>
  )],
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
    compact: { name: 'Téléphone compact', styles: { width: '320px', height: '480px' } },
  } } },
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Connexion', level: 1 })).toBeVisible()
    await expect(canvas.getByLabelText('Nom d’utilisateur')).toHaveAttribute('autocomplete', 'username')
    const motDePasse = canvas.getByLabelText('Mot de passe')
    await expect(motDePasse).toHaveAttribute('type', 'password')
    await expect(motDePasse).toHaveAttribute('autocomplete', 'current-password')
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
})
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })
export const MobileCompact = meta.story({ globals: { viewport: { value: 'compact' }, apparence: 'dark' } })

async function saisir(canvas, userEvent) {
  await userEvent.type(canvas.getByLabelText('Nom d’utilisateur'), 'lea')
  await userEvent.type(canvas.getByLabelText('Mot de passe'), 'exemple-fictif-1')
}

export const ChampsObligatoires = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Se connecter' }))
    const nom = canvas.getByLabelText('Nom d’utilisateur')
    await expect(nom).toHaveAttribute('aria-invalid', 'true')
    await expect(nom).toHaveFocus()
    await expect(canvas.getByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true')
    await expect(args.surConnecter).not.toHaveBeenCalled()
  },
})
export const EnCours = meta.story({
  args: { surConnecter: fn(() => new Promise(() => {})) },
  play: async ({ canvas, args, userEvent }) => {
    await saisir(canvas, userEvent)
    await userEvent.keyboard('{Enter}{Enter}')
    await expect(await canvas.findByText('Connexion en cours…')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Se connecter' })).toHaveAttribute('aria-disabled', 'true')
    await expect(canvas.getByRole('button', { name: 'Mot de passe oublié ?' })).toBeDisabled()
    await expect(args.surConnecter).toHaveBeenCalledTimes(1)
  },
})
export const IdentifiantsRefuses = meta.story({
  args: { surConnecter: fn(async () => {
    throw Object.assign(new Error('Identifiants incorrects.'), { code: 'IDENTIFIANTS_INVALIDES' })
  }) },
  play: async ({ canvas, userEvent }) => {
    await saisir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Se connecter' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Identifiants incorrects.')
    await expect(canvas.getByRole('button', { name: 'Se connecter' })).not.toHaveAttribute('aria-disabled')
  },
})
export const DelaiImpose = meta.story({
  args: { surConnecter: fn(async () => {
    throw Object.assign(new Error('Trop d’essais.'), { code: 'DELAI_IMPOSE', details: { attente_secondes: 30 } })
  }) },
  play: async ({ canvas, userEvent }) => {
    await saisir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Se connecter' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Réessayez dans 30 secondes.')
  },
})
export const ServeurIndisponible = meta.story({
  args: { surConnecter: fn(async () => {
    throw Object.assign(new Error('Le serveur ne répond pas.'), { code: 'RESEAU' })
  }) },
  play: async ({ canvas, userEvent }) => {
    await saisir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Se connecter' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(/ne répond pas/i)
  },
})
export const MotDePasseOublie = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    const bouton = canvas.getByRole('button', { name: 'Mot de passe oublié ?' })
    bouton.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onMotDePasseOublie).toHaveBeenCalledTimes(1)
    await expect(args.surConnecter).not.toHaveBeenCalled()
  },
})
