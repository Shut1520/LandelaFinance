import { useState } from 'react'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Bouton from './Bouton'
import ConfirmDialog from './ConfirmDialog'

const meta = preview.meta({
  component: ConfirmDialog,
  args: {
    ouvert: true,
    titre: 'Désactiver ce compte ?',
    children: 'Le compte « Dépenses courantes » restera visible dans votre historique.',
    libelleConfirmer: 'Désactiver le compte',
    onConfirmer: fn(),
    onAnnuler: fn(),
  },
})

export const Confirmation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('dialog', { name: args.titre })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Garder' })).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: args.libelleConfirmer }))
    await expect(args.onConfirmer).toHaveBeenCalledTimes(1)
  },
})

export const ConfirmationBloquee = meta.story({
  name: 'Confirmation bloquée',
  args: {
    titre: 'Annuler cette opération ?',
    children: 'Un motif est nécessaire pour annuler cette opération.',
    libelleConfirmer: 'Annuler définitivement',
    confirmationPossible: false,
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: args.libelleConfirmer })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Garder' }))
    await expect(args.onAnnuler).toHaveBeenCalledTimes(1)
  },
})

export const EnCours = meta.story({
  args: { enCours: true, children: 'Désactivation du compte en cours…' },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Garder' })).toBeDisabled()
    const action = canvas.getByRole('button', { name: args.libelleConfirmer })
    await expect(action).toBeDisabled()
    await expect(action).toHaveAttribute('aria-busy', 'true')
  },
})

function Exemple({ ouvert, onAnnuler, onConfirmer, ...props }) {
  const [visible, afficher] = useState(ouvert)
  return (
    <>
      <Bouton onClick={() => afficher(true)}>Désactiver</Bouton>
      <ConfirmDialog {...props} ouvert={visible}
        onAnnuler={() => { onAnnuler(); afficher(false) }}
        onConfirmer={() => { onConfirmer(); afficher(false) }}
      />
    </>
  )
}

export const OuvertureEtRetour = meta.story({
  args: { ouvert: false },
  render: args => <Exemple {...args} />,
  play: async ({ canvas, userEvent }) => {
    const bouton = canvas.getByRole('button', { name: 'Désactiver' })
    await userEvent.click(bouton)
    await userEvent.click(canvas.getByRole('button', { name: 'Garder' }))
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()
    await expect(bouton).toHaveFocus()
  },
})

export const FocusSurTitre = meta.story({
  args: { ouvert: false, focusSurTitre: true, libelleAnnuler: 'Fermer' },
  render: args => <Exemple {...args} />,
  play: async ({ canvas, userEvent }) => {
    const bouton = canvas.getByRole('button', { name: 'Désactiver' })
    await userEvent.click(bouton)
    await expect(canvas.getByRole('heading', { level: 2 })).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: 'Fermer' }))
    await expect(bouton).toHaveFocus()
  },
})
