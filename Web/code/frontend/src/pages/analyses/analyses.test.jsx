import { fireEvent, screen } from '@testing-library/react'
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
    expect(screen.getByRole('rowheader', { name: 'Transport' })).toBeInTheDocument()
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

    expect(await screen.findByRole('rowheader', { name: 'Nécessaire' })).toBeVisible()
    expect(screen.queryByText('Poste le plus élevé')).not.toBeInTheDocument()
    expect(screen.getByText('Impulsive')).toBeInTheDocument()
    expect(screen.getAllByText('Taux manquant')).toHaveLength(2)
    expect(screen.getByRole('status')).toHaveTextContent('Le taux USD/CDF manque pour convertir certaines dépenses.')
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

  it('bloque les dates inversées et transmet le mode brut avec la plage corrigée', async () => {
    const espion = simulerApi({
      'GET /analyses/depenses': () => [200, { periode: PERIODE, lignes: [], total: { montant: '0.00', devise: 'USD' } }],
    })
    rendreAvecFournisseurs(<PageAnalyses />)
    await screen.findByText('Aucune dépense sur cette période.')
    const appelsAvant = espion.mock.calls.length
    fireEvent.change(screen.getByLabelText('Période'), { target: { value: 'PERSONNALISEE' } })
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-12-12' } })
    const fin = screen.getByLabelText('Au')
    fireEvent.change(fin, { target: { value: '2026-12-11' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Déduire les remboursements' }))
    expect(fin).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByRole('heading', { name: 'Résultats' })).not.toBeInTheDocument()
    expect(espion).toHaveBeenCalledTimes(appelsAvant)

    fireEvent.change(fin, { target: { value: '2026-12-12' } })
    expect(await screen.findByText('Dépenses brutes')).toBeVisible()
    const [url] = espion.mock.calls.at(-1)
    expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
      periode: 'PERSONNALISEE', debut: '2026-12-12', fin: '2026-12-12', net: 'false',
    })
  })

  it('affiche les parts négatives et supérieures à 100 % sans les rabattre dans le graphique', async () => {
    simulerApi({
      'GET /analyses/depenses': () => [200, {
        periode: PERIODE,
        lignes: [
          { ...ligne({ id: 1, categorie: 'Alimentation', montant: { montant: '60.00', devise: 'USD' } }), pourcentage: '120.00' },
          { ...ligne({ id: 2, categorie: 'Transport', montant: { montant: '-10.00', devise: 'USD' } }), pourcentage: '-20.00' },
        ],
        total: { montant: '50.00', devise: 'USD' },
      }],
    })
    rendreAvecFournisseurs(<PageAnalyses />)
    expect(await screen.findByText('120,00 % du total')).toBeVisible()
    expect(screen.getByText('-20,00 % du total')).toBeVisible()
    expect(screen.queryByText('Poste le plus élevé')).not.toBeInTheDocument()
  })
})
