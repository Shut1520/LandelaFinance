import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Budgets from './Budgets.jsx'

const montant = (montant, devise = 'USD') => ({ montant, devise })
const categories = { data: [{ id: 1, nom: 'Alimentation' }, { id: 2, nom: 'Transports' }] }
const version = { numero: 1, montant_global: montant('400.00'), limites: [], valide_du: '2026-12-01' }
const budget = {
  id: 1, libelle: 'Dépenses de décembre', portee: 'GLOBAL', devise: 'USD',
  periode_debut: '2026-12-01', periode_fin: '2026-12-31', statut: 'ACTIF', version, seuil_alerte_pct: 80,
}
const ancien = { ...version, montant_global: montant('350.00'), valide_au: '2026-12-14' }
const courant = { ...version, numero: 2, valide_du: '2026-12-15', motif: 'Révision du plafond pour les dépenses de fin d’année.' }
const categorie = {
  ...budget, id: 2, libelle: 'Dépenses courantes du foyer', portee: 'PAR_CATEGORIE', devise: 'CDF',
  version: { ...version, montant_global: null, limites: [
    { categorie_id: 1, categorie: 'Alimentation', montant: montant('150000', 'CDF') },
    { categorie_id: 2, categorie: 'Transports', montant: montant('50000', 'CDF') },
  ] },
}
const clos = {
  ...budget, id: 3, libelle: 'Dépenses de novembre', statut: 'CLOTURE',
  periode_debut: '2026-11-01', periode_fin: '2026-11-30',
  version: { ...version, valide_du: '2026-11-01', valide_au: '2026-11-30' },
}
const zero = {
  ...budget, id: 4, libelle: 'Dépenses exceptionnelles',
  version: { ...version, montant_global: montant('0.00') },
}

function suivi(depense, limite, reste, consommation_pct, devise = 'USD') {
  return {
    depense: montant(depense, devise), limite: montant(limite, devise), reste: montant(reste, devise),
    consommation_pct, par_categorie: [],
  }
}

const suivis = {
  1: { data: { ...suivi('320.00', '400.00', '80.00', '80.00'), projection_fin_periode: montant('425.00') } },
  2: { data: {
    ...suivi('240000', '200000', '-40000', '120.00', 'CDF'),
    par_categorie: [
      { ...suivi('190000', '150000', '-40000', '126.67', 'CDF'), categorie_id: 1, categorie: 'Alimentation' },
      { ...suivi('50000', '50000', '0', '100.00', 'CDF'), categorie_id: 2, categorie: 'Transports' },
    ],
  } },
  3: { data: suivi('400.00', '400.00', '0.00', '100.00') },
  4: { data: suivi('0.00', '0.00', '0.00', '0.00') },
}

function Exemple({ donnees, suiviParBudget, etatRegistre, creer, modifier, fermer, refus }) {
  const [statut, setStatut] = useState('')
  const [historiqueId, setHistoriqueId] = useState(null)
  const [liste, setListe] = useState(donnees)
  const [retourCloture, setRetourCloture] = useState({})
  const [retourCreation, setRetourCreation] = useState({})
  const [retourModification, setRetourModification] = useState({})
  const actif = liste.find(item => item.id === historiqueId)
  const historique = actif ? { data: { versions: actif.versions ?? [actif.version] } } : {}
  return (
    <Budgets
      liste={liste.filter(item => !statut || item.statut === statut)}
      registre={etatRegistre ?? { data: {} }}
      categories={categories}
      statut={statut}
      surFiltre={setStatut}
      suivis={suiviParBudget}
      historiqueId={historiqueId}
      historique={historique}
      surHistorique={(id, ouvert) => setHistoriqueId(ouvert ? id : null)}
      creation={{ ...retourCreation, mutate: ({ corps }, { onSuccess }) => {
        creer(corps)
        setRetourCreation({ isSuccess: true })
        onSuccess()
      } }}
      modification={{ ...retourModification, mutate: variables => {
        modifier(variables)
        setRetourModification({ isSuccess: true, variables })
      } }}
      cloture={{ ...retourCloture, reset: () => setRetourCloture({}), mutate: (id, { onSuccess }) => {
        fermer(id)
        if (refus) {
          setRetourCloture({ isError: true, error: { message: refus } })
        } else {
          setListe(actuelle => actuelle.map(item => item.id === id ? { ...item, statut: 'CLOTURE' } : item))
          setRetourCloture({ isSuccess: true })
          onSuccess()
        }
      } }}
    />
  )
}

const meta = preview.meta({
  title: 'Pages/Budgets',
  component: Budgets,
  args: { donnees: [budget, categorie, clos], suiviParBudget: suivis, creer: fn(), modifier: fn(), fermer: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/budgets']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/budgets" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
})

export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
})

export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    const carte = within(canvas.getByRole('article', { name: categorie.libelle }))
    await expect(carte.getByText('120,00 % consommé')).toBeVisible()
    await expect(carte.getByRole('progressbar', { name: `Consommation de ${categorie.libelle}` })).toHaveValue(100)
    await expect(carte.getByText('Limite atteinte')).toBeVisible()
  },
})

export const Historique = meta.story({
  args: { donnees: [{ ...budget, version: courant, versions: [ancien, courant] }] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Historique des versions', { selector: 'summary' }))
    await expect(canvas.getByRole('heading', { name: 'Version 1' })).toBeVisible()
    await expect(canvas.getByText(courant.motif)).toBeVisible()
  },
})

export const Filtre = meta.story({
  args: { donnees: [budget] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Filtrer par statut' }), 'CLOTURE')
    await expect(canvas.getByText('Aucun budget pour ce filtre.')).toBeVisible()
  },
})

export const SuiviIndisponible = meta.story({
  args: {
    donnees: [budget, categorie, zero],
    suiviParBudget: { ...suivis, 1: { isError: true, error: { message: 'Le suivi est indisponible.' }, refetch: fn() } },
  },
  play: async ({ canvas }) => {
    const carte = within(canvas.getByRole('article', { name: zero.libelle }))
    await expect(carte.getByText('Pourcentage indisponible')).toBeVisible()
    await expect(carte.queryByRole('progressbar')).not.toBeInTheDocument()
    await expect(canvas.getByRole('alert')).toHaveTextContent('Le suivi est indisponible.')
    await expect(canvas.getByText('120,00 % consommé')).toBeVisible()
  },
})

export const Creation = meta.story({
  args: { donnees: [] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByLabelText('Libellé'), 'Courses')
    await userEvent.selectOptions(canvas.getByLabelText('Portée'), 'PAR_CATEGORIE')
    await userEvent.selectOptions(canvas.getByLabelText('Devise'), 'CDF')
    await userEvent.type(canvas.getByLabelText('Début de période'), '2026-12-01')
    const fin = canvas.getByLabelText('Fin de période')
    await userEvent.type(fin, '2026-11-30')
    await userEvent.type(canvas.getByLabelText('Alimentation'), '120000')
    const bouton = canvas.getByRole('button', { name: 'Créer le budget' })
    await expect(bouton).toBeDisabled()
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await userEvent.clear(fin)
    await userEvent.type(fin, '2026-12-31')
    await userEvent.click(bouton)
    await expect(args.creer).toHaveBeenCalledWith({
      libelle: 'Courses', devise: 'CDF', portee: 'PAR_CATEGORIE', periode_debut: '2026-12-01',
      periode_fin: '2026-12-31', limites: [{ categorie_id: 1, montant: '120000' }],
    })
    await expect(canvas.getByText('Budget créé.')).toBeVisible()
  },
})

export const Modification = meta.story({
  args: { donnees: [budget] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Modifier', { selector: 'summary' }))
    const bouton = canvas.getByRole('button', { name: 'Créer la nouvelle version' })
    await expect(bouton).toBeDisabled()
    const limite = canvas.getByLabelText('Nouveau montant global')
    await userEvent.clear(limite)
    await userEvent.type(limite, '450.00')
    await userEvent.type(canvas.getByLabelText('Motif'), 'Hausse du plafond')
    await userEvent.click(bouton)
    await expect(args.modifier).toHaveBeenCalledWith({
      id: budget.id, corps: { montant_global: '450.00', motif: 'Hausse du plafond' },
    })
    await expect(canvas.getByText('Nouvelle version enregistrée.')).toBeVisible()
  },
})

export const Cloture = meta.story({
  args: { donnees: [budget] },
  play: async ({ canvas, userEvent, args }) => {
    const declencheur = canvas.getByRole('button', { name: 'Clôturer', exact: true })
    await userEvent.click(declencheur)
    await expect(args.fermer).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Garder le budget actif' }))
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()
    await expect(declencheur).toHaveFocus()
    await userEvent.click(declencheur)
    const dialogue = within(canvas.getByRole('dialog', { name: `Clôturer « ${budget.libelle} » ?` }))
    await userEvent.click(dialogue.getByRole('button', { name: 'Confirmer la clôture' }))
    await expect(args.fermer).toHaveBeenCalledWith(budget.id)
    await expect(canvas.getByText('Budget clôturé.')).toBeVisible()
  },
})

export const ClotureRefusee = meta.story({
  args: { donnees: [budget], refus: 'La période du budget est toujours en cours.' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Clôturer', exact: true }))
    const dialogue = within(canvas.getByRole('dialog'))
    await userEvent.click(dialogue.getByRole('button', { name: 'Confirmer la clôture' }))
    await expect(dialogue.getByRole('alert')).toHaveTextContent('La période du budget est toujours en cours.')
  },
})
