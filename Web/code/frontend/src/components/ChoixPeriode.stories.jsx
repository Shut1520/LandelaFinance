import { useState } from 'react'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import ChoixPeriode from './ChoixPeriode'

const defaut = { periode: '', debut: '', fin: '' }
const juin = { periode: 'PERSONNALISEE', debut: '2026-06-01', fin: '2026-06-30' }

function Exemple({ valeur, onChange, erreurs }) {
  const [periode, modifier] = useState(valeur)
  return (
    <ChoixPeriode valeur={periode} erreurs={erreurs} onChange={suite => {
      modifier(suite)
      onChange(suite)
    }} />
  )
}

const meta = preview.meta({
  component: ChoixPeriode,
  args: { valeur: defaut, onChange: fn() },
  render: args => <Exemple {...args} />,
})

export const ParDefaut = meta.story({
  name: 'Par défaut',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Période' })).toHaveValue('')
    await expect(canvas.queryByLabelText('Du')).not.toBeInTheDocument()
  },
})

export const MoisCourant = meta.story({
  args: { valeur: { ...defaut, periode: 'MOIS_COURANT' } },
})

export const Personnalisee = meta.story({
  name: 'Période personnalisée',
  args: { valeur: juin },
  play: async ({ canvas, userEvent, args }) => {
    const choix = canvas.getByRole('combobox')
    await expect(canvas.getByLabelText('Du')).toHaveValue(juin.debut)
    await expect(canvas.getByLabelText('Au')).toHaveValue(juin.fin)
    await userEvent.selectOptions(choix, 'MOIS_PRECEDENT')
    await expect(args.onChange).toHaveBeenCalledWith({ ...defaut, periode: 'MOIS_PRECEDENT' })
    await expect(canvas.queryByLabelText('Du')).not.toBeInTheDocument()
    await userEvent.selectOptions(choix, 'PERSONNALISEE')
    await expect(canvas.getByLabelText('Du')).toHaveValue('')
    await expect(canvas.getByLabelText('Au')).toHaveValue('')
  },
})

export const DatesInvalides = meta.story({
  args: {
    valeur: { ...juin, fin: '2026-05-31' },
    erreurs: { fin: 'La date de fin doit être postérieure ou égale à la date de début.' },
  },
  play: async ({ canvas, args }) => {
    const fin = canvas.getByLabelText('Au')
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await expect(fin).toHaveAccessibleDescription(args.erreurs.fin)
  },
})
