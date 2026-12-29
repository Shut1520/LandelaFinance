import { useState } from 'react'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import Connexion from './Connexion.jsx'
import RecuperationAcces from './RecuperationAcces.jsx'

const ANCIEN_EXEMPLE = 'TEST-0000-AAAA-0000'
const NOUVEL_EXEMPLE = 'TEST-0000-BBBB-0000'

function Exemple({ codeInitial, surRecuperer, surRetour, afficherConnexion }) {
  const [nouveauCode, setCode] = useState(codeInitial)
  const [retour, setRetour] = useState(false)
  if (retour) return <Connexion focusTitre surConnecter={async () => {}} onMotDePasseOublie={() => setRetour(false)} />
  return (
    <RecuperationAcces nouveauCode={nouveauCode}
      surRecuperer={async identifiants => setCode(await surRecuperer(identifiants))}
      surRetour={() => { surRetour(); if (afficherConnexion) setRetour(true) }} />
  )
}

const meta = preview.meta({
  component: RecuperationAcces,
  args: { surRecuperer: fn(async () => NOUVEL_EXEMPLE), surRetour: fn() },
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

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Retrouver l’accès' })).toHaveFocus()
    const code = canvas.getByLabelText('Code de récupération')
    await expect(code).toHaveAttribute('autocomplete', 'off')
    await expect(code).toHaveAttribute('spellcheck', 'false')
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
})
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'mobile' }, apparence: 'light' } })

async function remplir(canvas, userEvent, confirmation = 'exemple-fictif-1') {
  await userEvent.type(canvas.getByLabelText('Code de récupération'), ANCIEN_EXEMPLE)
  await userEvent.type(canvas.getByLabelText('Nouveau mot de passe', { exact: true }), 'exemple-fictif-1')
  await userEvent.type(canvas.getByLabelText('Confirmer le mot de passe'), confirmation)
}
export const ConfirmationDifferente = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent, 'autre-exemple')
    await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
    await expect(canvas.getByText('Les deux mots de passe diffèrent.')).toBeVisible()
    await expect(args.surRecuperer).not.toHaveBeenCalled()
  },
})
export const CodeRefuse = meta.story({
  args: { surRecuperer: fn(async () => {
    throw Object.assign(new Error('Identifiants incorrects.'), { code: 'IDENTIFIANTS_INVALIDES' })
  }) },
  play: async ({ canvas, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
    await expect(await canvas.findByText('Code de récupération incorrect.')).toBeVisible()
    const code = canvas.getByLabelText('Code de récupération')
    await expect(code).toHaveAttribute('aria-invalid', 'true')
    await expect(code).toHaveFocus()
    await expect(code).toHaveValue(ANCIEN_EXEMPLE)
    await expect(canvas.queryByText(NOUVEL_EXEMPLE)).not.toBeInTheDocument()
  },
})
export const EnCours = meta.story({
  args: { surRecuperer: fn(() => new Promise(() => {})) },
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.keyboard('{Enter}{Enter}')
    await expect(await canvas.findByText('Changement du mot de passe en cours…')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Changer le mot de passe' })).toHaveAttribute('aria-disabled', 'true')
    await expect(canvas.getByRole('button', { name: 'Retour à la connexion' })).toBeDisabled()
    await expect(args.surRecuperer).toHaveBeenCalledExactlyOnceWith({
      code_recuperation: ANCIEN_EXEMPLE, nouveau_mot_de_passe: 'exemple-fictif-1',
    })
  },
})
export const ErreurReseau = meta.story({
  args: { surRecuperer: fn(async () => {
    throw Object.assign(new Error('Le serveur ne répond pas.'), { code: 'RESEAU' })
  }) },
  play: async ({ canvas, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent(/ne répond pas/i)
    await expect(canvas.getByRole('button', { name: 'Retour à la connexion' })).toBeEnabled()
  },
})
export const DelaiImpose = meta.story({
  args: { surRecuperer: fn(async () => {
    throw Object.assign(new Error('Trop d’essais.'), { code: 'DELAI_IMPOSE', details: { attente_secondes: 30 } })
  }) },
  play: async ({ canvas, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Réessayez dans 30 secondes.')
  },
})
export const NouveauCodeSurMobile = meta.story({
  args: { codeInitial: NOUVEL_EXEMPLE },
  globals: { viewport: { value: 'compact' }, apparence: 'dark' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(NOUVEL_EXEMPLE)).toBeVisible()
    await expect(canvas.getByRole('heading', { name: 'Votre code de récupération' })).toHaveFocus()
    await expect(canvas.getByRole('button', { name: 'Retour à la connexion' })).toBeDisabled()
  },
})
export const RecuperationReussie = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
    await expect(await canvas.findByText(NOUVEL_EXEMPLE)).toBeVisible()
    await expect(canvas.queryByLabelText('Code de récupération')).not.toBeInTheDocument()
    await expect(canvas.queryByText(ANCIEN_EXEMPLE)).not.toBeInTheDocument()
    const retour = canvas.getByRole('button', { name: 'Retour à la connexion' })
    await expect(retour).toBeDisabled()
    await userEvent.click(canvas.getByRole('checkbox', { name: 'J’ai noté ce code' }))
    await userEvent.click(retour)
    await expect(args.surRetour).toHaveBeenCalledTimes(1)
  },
})
export const RetourClavier = meta.story({
  args: { afficherConnexion: true },
  play: async ({ canvas, args, userEvent }) => {
    await remplir(canvas, userEvent)
    const retour = canvas.getByRole('button', { name: 'Retour à la connexion' })
    retour.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('heading', { name: 'Connexion', exact: true })).toHaveFocus()
    await expect(canvas.getByLabelText('Mot de passe', { exact: true })).toHaveValue('')
    await expect(args.surRetour).toHaveBeenCalledTimes(1)
    await expect(args.surRecuperer).not.toHaveBeenCalled()
  },
})
