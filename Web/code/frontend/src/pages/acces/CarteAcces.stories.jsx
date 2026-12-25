import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import CarteAcces from './CarteAcces'

const meta = preview.meta({
  component: CarteAcces,
  decorators: [Story => <><style>{base}</style><Story /></>],
})

export const Marque = meta.story({})
export const PremierLancement = meta.story({
  args: { titre: 'Bienvenue dans LandelaFinance', intro: 'Créez l’accès à votre application.' },
})
