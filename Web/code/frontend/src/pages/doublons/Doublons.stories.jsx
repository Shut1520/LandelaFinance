import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import Doublons, { DialogueFusionDoublon } from './Doublons'

const operation = {
  id: 11, type_operation: 'DEPENSE', date_operation: '2026-06-12',
  description: 'Entretien du logement', montant: { montant: '125.00', devise: 'USD' },
  categorie: { nom: 'Logement', sens: 'DEPENSE', active: true }, nature: 'NECESSAIRE',
}
const paire = {
  operation_a: operation,
  operation_b: { ...operation, id: 12, date_operation: '2026-06-13', description: 'Entretien du logement et achat de fournitures',
    note: 'Facture de juin', nature: 'UTILE' },
  description_similaire: true,
}

function Exemple({ doublons, decision, initial, fusionner, accepter }) {
  const [selection, ouvrir] = useState(initial ? paire : null)
  return (
    <Doublons doublons={doublons} decision={decision} ouvrir={ouvrir} accepter={accepter}>
      {selection && <DialogueFusionDoublon paire={selection} decision={decision}
        fermer={() => ouvrir(null)} fusionner={fusionner} />}
    </Doublons>
  )
}

const meta = preview.meta({
  component: Doublons,
  args: { doublons: { data: [paire] }, decision: {}, fusionner: fn(), accepter: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/doublons']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/doublons" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'dark' } })
export const Chargement = meta.story({ args: { doublons: { isPending: true } } })
export const Vide = meta.story({ args: { doublons: { data: [] } } })
export const Erreur = meta.story({ args: { doublons: { isError: true, error: { message: 'Comparaison indisponible.' }, refetch: fn() } } })
export const Fusion = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Fusionner' })
    await userEvent.click(bouton)
    const dialogue = within(canvas.getByRole('dialog'))
    await expect(dialogue.getByRole('heading', { name: 'Fusionner ce doublon ?' })).toHaveFocus()
    await userEvent.click(dialogue.getByRole('checkbox', { name: 'Note' }))
    await expect(dialogue.getByRole('region', { name: 'Valeurs après fusion' })).toHaveTextContent('Facture de juin')
    await expect(args.fusionner).not.toHaveBeenCalled()
    await userEvent.click(dialogue.getByRole('button', { name: 'Fusionner' }))
    await expect(args.fusionner).toHaveBeenCalledWith(['NOTE'])
  },
})
export const OperationsDistinctes = meta.story({
  name: 'Opérations distinctes',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'C’est légitime' }))
    await expect(args.accepter).toHaveBeenCalledWith(paire)
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()
  },
})
export const Rejet = meta.story({
  args: { initial: true, decision: { isError: true, error: { message: 'La fusion a été refusée.' } } },
})
