import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import Transactions, { DialogueAnnulationTransaction } from './Transactions'

const operations = [
  { id: 1, description: 'Courses de la semaine', type_operation: 'DEPENSE', date_operation: '2026-06-18',
    montant: { montant: '82.50', devise: 'USD' }, statut: 'ACTIVE' },
  { id: 2, description: 'Virement vers le compte courant', type_operation: 'TRANSFERT', date_operation: '2026-06-17',
    montant: { montant: '125000', devise: 'CDF' }, statut: 'ANNULEE' },
  { id: 3, description: 'Remboursement des frais de transport du mois précédent', type_operation: 'REMBOURSEMENT_DEPENSE',
    date_operation: '2026-06-15', montant: { montant: '2500000', devise: 'CDF' }, statut: 'ACTIVE' },
]
const page = elements => ({ elements })
const succes = { data: { pages: [page(operations)] } }
const dependances = { data: { annulable: true, effets: ['Les soldes seront recalculés.'] } }

function Exemple({ operations: requete, annulation, consequences, operationInitiale, texteInitial = '' }) {
  const [texte, modifier] = useState(texteInitial)
  const [operation, ouvrir] = useState(operationInitiale)
  return (
    <Transactions texte={texte} onChange={modifier} operations={requete} onAnnuler={ouvrir}>
      {operation && <DialogueAnnulationTransaction operation={operation} dependances={consequences}
        annulation={annulation} fermer={() => ouvrir(null)} />}
    </Transactions>
  )
}

const meta = preview.meta({
  component: Transactions,
  args: { operations: succes, annulation: { mutate: fn() }, consequences: dependances },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/transactions']}>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={null} />}>
          <Route path="/transactions" element={<Exemple {...args} />} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'dark' } })
export const Chargement = meta.story({ args: { operations: { isPending: true } } })
export const HistoriqueVide = meta.story({ args: { operations: { data: { pages: [page([])] } } } })
export const Erreur = meta.story({
  args: { operations: { isError: true, error: { message: 'Historique indisponible.' }, refetch: fn() } },
})
export const RechercheSansResultat = meta.story({
  name: 'Recherche sans résultat',
  args: { texteInitial: 'Loyer', operations: { data: { pages: [page([])] } } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Aucune transaction ne correspond à cette recherche.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Effacer' }))
    const champ = canvas.getByRole('textbox', { name: 'Rechercher' })
    await expect(champ).toHaveValue('')
    await expect(champ).toHaveFocus()
  },
})
export const Pagination = meta.story({
  args: { operations: { ...succes, hasNextPage: true, fetchNextPage: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Afficher plus' }))
    await expect(args.operations.fetchNextPage).toHaveBeenCalledTimes(1)
    await expect(canvas.getByText('Courses de la semaine')).toBeVisible()
  },
})
export const Annulation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler Courses de la semaine' }))
    const confirmer = canvas.getByRole('button', { name: 'Annuler définitivement' })
    await expect(confirmer).toBeDisabled()
    await expect(canvas.getByText('Les soldes seront recalculés.')).toBeVisible()
    await userEvent.type(canvas.getByRole('textbox', { name: 'Motif' }), 'Saisie en double')
    await userEvent.click(canvas.getByRole('checkbox'))
    await userEvent.click(confirmer)
    await expect(args.annulation.mutate).toHaveBeenCalledWith({ motif: 'Saisie en double', confirmation: true })
  },
})
