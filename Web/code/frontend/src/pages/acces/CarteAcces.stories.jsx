import { expect } from 'storybook/test'
import Theme from '../../styles/themes/Theme'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import CarteAcces from './CarteAcces'

const meta = preview.meta({
  component: CarteAcces,
  decorators: [(Story, { globals }) => (
    <Theme key={globals.apparence} initial={globals.apparence} persistant={false}>
      <style>{base}</style>
      <Story />
    </Theme>
  )],
})

export const Marque = meta.story({})
export const PremierLancement = meta.story({
  args: { titre: 'Créer votre accès', intro: 'Choisissez le nom d’utilisateur et le mot de passe de votre accès à LandelaFinance.', afficherMarque: true, large: true },
})

export const Apparence = meta.story({
  args: { titre: 'Connexion', intro: 'Accédez à vos comptes.' },
  play: async ({ canvas, userEvent }) => {
    const controle = canvas.getByRole('combobox', { name: 'Thème' })
    const carte = canvas.getByRole('region', { name: 'Connexion' })
    const racine = document.documentElement
    const systeme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

    await userEvent.selectOptions(controle, 'light')
    await expect(racine).toHaveAttribute('data-theme', 'light')
    const clair = getComputedStyle(carte).color

    await userEvent.selectOptions(controle, 'dark')
    await expect(racine).toHaveAttribute('data-theme', 'dark')
    await expect(getComputedStyle(carte).color).not.toBe(clair)
    await expect(getComputedStyle(controle).colorScheme).toBe('dark')

    await userEvent.selectOptions(controle, 'system')
    await expect(racine).toHaveAttribute('data-theme', systeme)
  },
})

export const AvecMarque = meta.story({
  args: {
    titre: 'Connexion',
    afficherMarque: true,
    intro: 'Utilisez le nom d’utilisateur choisi à la création de votre accès.',
  },
})
