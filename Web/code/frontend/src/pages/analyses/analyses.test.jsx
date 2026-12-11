import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageAnalyses from './PageAnalyses.jsx'

afterEach(() => vi.unstubAllGlobals())

const PERIODE = { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' }

function ligne({ id = null, categorie = null, periode = null, montant = null }) {
  return {
    categorie_id: id,
    categorie,
    periode,
    revenus: null,
    depenses: montant,
    montant,
  }
}

describe('Analyses (ANA-01)', () => {
  it('affiche le total, le classement et la part de chaque poste', async () => {
    simulerApi({
      'GET /analyses/depenses': () => [200, {
        periode: PERIODE,
        lignes: [
          ligne({ id: 1, categorie: 'Alimentation', montant: { montant: '45.00', devise: 'USD' } }),
          ligne({ id: 2, categorie: 'Transport', montant: { montant: '15.00', devise: 'USD' } }),
        ],
        total: { montant: '60.00', devise: 'USD' },
      }],
    })
    rendreAvecFournisseurs(<PageAnalyses />)

    expect(await screen.findByRole('heading', { name: 'Analyses' })).toBeInTheDocument()
    expect(await screen.findByText('Total des dépenses')).toBeInTheDocument()
    expect(await screen.findAllByText('Alimentation')).toHaveLength(2)
    expect(screen.getByText('Transport')).toBeInTheDocument()
    expect(screen.getByText('75 % du total')).toBeInTheDocument()
    expect(screen.getByText('25 % du total')).toBeInTheDocument()
    expect(screen.getByText(/Poste le plus élevé/)).toBeInTheDocument()
  })

  it('regroupe par nature et signale les taux manquants sans faux zéro', async () => {
    let appels = 0
    const espion = simulerApi({
      'GET /analyses/depenses': () => {
        appels += 1
        if (appels === 1) {
          return [200, {
            periode: PERIODE,
            lignes: [ligne({ id: 1, categorie: 'Alimentation', montant: { montant: '45.00', devise: 'USD' } })],
            total: { montant: '45.00', devise: 'USD' },
          }]
        }
        return [200, {
          periode: PERIODE,
          lignes: [
            ligne({ categorie: 'NECESSAIRE', montant: { montant: '45.00', devise: 'USD' } }),
            ligne({ categorie: 'IMPULSIVE', montant: null }),
          ],
          total: null,
        }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageAnalyses />)

    await screen.findAllByText('Alimentation')
    await utilisateur.selectOptions(screen.getByLabelText('Grouper par'), 'NATURE')

    expect(await screen.findAllByText('Nécessaire')).toHaveLength(2)
    expect(screen.getByText('Impulsive')).toBeInTheDocument()
    expect(screen.getAllByText('Taux manquant')).toHaveLength(2)
    expect(screen.getByText(
      'Certaines dépenses ne sont pas converties : un taux de change USD/CDF est requis.',
    )).toHaveAttribute('role', 'status')
    expect(espion.mock.calls.some(([url]) => String(url).includes('groupe=NATURE'))).toBe(true)
    expect(String(espion.mock.calls.at(-1)[0])).toContain('net=true')
  })

  it('demande les deux dates avant de charger une période personnalisée', async () => {
    simulerApi({ 'GET /analyses/depenses': () => [200, { periode: PERIODE, lignes: [], total: null }] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageAnalyses />)

    await utilisateur.selectOptions(await screen.findByLabelText('Période'), 'PERSONNALISEE')
    expect(screen.getByText('Choisissez les deux dates de la période.')).toBeInTheDocument()
  })

  it('affiche le pourcentage renvoyé par le serveur (contrat 1.4.0)', async () => {
    simulerApi({
      'GET /analyses/depenses': () => [200, {
        periode: PERIODE,
        lignes: [
          { ...ligne({ id: 1, categorie: 'Alimentation', montant: { montant: '45.00', devise: 'USD' } }), groupe: 'CATEGORIE', libelle: 'Alimentation', pourcentage: '75.00' },
          { ...ligne({ id: 2, categorie: 'Transport', montant: { montant: '15.00', devise: 'USD' } }), groupe: 'CATEGORIE', libelle: 'Transport', pourcentage: '25.00' },
        ],
        total: { montant: '60.00', devise: 'USD' },
      }],
    })
    rendreAvecFournisseurs(<PageAnalyses />)

    expect(await screen.findByText('75,00 % du total')).toBeInTheDocument()
    expect(screen.getByText('25,00 % du total')).toBeInTheDocument()
  })
})
