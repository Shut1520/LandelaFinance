import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import AQualifier from './AQualifier'
import DialogueQualification from './DialogueQualification'

const entree = {
  id: 5, description: 'Versement reçu à identifier', date_operation: '2026-06-18',
  montant: { montant: '125.00', devise: 'USD' }, sens: 'ENTREE', compte_id: 1,
}
const sortie = {
  ...entree, id: 6, description: 'Paiement des fournitures et du transport', sens: 'SORTIE',
  montant: { montant: '150000', devise: 'CDF' },
}
const attente = elements => ({ data: { pages: [{ elements }] } })
const ressources = {
  categories: { data: [{ id: 3, nom: 'Autres opérations' }] },
  comptes: { data: { elements: [
    { id: 1, nom: 'Portefeuille', devises: [{ devise: 'USD' }] },
    { id: 2, nom: 'Compte courant', devises: [{ devise: 'CDF' }] },
  ] } },
  tiers: { data: { elements: [] } },
  engagements: { data: { elements: [{
    id: 8, sens: 'CREANCE', tiers: { nom: 'Tiers de démonstration' }, restant: { montant: '150.00', devise: 'USD' },
  }] } },
  depenses: { data: { elements: [{
    ...sortie, id: 9, montant: { montant: '150000', devise: 'CDF' },
  }] } },
}

function Exemple({ enAttente, initial, ressources, mutation }) {
  const [operation, ouvrir] = useState(initial ?? null)
  const [type, choisir] = useState(initial?.sens === 'SORTIE' ? 'DEPENSE' : 'REVENU')
  const nomCompte = id => id === 1 ? 'Portefeuille' : 'Compte courant'
  return (
    <AQualifier enAttente={enAttente} nomCompte={nomCompte} ouvrir={ligne => {
      choisir(ligne.sens === 'ENTREE' ? 'REVENU' : 'DEPENSE')
      ouvrir(ligne)
    }}>
      {operation && <DialogueQualification operation={operation} type={type} ressources={ressources}
        nomCompte={nomCompte} mutation={mutation} changerType={choisir} fermer={() => ouvrir(null)} />}
    </AQualifier>
  )
}

const meta = preview.meta({
  component: AQualifier,
  args: { enAttente: attente([entree, sortie]), ressources, mutation: { mutate: fn() } },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/a-qualifier']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/a-qualifier" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})
export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'dark' } })
export const Chargement = meta.story({ args: { enAttente: { isPending: true } } })
export const Vide = meta.story({ args: { enAttente: attente([]) } })
export const Erreur = meta.story({ args: { enAttente: { isError: true, error: { message: 'Liste indisponible.' }, refetch: fn() } } })

export const Qualification = meta.story({
  args: { enAttente: attente([entree]) },
  play: async ({ canvas, userEvent, args }) => {
    const declencheur = canvas.getByRole('button', { name: 'Qualifier', exact: true })
    await userEvent.click(declencheur)
    await expect(canvas.getByRole('heading', { name: 'Qualifier cette opération' })).toHaveFocus()
    const type = canvas.getByLabelText('Nature de l’opération')
    await userEvent.selectOptions(type, 'ENGAGEMENT_INITIAL')
    await expect(canvas.getByText(/Aucun tiers actif/)).toBeVisible()
    await userEvent.selectOptions(type, 'REMBOURSEMENT_ENGAGEMENT')
    await expect(canvas.getByLabelText('Engagement remboursé')).toBeVisible()
    await userEvent.selectOptions(type, 'REMBOURSEMENT_DEPENSE')
    await expect(canvas.getByLabelText('Dépense remboursée')).toBeVisible()
    await userEvent.selectOptions(type, 'TRANSFERT')
    await userEvent.selectOptions(canvas.getByLabelText('Compte de contrepartie'), '2')
    await userEvent.selectOptions(canvas.getByLabelText('Devise de contrepartie'), 'CDF')
    await userEvent.type(canvas.getByLabelText('Taux de change'), '2800')
    const action = within(canvas.getByRole('dialog')).getByRole('button', { name: 'Qualifier', exact: true })
    await userEvent.click(action)
    await expect(args.mutation.mutate).toHaveBeenCalledWith({
      type_operation: 'TRANSFERT', compte_contrepartie_id: 2, devise_contrepartie: 'CDF', taux: '2800',
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Fermer' }))
    await expect(declencheur).toHaveFocus()
  },
})

export const Rejet = meta.story({
  args: { enAttente: attente([entree]), initial: entree, mutation: {
    isError: true, error: { message: 'La qualification a été refusée.' }, mutate: fn(),
  } },
})

export const Sortie = meta.story({
  args: { enAttente: attente([sortie]), initial: sortie },
  play: async ({ canvas, userEvent, args }) => {
    const type = canvas.getByLabelText('Nature de l’opération')
    await expect(type).toHaveValue('DEPENSE')
    await expect(canvas.queryByRole('option', { name: 'Revenu', exact: true })).not.toBeInTheDocument()
    await userEvent.selectOptions(canvas.getByLabelText('Catégorie'), '3')
    const action = within(canvas.getByRole('dialog')).getByRole('button', { name: 'Qualifier', exact: true })
    await userEvent.click(action)
    await expect(args.mutation.mutate).toHaveBeenCalledWith({ type_operation: 'DEPENSE', categorie_id: 3, nature: 'NECESSAIRE' })
  },
})
