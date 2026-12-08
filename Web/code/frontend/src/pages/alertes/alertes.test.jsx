import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageAlertes from './PageAlertes.jsx'

afterEach(() => vi.unstubAllGlobals())

describe('Alertes (ALE-01 à ALE-03)', () => {
  it('affiche une alerte active et son historique', async () => {
    simulerApi({
      'GET /alertes': () => [200, { elements: [{
        id: 1,
        type_alerte: 'BUDGET_DEPASSE',
        budget_id: 1,
        niveau: 'CRITIQUE',
        message: 'Budget dépassé.',
        creee_le: '2026-12-08T12:00:00Z',
        statut: 'ACTIVE',
        resolue_le: null,
      }], curseur_suivant: null }],
      'GET /alertes/1/evolution': () => [200, [{
        id: 1,
        date_heure: '2026-12-08T12:00:00Z',
        ancien_niveau: null,
        nouveau_niveau: 'CRITIQUE',
        commentaire: 'Création',
      }]],
    })

    rendreAvecFournisseurs(<PageAlertes />)

    expect(await screen.findByRole('heading', { name: 'Alertes' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Budget dépassé' })).toBeInTheDocument()
    expect(screen.getByText('Budget dépassé.')).toBeInTheDocument()
  })
})
