import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageAlertes from './PageAlertes.jsx'

afterEach(() => vi.unstubAllGlobals())

const ALERTE = {
  id: 1, type_alerte: 'BUDGET_DEPASSE', budget_id: 1, niveau: 'CRITIQUE',
  message: 'Budget dépassé.', creee_le: '2026-12-08T12:00:00Z', statut: 'ACTIVE', resolue_le: null,
}
const CREATION = { id: 1, date_heure: '2026-12-08T12:00:00Z', ancien_niveau: null, nouveau_niveau: 'CRITIQUE', commentaire: 'Création' }
const RESOLUTION = { id: 2, date_heure: '2026-12-09T08:30:00Z', ancien_niveau: 'CRITIQUE', nouveau_niveau: 'CRITIQUE', commentaire: 'Résolution' }

describe('Alertes (ALE-01 à ALE-03)', () => {
  it('affiche une alerte active et ne charge son historique qu’à l’ouverture', async () => {
    const evolution = vi.fn(() => [200, [CREATION]])
    simulerApi({
      'GET /alertes': () => [200, { elements: [ALERTE], curseur_suivant: null }],
      'GET /alertes/1/evolution': evolution,
    })
    rendreAvecFournisseurs(<PageAlertes />)

    expect(await screen.findByRole('heading', { name: 'Alertes' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Budget dépassé' })).toBeInTheDocument()
    expect(screen.getByText('Budget dépassé.')).toBeVisible()
    expect(screen.getByText('Critique', { selector: '.alertes__niveau' })).toBeVisible()
    expect(screen.getByText('Active', { selector: '.lf-badge' })).toBeVisible()
    expect(evolution).not.toHaveBeenCalled()
    const historique = screen.getByText('Historique', { selector: 'summary' })
    historique.focus()
    fireEvent.click(historique)
    expect(await screen.findByText('Création')).toBeVisible()
    expect(evolution).toHaveBeenCalledTimes(1)
    expect(historique).toHaveFocus()
  })

  it('actualise le statut et l’historique après une évaluation qui renvoie une liste vide', async () => {
    let resolue = false
    const evaluation = vi.fn(() => { resolue = true; return [200, []] })
    simulerApi({
      'GET /alertes': () => [200, { elements: [
        resolue ? { ...ALERTE, statut: 'RESOLUE', resolue_le: RESOLUTION.date_heure } : ALERTE,
      ], curseur_suivant: null }],
      'GET /alertes/1/evolution': () => [200, resolue ? [CREATION, RESOLUTION] : [CREATION]],
      'POST /alertes/evaluation': evaluation,
    })
    rendreAvecFournisseurs(<PageAlertes />)

    const historique = await screen.findByText('Historique', { selector: 'summary' })
    fireEvent.click(historique)
    await screen.findByText('Création')
    expect(evaluation).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Évaluer les alertes' }))
    expect(await screen.findByText('Évaluation terminée.')).toBeVisible()
    expect(screen.getByText('Résolue', { selector: '.lf-badge' })).toBeVisible()
    expect(screen.getByText('Résolution')).toBeVisible()
    expect(evaluation).toHaveBeenCalledTimes(1)
  })
})
