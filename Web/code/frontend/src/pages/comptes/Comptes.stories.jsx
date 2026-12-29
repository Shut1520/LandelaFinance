import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import Comptes, { DialogueDesactivationCompte } from './Comptes'

const montant = (montant, devise) => ({ montant, devise })
const ligne = (valeur, devise) => ({ devise, solde: montant(valeur, devise) })
const liste = [
  { id: 1, nom: 'Airtel Money', type_compte: 'MONNAIE_MOBILE', actif: true,
    devises: [ligne('75000', 'CDF'), ligne('120.00', 'USD')] },
  { id: 2, nom: 'M-Pesa', type_compte: 'MONNAIE_MOBILE', actif: true, devises: [ligne('0', 'CDF')] },
  { id: 3, nom: 'Réserve familiale', type_compte: 'EPARGNE', est_epargne: true, actif: true,
    devises: [ligne('350.00', 'USD')] },
  { id: 4, nom: 'Ancien compte', type_compte: 'BANQUE', actif: false, devises: [ligne('0.00', 'USD')] },
]
const soldes = [montant('75000', 'CDF'), montant('470.00', 'USD')]
const patrimoine = { data: {
  par_devise: soldes, total_reference: montant('496.79', 'USD'), taux_utilise: { taux: '2800' },
} }
const devises = { data: ['USD', 'CDF'].map(code => ({ code, active: true })) }

function Exemple({ comptes, confirmer, reactiver, retirer, ...props }) {
  const [etat, choisirEtat] = useState('actifs')
  const [selection, ouvrirDesactivation] = useState(null)
  const affiches = comptes ?? { data: { pages: [{
    elements: etat === 'tous' ? liste : liste.filter(compte => compte.actif === (etat === 'actifs')),
  }] } }
  return (
    <Comptes {...props} comptes={affiches} etat={etat} choisirEtat={choisirEtat}
      actions={{ ouvrirDesactivation, reactiver }} reactivation={{}}>
      {selection && <DialogueDesactivationCompte compte={selection} fermer={() => ouvrirDesactivation(null)}
        mutation={{ mutate: confirmer, ...retirer }} />}
    </Comptes>
  )
}

const meta = preview.meta({
  component: Comptes,
  args: { patrimoine, devises, confirmer: fn(), reactiver: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/comptes']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/comptes" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })
export const SansTaux = meta.story({
  name: 'Sans taux de change',
  args: { patrimoine: { data: { par_devise: soldes } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'fixer le taux' })).toHaveAttribute('href', '/taux-de-change')
  },
})
export const Vide = meta.story({ args: { comptes: { data: { pages: [{ elements: [] }] } }, patrimoine: { data: {} } } })
export const Chargement = meta.story({ args: { comptes: { isPending: true }, patrimoine: { isPending: true } } })
export const Erreur = meta.story({
  args: { comptes: { isError: true, error: { message: 'Comptes indisponibles.' }, refetch: fn() } },
})
export const Reactivation = meta.story({
  name: 'Réactivation',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Désactivés' }))
    await expect(canvas.getByRole('button', { name: 'Désactivés' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: 'Réactiver Ancien compte' }))
    await expect(args.reactiver).toHaveBeenCalledWith(4)
  },
})
export const Desactivation = meta.story({
  name: 'Désactivation',
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Désactiver Airtel Money' })
    await userEvent.click(bouton)
    const dialogue = within(canvas.getByRole('dialog'))
    await expect(dialogue.getByRole('heading')).toHaveFocus()
    await userEvent.click(dialogue.getByRole('button', { name: 'Garder' }))
    await expect(bouton).toHaveFocus()
    await userEvent.click(bouton)
    const confirmation = within(canvas.getByRole('dialog'))
    await userEvent.type(confirmation.getByLabelText('Motif (facultatif)'), '  Compte inutilisé  ')
    await userEvent.click(confirmation.getByRole('button', { name: 'Désactiver' }))
    await expect(args.confirmer).toHaveBeenCalledWith('Compte inutilisé')
  },
})
