import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PageComptes from './PageComptes.jsx'
import PageModifierCompte from './PageModifierCompte.jsx'
import PageMouvements from './PageMouvements.jsx'
import PageNouveauCompte from './PageNouveauCompte.jsx'

afterEach(() => vi.unstubAllGlobals())

const DEVISES = [
  { code: 'CDF', nom: 'Franc congolais', symbole: 'FC', decimales: 0, active: true },
  { code: 'USD', nom: 'Dollar américain', symbole: '$', decimales: 2, active: true },
]
const m = (montant, devise) => ({ montant, devise })
const ESPECES = {
  id: 1, nom: 'Espèces', type_compte: 'ESPECES', est_epargne: false, actif: true, cree_le: '2026-10-01T08:00:00Z',
  devises: [
    { devise: 'USD', solde: m('120.00', 'USD'), solde_initial: m('100.00', 'USD') },
    { devise: 'CDF', solde: m('85000', 'CDF'), solde_initial: m('0', 'CDF') },
  ],
}
const MPESA = {
  id: 2, nom: 'M-Pesa', type_compte: 'MONNAIE_MOBILE', est_epargne: false, actif: true, cree_le: '2026-10-01T08:00:00Z',
  devises: [{ devise: 'CDF', solde: m('150000', 'CDF'), solde_initial: m('150000', 'CDF') }],
}
const ANCIEN = { ...MPESA, id: 3, nom: 'Ancien compte', type_compte: 'BANQUE', actif: false, desactive_le: '2026-11-01T08:00:00Z' }
const PATRIMOINE = {
  par_devise: [m('235000', 'CDF'), m('120.00', 'USD')],
  total_reference: m('203.93', 'USD'),
  taux_utilise: { id: 4, devise_base: 'USD', devise_cible: 'CDF', taux: '2800.0000', fixe_le: '2026-10-12T08:00:00Z' },
}
const urlDe = (espion, methode, fin) => espion.mock.calls.map(([u, o]) => [new URL(u), o])
  .filter(([u, o]) => (o?.method ?? 'GET') === methode && u.pathname.endsWith(fin))

describe('Comptes (CPT-01, CPT-06, CPT-07, CPT-11)', () => {
  it('affiche le patrimoine, son détail par devise et les soldes de chaque compte', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [ESPECES, MPESA] }],
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => [200, DEVISES],
    })
    rendreAvecFournisseurs(<PageComptes />)
    const ligne = (await screen.findByRole('rowheader', { name: /M-Pesa/ })).closest('tr')
    expect(within(ligne).getByText('Monnaie mobile')).toBeInTheDocument()
    expect(within(ligne).getByRole('cell', { name: 'Pas de USD' })).toBeInTheDocument()
    const especes = screen.getByRole('rowheader', { name: /Espèces/ }).closest('tr')
    expect(especes.querySelector('[data-devise="USD"]').textContent).toBe('120,00\u00A0USD')
    expect(especes.querySelector('[data-devise="CDF"]').textContent).toBe('85\u00A0000\u00A0CDF')
    // Le texte exact, espaces insécables comprises (Testing Library les remplace par défaut).
    expect((await screen.findByText(/convertis au taux/)).textContent)
      .toBe('235\u00A0000\u00A0CDF et 120,00\u00A0USD, convertis au taux de 2\u00A0800 CDF pour 1 USD.')
    expect(screen.getByText('203,93')).toBeInTheDocument()
    expect(document.title).toBe('Comptes · LandelaFinance')
  })

  it('sur mobile, distingue un solde nul d’une devise non détenue dans une seule liste', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }))
    const sansFonds = { ...MPESA, devises: [{ devise: 'CDF', solde: m('0', 'CDF') }] }
    simulerApi({
      'GET /comptes': () => [200, { elements: [sansFonds] }],
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => [200, DEVISES],
    })
    rendreAvecFournisseurs(<PageComptes />)
    const liste = await screen.findByRole('list', { name: 'Soldes des comptes' })
    const carte = within(liste).getByRole('listitem')
    expect(within(carte).getAllByRole('term').map(terme => terme.textContent)).toEqual(['USD', 'CDF'])
    expect(within(carte).getByText('Pas de USD')).toBeInTheDocument()
    expect(within(carte).getByText('0')).toBeInTheDocument()
    expect(within(carte).getByRole('link', { name: 'Mouvements de M-Pesa' })).toHaveAttribute('href', '/comptes/2/mouvements')
    expect(screen.queryByRole('table', { name: 'Soldes des comptes' })).not.toBeInTheDocument()
  })

  it('sans taux, montre chaque devise à part et invite à fixer le taux', async () => {
    simulerApi({
      'GET /comptes': () => [200, { elements: [] }],
      'GET /patrimoine': () => [200, { par_devise: [m('5600', 'CDF'), m('10.00', 'USD')] }],
      'GET /devises': () => [200, DEVISES],
    })
    rendreAvecFournisseurs(<PageComptes />)
    expect(await screen.findByRole('link', { name: 'fixer le taux' })).toHaveAttribute('href', '/taux-de-change')
    expect(screen.getByText('Aucun compte pour l’instant.')).toBeInTheDocument()
  })

  it('filtre par état et réactive un compte désactivé', async () => {
    let actif = false
    const api = simulerApi({
      'GET /comptes': () => [200, { elements: [{ ...ANCIEN, actif }] }],
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => [200, DEVISES],
      'POST /comptes/3/reactivation': () => { actif = true; return [200, { ...ANCIEN, actif: true }] },
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageComptes />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Désactivés' }))
    expect(screen.getByRole('button', { name: 'Désactivés' })).toHaveAttribute('aria-pressed', 'true')
    await vi.waitFor(() => expect(urlDe(api, 'GET', '/comptes').at(-1)[0].searchParams.get('actif')).toBe('false'))
    await utilisateur.click(await screen.findByRole('button', { name: 'Réactiver Ancien compte' }))
    expect(await screen.findByRole('button', { name: 'Désactiver Ancien compte' })).toBeInTheDocument()
    await utilisateur.click(screen.getByRole('button', { name: 'Tous' }))
    await vi.waitFor(() => expect(urlDe(api, 'GET', '/comptes').at(-1)[0].searchParams.has('actif')).toBe(false))
  })

  it('désactive après confirmation, avec le motif, et montre un refus dans la boîte', async () => {
    let refus = true
    const api = simulerApi({
      'GET /comptes': () => [200, { elements: [ESPECES] }],
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => [200, DEVISES],
      'POST /comptes/1/desactivation': () => (refus
        ? [409, { code: 'EPARGNE_NON_VIDE', message: 'Ce compte d’épargne contient encore des fonds.', details: {} }]
        : [200, { ...ESPECES, actif: false }]),
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageComptes />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Désactiver Espèces' }))
    const boite = screen.getByRole('dialog', { hidden: true })
    expect(boite).toHaveAccessibleName('Désactiver « Espèces » ?')
    await utilisateur.type(within(boite).getByLabelText('Motif (facultatif)'), ' fermé ')
    await utilisateur.click(within(boite).getByRole('button', { name: 'Désactiver', hidden: true }))
    expect(await within(boite).findByText('Ce compte d’épargne contient encore des fonds.')).toBeInTheDocument()
    refus = false
    await utilisateur.click(within(boite).getByRole('button', { name: 'Désactiver', hidden: true }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).toBeNull())
    expect(urlDe(api, 'POST', '/desactivation').map(([, o]) => JSON.parse(o.body))).toEqual([{ motif: 'fermé' }, { motif: 'fermé' }])
  })
})

function AvecRoutes({ chemin, element }) {
  return (
    <Routes>
      <Route path={chemin} element={element} />
      <Route path="/comptes" element={<p>Liste des comptes</p>} />
    </Routes>
  )
}

describe('Nouveau compte (CPT-02, DEV-01)', () => {
  it('crée un compte multi-devises avec une clé d’idempotence, puis revient à la liste', async () => {
    const api = simulerApi({
      'GET /devises': () => [200, DEVISES],
      'POST /comptes': (corps) => [201, { ...ESPECES, ...corps }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<AvecRoutes chemin="/comptes/nouveau" element={<PageNouveauCompte />} />, { route: '/comptes/nouveau' })
    await utilisateur.type(await screen.findByLabelText('Nom du compte'), '  Compte Equity ')
    await utilisateur.selectOptions(screen.getByLabelText('Type de compte'), 'BANQUE')
    await utilisateur.selectOptions(screen.getByLabelText('Devise'), 'USD')
    await utilisateur.type(screen.getByLabelText('Solde de départ'), '250,5')
    await utilisateur.click(screen.getByRole('button', { name: 'Ajouter une devise' }))
    // Plus de devise libre : le bouton disparaît, et la nouvelle ligne n'offre que CDF.
    expect(screen.queryByRole('button', { name: 'Ajouter une devise' })).toBeNull()
    const [, deuxieme] = screen.getAllByLabelText('Devise')
    expect(within(deuxieme).getAllByRole('option').map((o) => o.value)).toEqual(['CDF'])
    await utilisateur.click(screen.getByRole('button', { name: 'Créer le compte' }))
    expect(await screen.findByText('Liste des comptes')).toBeInTheDocument()
    const [[, options]] = urlDe(api, 'POST', '/comptes')
    expect(JSON.parse(options.body)).toEqual({
      nom: 'Compte Equity', type_compte: 'BANQUE', est_epargne: false,
      devises: [{ devise: 'USD', solde_initial: '250.5' }, { devise: 'CDF', solde_initial: '0' }],
    })
    expect(options.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('place les refus du serveur sous les champs concernés', async () => {
    simulerApi({
      'GET /devises': () => [200, DEVISES],
      'POST /comptes': () => [422, { code: 'VALIDATION', message: 'Un compte porte déjà ce nom.', details: { champ: 'nom' } }],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouveauCompte />)
    await utilisateur.type(await screen.findByLabelText('Nom du compte'), 'Espèces')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer le compte' }))
    expect(await screen.findByText('Un compte porte déjà ce nom.')).toHaveClass('champ__erreur')
  })

  it('exige un nom et force l’épargne pour le type Épargne', async () => {
    const api = simulerApi({ 'GET /devises': () => [200, DEVISES], 'POST /comptes': (c) => [201, { ...ESPECES, ...c }] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouveauCompte />)
    await utilisateur.type(await screen.findByLabelText('Nom du compte'), '   ')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer le compte' }))
    expect(await screen.findByText('Champ obligatoire.')).toBeInTheDocument()
    expect(urlDe(api, 'POST', '/comptes')).toHaveLength(0)
    await utilisateur.selectOptions(screen.getByLabelText('Type de compte'), 'EPARGNE')
    expect(screen.queryByRole('checkbox')).toBeNull()
    await utilisateur.type(screen.getByLabelText('Nom du compte'), 'Livret')
    await utilisateur.click(screen.getByRole('button', { name: 'Créer le compte' }))
    await vi.waitFor(() => expect(urlDe(api, 'POST', '/comptes')).toHaveLength(1))
    expect(JSON.parse(urlDe(api, 'POST', '/comptes')[0][1].body).est_epargne).toBe(true)
  })
})

describe('Modifier un compte (CPT-04, CPT-05, CPT-08)', () => {
  const rendre = () => rendreAvecFournisseurs(<AvecRoutes chemin="/comptes/:id/modifier" element={<PageModifierCompte />} />, { route: '/comptes/2/modifier' })

  it('enregistre le nom, désigne l’épargne et ajoute une devise', async () => {
    let compte = MPESA
    const api = simulerApi({
      'GET /comptes/2': () => [200, compte],
      'GET /devises': () => [200, DEVISES],
      'PATCH /comptes/2': (c) => { compte = { ...compte, ...c }; return [200, compte] },
      'POST /comptes/2/designation-epargne': (c) => { compte = { ...compte, est_epargne: c.est_epargne }; return [200, compte] },
      'POST /comptes/2/devises': (c) => {
        compte = { ...compte, devises: [...compte.devises, { devise: c.devise, solde: m(c.solde_initial, c.devise), solde_initial: m(c.solde_initial, c.devise) }] }
        return [201, compte.devises.at(-1)]
      },
    })
    const utilisateur = userEvent.setup()
    rendre()
    const nom = await screen.findByLabelText('Nom du compte')
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
    await utilisateur.clear(nom)
    await utilisateur.type(nom, 'Orange Money')
    const enregistrer = screen.getByRole('button', { name: 'Enregistrer' })
    await utilisateur.click(enregistrer)
    expect(await screen.findByRole('heading', { name: 'Modifier « Orange Money »' })).toBeInTheDocument()
    // Le formulaire n'est pas remonté : le succès est annoncé et le focus reste sur le bouton.
    expect(screen.getByText('Enregistré.')).toBeInTheDocument()
    expect(enregistrer).toHaveFocus()
    expect(enregistrer).toHaveAttribute('aria-disabled', 'true')
    expect(JSON.parse(urlDe(api, 'PATCH', '/comptes/2')[0][1].body)).toEqual({ nom: 'Orange Money', type_compte: 'MONNAIE_MOBILE' })

    await utilisateur.click(screen.getByRole('button', { name: 'En faire un compte d’épargne' }))
    expect(await screen.findByRole('button', { name: 'Retirer la qualité d’épargne' })).toBeInTheDocument()

    expect(screen.getByLabelText('Devise à ajouter')).toHaveValue('USD')
    await utilisateur.type(screen.getByLabelText('Solde de départ'), '5')
    await utilisateur.click(screen.getByRole('button', { name: 'Ajouter' }))
    await vi.waitFor(() => expect(screen.queryByLabelText('Devise à ajouter')).toBeNull())
    expect(await screen.findByText('USD ajoutée au compte.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Devises tenues' })).toHaveFocus()
    const [[, ajout]] = urlDe(api, 'POST', '/comptes/2/devises')
    expect(JSON.parse(ajout.body)).toEqual({ devise: 'USD', solde_initial: '5' })
    expect(ajout.headers['Idempotency-Key']).toBeTruthy()
  })

  it('montre le refus de retirer l’épargne d’un compte non vide', async () => {
    simulerApi({
      'GET /comptes/2': () => [200, { ...MPESA, est_epargne: true }],
      'GET /devises': () => [200, DEVISES],
      'POST /comptes/2/designation-epargne': () => [409, { code: 'EPARGNE_NON_VIDE', message: 'Transférez d’abord les fonds.', details: {} }],
    })
    const utilisateur = userEvent.setup()
    rendre()
    const nom = await screen.findByLabelText('Nom du compte')
    const solde = await screen.findByRole('textbox', { name: 'Solde de départ' })
    await utilisateur.type(nom, ' famille')
    await utilisateur.type(solde, '25')
    await utilisateur.click(screen.getByRole('button', { name: 'Retirer la qualité d’épargne' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Transférez d’abord les fonds.')
    expect(nom).toHaveValue('M-Pesa famille')
    expect(solde).toHaveValue('25')
  })

  it('propose de réactiver un compte désactivé au lieu de le modifier', async () => {
    let compte = { ...ANCIEN, id: 2 }
    simulerApi({
      'GET /comptes/2': () => [200, compte],
      'GET /devises': () => [200, DEVISES],
      'POST /comptes/2/reactivation': () => { compte = { ...compte, actif: true }; return [200, compte] },
    })
    const utilisateur = userEvent.setup()
    rendre()
    expect(await screen.findByText(/Ce compte est désactivé/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Nom du compte')).toBeNull()
    await utilisateur.click(screen.getByRole('button', { name: 'Réactiver le compte' }))
    expect(await screen.findByLabelText('Nom du compte')).toHaveValue('Ancien compte')
  })
})

describe('Mouvements d’un compte (CPT-09)', () => {
  const RELEVE = {
    elements: [
      { nature: 'MOUVEMENT', id: 9, operation_id: 5, type_operation: 'DEPENSE', date: '2026-10-20', description: 'Marché', montant: m('-35.00', 'USD'), statut: 'ANNULEE' },
      { nature: 'MOUVEMENT', id: 8, operation_id: 4, type_operation: 'REVENU', date: '2026-10-15', montant: m('55.00', 'USD'), statut: 'ACTIVE' },
      { nature: 'OUVERTURE', id: 1, date: '2026-10-01', montant: m('100.00', 'USD'), statut: 'ACTIVE' },
    ],
    curseur_suivant: 'c2',
  }
  const rendre = () => rendreAvecFournisseurs(<AvecRoutes chemin="/comptes/:id/mouvements" element={<PageMouvements />} />, { route: '/comptes/1/mouvements' })

  it('liste le solde de départ et les mouvements, barre les annulés et pagine', async () => {
    const api = simulerApi({
      'GET /comptes/1': () => [200, ESPECES],
      'GET /comptes/1/mouvements': () => [200, RELEVE],
    })
    const utilisateur = userEvent.setup()
    rendre()
    const lignes = (await screen.findAllByRole('row')).slice(1)
    expect(lignes.map((l) => l.textContent)).toEqual([
      '20/10/2026Marché · Dépense · annulée\u221235,00\u00A0USD',
      '15/10/2026Revenu+55,00\u00A0USD',
      '01/10/2026Solde de départ (USD)100,00\u00A0USD',
    ])
    expect(lignes[0]).toHaveClass('mouvement--annule')
    await utilisateur.click(screen.getByRole('button', { name: 'Afficher plus de mouvements' }))
    await vi.waitFor(() => expect(urlDe(api, 'GET', '/mouvements').at(-1)[0].searchParams.get('curseur')).toBe('c2'))
    expect(document.title).toBe('Mouvements · Espèces · LandelaFinance')
  })

  it('affiche le relevé historique d’un compte désactivé en liste sur mobile', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }))
    simulerApi({
      'GET /comptes/1': () => [200, { ...ESPECES, actif: false }],
      'GET /comptes/1/mouvements': () => [200, RELEVE],
    })
    rendre()
    const liste = await screen.findByRole('list', { name: 'Mouvements du compte' })
    const [annule, revenu, ouverture] = within(liste).getAllByRole('listitem')
    expect(screen.getByText('Désactivé')).toBeInTheDocument()
    expect(annule).toHaveClass('mouvement--annule')
    expect(revenu).toHaveTextContent('Revenu')
    expect(ouverture).toHaveTextContent('Solde de départ (USD)')
    expect(screen.queryByRole('table', { name: 'Mouvements du compte' })).not.toBeInTheDocument()
  })

  it('filtre par devise et attend les deux dates d’une période choisie', async () => {
    const api = simulerApi({
      'GET /comptes/1': () => [200, ESPECES],
      'GET /comptes/1/mouvements': () => [200, { elements: [] }],
    })
    const utilisateur = userEvent.setup()
    rendre()
    expect(await screen.findByText('Aucun mouvement sur cette période.')).toBeInTheDocument()
    expect(urlDe(api, 'GET', '/mouvements')[0][0].search).toBe('')
    await utilisateur.selectOptions(screen.getByLabelText('Devise'), 'CDF')
    await vi.waitFor(() => expect(urlDe(api, 'GET', '/mouvements').at(-1)[0].searchParams.get('devise')).toBe('CDF'))
    const avant = urlDe(api, 'GET', '/mouvements').length
    await utilisateur.selectOptions(screen.getByLabelText('Période'), 'PERSONNALISEE')
    expect(screen.getByText('Choisissez les deux dates de la période.')).toBeInTheDocument()
    await utilisateur.type(screen.getByLabelText('Du'), '2026-10-01')
    expect(urlDe(api, 'GET', '/mouvements')).toHaveLength(avant)
    await utilisateur.type(screen.getByLabelText('Au'), '2026-10-31')
    await vi.waitFor(() => expect(Object.fromEntries(urlDe(api, 'GET', '/mouvements').at(-1)[0].searchParams)).toEqual({
      devise: 'CDF', periode: 'PERSONNALISEE', debut: '2026-10-01', fin: '2026-10-31',
    }))
    const apres = urlDe(api, 'GET', '/mouvements').length
    await utilisateur.clear(screen.getByLabelText('Au'))
    await utilisateur.type(screen.getByLabelText('Au'), '2026-09-30')
    expect(screen.getByText('La date de fin doit être égale ou postérieure à la date de début.')).toBeInTheDocument()
    expect(urlDe(api, 'GET', '/mouvements')).toHaveLength(apres)
  })
})

describe('Lecture en échec', () => {
  it('annonce l’erreur et relance la lecture', async () => {
    let panne = true
    simulerApi({
      'GET /comptes': () => (panne ? [500, { code: 'INTERNE', message: 'x', details: {} }] : [200, { elements: [ESPECES] }]),
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => [200, DEVISES],
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageComptes />)
    expect(await screen.findByText('Une erreur inattendue est survenue. Réessayez.')).toBeInTheDocument()
    panne = false
    await utilisateur.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('rowheader', { name: /Espèces/ })).toBeInTheDocument()
  })
})

describe('Revue : cas limites de l’affichage', () => {
  it('garde la colonne d’une devise désactivée encore tenue et signale l’échec de lecture des devises', async () => {
    let panne = true
    simulerApi({
      'GET /comptes': () => [200, { elements: [ESPECES] }],
      'GET /patrimoine': () => [200, PATRIMOINE],
      'GET /devises': () => (panne ? [500, { code: 'INTERNE', message: 'x', details: {} }] : [200, [{ ...DEVISES[0], active: false }, DEVISES[1]]]),
    })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageComptes />)
    const especes = (await screen.findByRole('rowheader', { name: /Espèces/ })).closest('tr')
    // Même sans la liste des devises, les soldes des comptes restent visibles.
    expect(especes.querySelector('[data-devise="CDF"]').textContent).toBe('85\u00A0000\u00A0CDF')
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    panne = false
    await utilisateur.click(screen.getByRole('button', { name: 'Réessayer' }))
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull())
    expect(screen.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Compte', 'CDF', 'USD', 'Actions'])
  })

  it('replace le focus après le retrait d’une ligne de devise', async () => {
    simulerApi({ 'GET /devises': () => [200, DEVISES] })
    const utilisateur = userEvent.setup()
    rendreAvecFournisseurs(<PageNouveauCompte />)
    await utilisateur.click(await screen.findByRole('button', { name: 'Ajouter une devise' }))
    await utilisateur.click(screen.getByRole('button', { name: 'Retirer CDF' }))
    await vi.waitFor(() => expect(screen.getByLabelText('Devise')).toHaveFocus())
  })

  it('explique qu’aucune devise active ne permet de créer un compte', async () => {
    simulerApi({ 'GET /devises': () => [200, DEVISES.map((d) => ({ ...d, active: false }))] })
    rendreAvecFournisseurs(<PageNouveauCompte />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Aucune devise active')
  })

  it('ne lit pas le relevé d’un compte introuvable', async () => {
    const api = simulerApi({ 'GET /comptes/9': () => [404, { code: 'NON_TROUVE', message: 'Compte introuvable.', details: {} }] })
    rendreAvecFournisseurs(<AvecRoutes chemin="/comptes/:id/mouvements" element={<PageMouvements />} />, { route: '/comptes/9/mouvements' })
    expect(await screen.findByText('Compte introuvable.')).toBeInTheDocument()
    expect(urlDe(api, 'GET', '/mouvements')).toHaveLength(0)
  })
})
