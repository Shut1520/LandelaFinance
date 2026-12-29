import { useState } from 'react'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import PremierLancement from './PremierLancement.jsx'

const CODE_EXEMPLE = 'TEST-0000-ABCD-0000'

function Exemple({ codeInitial, surCreer, surTerminer }) {
  const [code, setCode] = useState(codeInitial)
  return <PremierLancement code={code}
    surCreer={async identifiants => setCode(await surCreer(identifiants))}
    surTerminer={surTerminer} />
}

const meta = preview.meta({
  component: PremierLancement,
  args: { surCreer: fn(async () => CODE_EXEMPLE), surTerminer: fn() },
  decorators: [(Story, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <style>{base}</style>
      <Story />
    </Theme>
  )],
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
    compact: { name: 'Téléphone compact', styles: { width: '320px', height: '480px' } },
  } } },
  render: args => <Exemple {...args} />,
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'mobile' }, apparence: 'light' } })

async function remplir(canvas, userEvent, motDePasse = 'exemple-fictif-1', confirmation = motDePasse) {
  await userEvent.type(canvas.getByLabelText('Nom d’utilisateur'), 'lea')
  await userEvent.type(canvas.getByLabelText('Mot de passe', { exact: true }), motDePasse)
  await userEvent.type(canvas.getByLabelText('Confirmer le mot de passe'), confirmation)
}

export const Validation = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent, 'court', 'autre')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer l’accès' }))
    await expect(canvas.getByLabelText('Mot de passe', { exact: true })).toHaveAttribute('aria-invalid', 'true')
    await expect(canvas.getByText('Les deux mots de passe diffèrent.')).toBeVisible()
    await expect(args.surCreer).not.toHaveBeenCalled()
  },
})
export const CreationEnCours = meta.story({
  args: { surCreer: fn(() => new Promise(() => {})) },
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.keyboard('{Enter}{Enter}')
    await expect(await canvas.findByText('Création de l’accès en cours…')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Créer l’accès' })).toHaveAttribute('aria-disabled', 'true')
    await expect(args.surCreer).toHaveBeenCalledExactlyOnceWith({ nom_utilisateur: 'lea', mot_de_passe: 'exemple-fictif-1' })
    await expect(canvas.queryByText(CODE_EXEMPLE)).not.toBeInTheDocument()
  },
})
export const ValeurRefusee = meta.story({
  args: { surCreer: fn(async () => {
    throw Object.assign(new Error('Le nom est trop long.'), { champs: { nom_utilisateur: 'Le nom est trop long.' } })
  }) },
  play: async ({ canvas, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Créer l’accès' }))
    await expect(await canvas.findByText('Le nom est trop long.')).toBeVisible()
    await expect(canvas.getByLabelText('Nom d’utilisateur')).toHaveValue('lea')
  },
})
export const ServeurIndisponible = meta.story({
  args: { surCreer: fn(async () => {
    throw Object.assign(new Error('Le serveur ne répond pas.'), { code: 'RESEAU' })
  }) },
  play: async ({ canvas, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Créer l’accès' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(/ne répond pas/i)
    await expect(canvas.getByRole('button', { name: 'Créer l’accès' })).not.toHaveAttribute('aria-disabled')
  },
})
export const CodeSurMobile = meta.story({
  args: { codeInitial: CODE_EXEMPLE },
  globals: { viewport: { value: 'compact' }, apparence: 'dark' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(CODE_EXEMPLE)).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Continuer vers LandelaFinance' })).toBeDisabled()
    await expect(canvas.getByRole('heading', { name: 'Votre code de récupération' })).toHaveFocus()
  },
})
export const AccesCree = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Créer l’accès' }))
    await expect(await canvas.findByText(CODE_EXEMPLE)).toBeVisible()
    await expect(canvas.getByRole('heading', { name: 'Votre code de récupération' })).toHaveFocus()
    await expect(canvas.queryByLabelText('Mot de passe', { exact: true })).not.toBeInTheDocument()
    const continuer = canvas.getByRole('button', { name: 'Continuer vers LandelaFinance' })
    await expect(continuer).toBeDisabled()
    await expect(args.surTerminer).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('checkbox', { name: 'J’ai noté ce code' }))
    await userEvent.click(continuer)
    await expect(args.surTerminer).toHaveBeenCalledTimes(1)
  },
})
