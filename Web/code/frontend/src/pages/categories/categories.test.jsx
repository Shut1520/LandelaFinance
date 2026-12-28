import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageCategories from './PageCategories.jsx'

afterEach(() => vi.unstubAllGlobals())

const ALIMENTATION = { id: 1, nom: 'Alimentation', sens: 'DEPENSE', personnalisee: false, active: true }
const JARDIN = { id: 16, nom: 'Jardin', sens: 'DEPENSE', personnalisee: true, active: true }

describe('Catégories (CAT-01 à CAT-05)', () => {
  it('liste les catégories, crée une catégorie et affiche son nouvel état', async () => {
    let liste = [ALIMENTATION]
    const api = simulerApi({
      'GET /categories': () => [200, liste],
      'POST /categories': () => { liste = [ALIMENTATION, JARDIN]; return [201, JARDIN] },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageCategories />)

    expect(await screen.findByRole('rowheader', { name: 'Alimentation' })).toBeInTheDocument()
    await utilisateur.type(screen.getByRole('textbox', { name: 'Nom' }), 'Jardin')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer la catégorie' }))

    expect(await screen.findByRole('rowheader', { name: 'Jardin' })).toBeInTheDocument()
    expect(api.mock.calls.some(([url, options]) =>
      String(url).endsWith('/categories') && options?.method === 'POST')).toBe(true)
    expect(document.title).toBe('Catégories · LandelaFinance')
  })

  it('renomme puis désactive une catégorie personnalisée', async () => {
    let liste = [JARDIN]
    simulerApi({
      'GET /categories': () => [200, liste],
      'PATCH /categories/16': () => { liste = [{ ...JARDIN, nom: 'Potager' }]; return [200, liste[0]] },
      'POST /categories/16/desactivation': () => { liste = [{ ...JARDIN, active: false }]; return [200, liste[0]] },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageCategories />)

    await utilisateur.click(await screen.findByRole('button', { name: 'Renommer Jardin' }))
    const boite = await screen.findByRole('dialog')
    const champ = within(boite).getByRole('textbox', { name: 'Nouveau nom' })
    await utilisateur.clear(champ)
    await utilisateur.type(champ, 'Potager')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Renommer' }))
    expect(await screen.findByRole('rowheader', { name: 'Potager' })).toBeInTheDocument()

    await utilisateur.click(screen.getByRole('button', { name: 'Désactiver Potager' }))
    const confirmation = await screen.findByRole('dialog')
    await utilisateur.click(within(confirmation).getByRole('button', { name: 'Désactiver' }))
    expect(await screen.findByText('Désactivée')).toBeInTheDocument()
  })

  it('masque les actions système et rend le focus au filtre quand une catégorie quitte la liste mobile', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }))
    let liste = [ALIMENTATION, JARDIN]
    simulerApi({
      'GET /categories': () => [200, liste],
      'POST /categories/16/desactivation': () => {
        liste = [ALIMENTATION]
        return [200, { ...JARDIN, active: false }]
      },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageCategories />)
    const registre = await screen.findByRole('list', { name: 'Catégories' })
    const [origineSysteme] = within(registre).getAllByRole('listitem')
    expect(origineSysteme).toHaveTextContent('Par défaut')
    expect(within(origineSysteme).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await utilisateur.click(within(registre).getByRole('button', { name: 'Désactiver Jardin' }))
    const confirmation = screen.getByRole('dialog', { name: 'Désactiver « Jardin » ?' })
    await utilisateur.click(within(confirmation).getByRole('button', { name: 'Désactiver' }))
    expect(await screen.findByText('« Jardin » désactivée.')).toBeInTheDocument()
    expect(screen.queryByText('Jardin', { exact: true })).not.toBeInTheDocument()
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Actives' })).toHaveFocus())
  })

  it('filtre revenus et désactivées', async () => {
    const api = simulerApi({
      'GET /categories': () => [200, [{ id: 13, nom: 'Salaire', sens: 'REVENU', personnalisee: false, active: true }]],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageCategories />)

    await utilisateur.click(await screen.findByRole('button', { name: 'Revenus' }))
    await utilisateur.click(screen.getByRole('button', { name: 'Désactivées' }))
    await vi.waitFor(() => {
      const appels = api.mock.calls.map(([url, options]) => [new URL(url), options])
      expect(appels.some(([url]) => url.searchParams.get('sens') === 'REVENU')).toBe(true)
      expect(appels.some(([url]) => url.searchParams.get('active') === 'false')).toBe(true)
    })
  })
})
