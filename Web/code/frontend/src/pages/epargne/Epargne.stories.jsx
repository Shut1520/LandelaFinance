import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Epargne from './Epargne.jsx'

const montant = (montant, devise = 'USD') => ({ montant, devise })
const projection = { montant_mensuel_requis: montant('75.00'), date_atteinte_estimee: '2027-06-01' }
const fonds = {
  id: 1, nom: 'Fonds de sécurité', compte_epargne_id: 2, statut: 'EN_COURS', cible: montant('900.00'),
  epargne: montant('450.00'), progression_pct: '50.00', date_limite: '2027-09-01',
  description: 'Réserve destinée aux dépenses imprévues.', projection,
  historique: [
    { operation_id: 90, date_operation: '2026-12-17', sens: 'CONTRIBUTION', montant: montant('75.00'), statut: 'ACTIVE' },
    { operation_id: 88, date_operation: '2026-12-12', sens: 'RETRAIT', montant: montant('15.00'), statut: 'ANNULEE' },
  ],
}
const excedent = {
  ...fonds, id: 2, nom: 'Réparations du logement familial', statut: 'ATTEINT', cible: montant('100000', 'CDF'),
  epargne: montant('125000', 'CDF'), progression_pct: '125.00', date_limite: null, description: null,
  projection: {}, historique: [],
}
const comptesReels = [
  { id: 1, nom: 'Compte courant', est_epargne: false, devises: [{ devise: 'USD' }, { devise: 'CDF' }] },
  { id: 2, nom: 'Réserve familiale', est_epargne: true, devises: [{ devise: 'USD' }, { devise: 'CDF' }] },
]
const syntheseReelle = {
  fonds_disponibles: [montant('1500.00'), montant('450000', 'CDF')],
  par_devise: [montant('800.00'), montant('125000', 'CDF')],
  epargne_libre: [montant('350.00'), montant('0', 'CDF')],
}

function Exemple({ comptes, synthese, donnees, etatRegistre, creer, agir, charger, suite, refus }) {
  const [statut, choisirStatut] = useState('')
  const [liste, setListe] = useState(donnees)
  const [retour, setRetour] = useState({})
  const [retourCreation, setRetourCreation] = useState({})
  const [suiteChargee, afficherSuite] = useState(false)
  const visibles = liste.filter(item => !statut || item.statut === statut)
  const creation = {
    ...retourCreation,
    reset: () => setRetourCreation({}),
    mutate: ({ corps }, { onSuccess }) => {
      creer(corps)
      const objectif = { ...fonds, id: 3, nom: corps.nom, cible: montant(corps.cible, corps.devise),
        epargne: montant('0', corps.devise), progression_pct: '0.00', description: corps.description, date_limite: corps.date_limite,
        historique: [], projection: {} }
      setListe(avant => [...avant, objectif])
      setRetourCreation({ isSuccess: true })
      onSuccess(objectif)
    },
  }
  const action = {
    ...retour,
    reset: () => setRetour({}),
    mutate: (variables, { onSuccess }) => {
      const { type, id, corps } = variables
      agir(type, id, corps)
      if (refus) { setRetour({ variables, isError: true, error: refus }); return }
      if (type === 'ABANDON') setListe(avant => avant.map(item => item.id === id ? { ...item, statut: 'ABANDONNE' } : item))
      if (type === 'MODIFICATION') setListe(avant => avant.map(item => item.id === id
        ? { ...item, ...corps, cible: montant(corps.cible, item.cible.devise) } : item))
      setRetour({ variables, isSuccess: true })
      onSuccess()
    },
  }
  const objectifs = etatRegistre ?? {
    data: { pages: [{ elements: visibles }, ...(suiteChargee ? [{ elements: suite }] : [])] },
    hasNextPage: Boolean(suite) && !suiteChargee,
    fetchNextPage: () => { charger(); afficherSuite(true) },
  }
  return <Epargne comptes={comptes} synthese={synthese} objectifs={objectifs} statut={statut}
    choisirStatut={choisirStatut} creation={creation} action={action} />
}

const meta = preview.meta({
  component: Epargne,
  args: { comptes: { data: comptesReels }, synthese: { data: syntheseReelle }, donnees: [fonds, excedent],
    creer: fn(), agir: fn(), charger: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/epargne']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/epargne" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })
export const SansCompte = meta.story({
  name: 'Aucun compte d’épargne',
  args: { comptes: { data: [comptesReels[0]] }, donnees: [],
    synthese: { data: { ...syntheseReelle, par_devise: [], epargne_libre: [] } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Créer un compte d’épargne' })).toHaveAttribute('href', '/comptes/nouveau')
    await expect(canvas.queryByRole('button', { name: 'Créer l’objectif' })).not.toBeInTheDocument()
  },
})
export const Vide = meta.story({ args: { donnees: [] } })
export const Chargement = meta.story({ args: { comptes: { isPending: true }, synthese: { isPending: true }, etatRegistre: { isPending: true } } })
export const Erreur = meta.story({
  name: 'Objectifs indisponibles',
  args: { etatRegistre: { isError: true, error: { message: 'Les objectifs sont indisponibles.' }, refetch: fn() } },
})
export const Filtre = meta.story({
  name: 'Objectifs atteints',
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Filtrer par statut' }), 'ATTEINT')
    await expect(canvas.getByText('125,00 % de la cible · Objectif dépassé')).toBeVisible()
    await expect(canvas.getByRole('progressbar')).toHaveAttribute('value', '100')
    await expect(canvas.queryByText('Modifier', { selector: 'summary' })).not.toBeInTheDocument()
  },
})
export const Creation = meta.story({
  name: 'Créer un objectif en CDF',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Nom de l’objectif' }), 'Scolarité')
    await userEvent.click(canvas.getByText('Nouvel objectif'))
    await userEvent.click(canvas.getByText('Nouvel objectif'))
    await expect(canvas.getByRole('textbox', { name: 'Nom de l’objectif' })).toHaveValue('Scolarité')
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Devise', exact: true }), 'CDF')
    await userEvent.type(canvas.getByRole('textbox', { name: 'Montant cible' }), '250000')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer l’objectif' }))
    await expect(args.creer).toHaveBeenCalledWith({ nom: 'Scolarité', cible: '250000', compte_epargne_id: 2, devise: 'CDF' })
    await expect(canvas.getByRole('heading', { name: 'Scolarité' })).toBeVisible()
  },
})

async function transferer(canvas, userEvent, verbe) {
  await userEvent.click(canvas.getByText(verbe, { selector: 'summary', exact: true }))
  const libelle = verbe === 'Contribuer' ? 'Montant de la contribution' : 'Montant du retrait'
  await userEvent.type(canvas.getByRole('textbox', { name: libelle }), '25.00')
  await userEvent.click(canvas.getByRole('button', { name: verbe, exact: true }))
}

export const Contribution = meta.story({
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent, args }) => {
    await transferer(canvas, userEvent, 'Contribuer')
    await expect(args.agir).toHaveBeenCalledWith('CONTRIBUTION', 1, { compte_source_id: 1, montant: '25.00', devise: 'USD' })
    await expect(canvas.getByText('Contribution enregistrée.')).toBeVisible()
  },
})
export const Retrait = meta.story({
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent, args }) => {
    await transferer(canvas, userEvent, 'Retirer')
    await expect(args.agir).toHaveBeenCalledWith('RETRAIT', 1, { compte_destination_id: 1, montant: '25.00', devise: 'USD' })
    await expect(canvas.getByText('Retrait enregistré.')).toBeVisible()
  },
})
export const RefusTransfert = meta.story({
  name: 'Contribution refusée',
  args: { donnees: [fonds], refus: { message: 'Le solde du compte source est insuffisant.' } },
  play: async ({ canvas, userEvent }) => {
    await transferer(canvas, userEvent, 'Contribuer')
    await expect(canvas.getByRole('alert')).toHaveTextContent('Le solde du compte source est insuffisant.')
    await expect(canvas.getByRole('textbox', { name: 'Montant de la contribution' })).toHaveValue('25.00')
  },
})
export const Modification = meta.story({
  name: 'Modifier la cible',
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Modifier', { selector: 'summary', exact: true }))
    const champ = canvas.getByRole('textbox', { name: 'Nouvelle cible' })
    await userEvent.clear(champ)
    await userEvent.type(champ, '1200')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer les modifications' }))
    await expect(args.agir).toHaveBeenCalledWith('MODIFICATION', 1, expect.objectContaining({ cible: '1200' }))
    await expect(canvas.getByText('Objectif modifié.')).toBeVisible()
  },
})
export const Confirmation = meta.story({
  name: 'Confirmer l’abandon',
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Abandonner', exact: true }))
    await expect(canvas.getByRole('heading', { name: 'Abandonner « Fonds de sécurité » ?' })).toHaveFocus()
    await expect(canvas.getByRole('dialog')).toHaveTextContent('Les fonds restent sur le compte d’épargne.')
    await expect(args.agir).not.toHaveBeenCalled()
  },
})
export const Abandon = meta.story({
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Abandonner', exact: true }))
    await userEvent.type(canvas.getByRole('textbox', { name: 'Motif (facultatif)' }), 'Changement de priorité')
    await userEvent.click(canvas.getByRole('button', { name: 'Confirmer l’abandon' }))
    await expect(args.agir).toHaveBeenCalledWith('ABANDON', 1, { motif: 'Changement de priorité' })
    await expect(canvas.getByText('Objectif abandonné.')).toBeVisible()
    await expect(canvas.getByText('Retirer', { selector: 'summary' })).toBeVisible()
  },
})
export const Historique = meta.story({
  args: { donnees: [fonds] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Historique (2)'))
    await expect(canvas.getByText(/Retrait.*Annulée|Annulée/)).toBeVisible()
  },
})
export const Pagination = meta.story({
  args: { donnees: [fonds], suite: [excedent] },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Afficher plus d’objectifs' })
    await userEvent.click(bouton)
    await expect(args.charger).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('heading', { name: excedent.nom })).toBeVisible()
    await expect(bouton).toHaveAccessibleName('Fin des résultats')
  },
})
