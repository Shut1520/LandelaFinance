import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import DetailOperation from './DetailOperation'
import { DialogueAnnulationTransaction } from './Transactions'

const usd = montant => ({ montant, devise: 'USD' })
const cdf = montant => ({ montant, devise: 'CDF' })
const operation = {
  id: 12, description: 'Entretien du logement et réparations', type_operation: 'DEPENSE',
  date_operation: '2026-06-16', cree_le: '2026-06-17', statut: 'ACTIVE', montant: usd('245.00'),
  compte_id: 3, categorie: { nom: 'Logement' },
}
const donnees = {
  operation,
  restant_a_payer: usd('85.00'),
  depense_nette: usd('215.00'),
  paiements: [
    { id: 3, date_paiement: '2026-06-16', montant: usd('100.00'), montant_paye: usd('100.00') },
    { id: 4, date_paiement: '2026-06-18', montant: usd('60.00'), montant_paye: cdf('168000'), conversion: { taux: '2800.00' } },
  ],
  remboursements: [
    { operation_id: 13, date_operation: '2026-06-23', montant: cdf('84000'), montant_applique: usd('30.00') },
  ],
  allocations: [{ paiement_id: 3, source_id: 7, montant_depense: usd('100.00') }],
}

function Exemple({ confirmer, ...args }) {
  const [dialogue, ouvrir] = useState(false)
  return (
    <DetailOperation {...args} annuler={() => ouvrir(true)}>
      {dialogue && (
        <DialogueAnnulationTransaction
          operation={args.detail.data.operation}
          dependances={{ data: { annulable: true, effets: ['Les soldes seront recalculés.'] } }}
          annulation={{ mutate: confirmer }}
          fermer={() => ouvrir(false)}
        />
      )}
    </DetailOperation>
  )
}

const meta = preview.meta({
  component: DetailOperation,
  args: {
    detail: { data: donnees }, recherche: '?recherche=logement', modifier: fn(), reaffecter: fn(),
    sources: { data: [{ id: 7, description: 'Solde disponible' }] }, confirmer: fn(),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/transactions/12']}>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={null} />}>
          <Route path="/transactions/12" element={<Exemple {...args} />} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'dark' } })
export const Chargement = meta.story({ args: { detail: { isPending: true } } })
export const Introuvable = meta.story({ args: { detail: { isError: true, error: { code: 'NON_TROUVE' } } } })
export const Erreur = meta.story({
  args: { detail: { isError: true, error: { message: 'Impossible de charger le détail.' }, refetch: fn() } },
})
export const OperationAnnulee = meta.story({
  name: 'Opération annulée',
  args: { detail: { data: { ...donnees, operation: {
    ...operation, statut: 'ANNULEE', annule_le: '2026-06-24', motif_annulation: 'Saisie en double.',
  } } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Saisie en double.')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument()
    await expect(canvas.getByRole('link', { name: 'Retour aux transactions' }))
      .toHaveAttribute('href', '/transactions?recherche=logement')
  },
})
export const Annulation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler l’opération' }))
    const action = canvas.getByRole('button', { name: 'Annuler définitivement' })
    await expect(action).toBeDisabled()
    await expect(args.confirmer).not.toHaveBeenCalled()
    await userEvent.type(canvas.getByRole('textbox', { name: 'Motif' }), 'Saisie en double')
    await userEvent.click(canvas.getByRole('checkbox'))
    await userEvent.click(action)
    await expect(args.confirmer).toHaveBeenCalledWith({ motif: 'Saisie en double', confirmation: true })
  },
})
