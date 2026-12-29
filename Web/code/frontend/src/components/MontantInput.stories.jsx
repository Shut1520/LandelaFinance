import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Champ from './Champ'
import MontantInput from './MontantInput'

const meta = preview.meta({
  component: MontantInput,
  parameters: { layout: 'centered' },
  args: { onChange: fn(), decimales: 2 },
  render: args => (
    <Champ libelle={args.decimales === 0 ? 'Montant en CDF' : 'Montant en USD'}
      aide={args.decimales === 0 ? 'Nombre entier' : 'Deux décimales au maximum'}>
      <MontantInput key={args.decimales} {...args} />
    </Champ>
  ),
})

export const Dollars = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const saisie = canvas.getByRole('textbox', { name: 'Montant en USD' })
    await userEvent.type(saisie, '12,509')
    await expect(saisie).toHaveValue('12,50')
    await expect(args.onChange).toHaveBeenLastCalledWith('12.50')
  },
})
export const FrancsCongolais = meta.story({
  args: { decimales: 0 },
  play: async ({ canvas, userEvent, args }) => {
    const saisie = canvas.getByRole('textbox', { name: 'Montant en CDF' })
    await userEvent.type(saisie, '35000,')
    await expect(saisie).toHaveValue('35000')
    await expect(args.onChange).toHaveBeenLastCalledWith('35000')
  },
})
