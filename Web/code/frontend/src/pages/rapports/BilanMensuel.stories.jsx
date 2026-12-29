import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import BilanMensuel from './BilanMensuel.jsx'

const M = (montant) => ({ montant, devise: 'USD' })

const COMPARAISON_TOTAUX = {
  periode_a: { periode: 'PERSONNALISEE', debut: '2026-11-01', fin: '2026-11-30' },
  periode_b: { periode: 'PERSONNALISEE', debut: '2026-12-01', fin: '2026-12-31' },
  revenus_a: M('800.00'), revenus_b: M('1000.00'),
  variation_revenus: M('200.00'), variation_revenus_pct: '25.00',
  depenses_a: M('240.00'), depenses_b: M('300.00'),
  variation_depenses: M('60.00'), variation_depenses_pct: '25.00',
  epargne_a: M('0.00'), epargne_b: M('100.00'),
  variation_epargne: M('100.00'), variation_epargne_pct: null,
  lignes: [
    {
      categorie_id: 1, libelle: 'Alimentation',
      montant_a: M('240.00'), montant_b: M('200.00'),
      variation: M('-40.00'), variation_pct: '-16.67',
      classe: 'BAISSE', classement: 1, plus_forte_hausse: false, depassement: null,
    },
  ],
  constats: [],
}

const BILAN = {
  mois: '2026-12',
  periode: { periode: 'MOIS', debut: '2026-12-01', fin: '2026-12-31' },
  revenus: M('1000.00'), depenses: M('300.00'), epargne: M('100.00'), solde: M('700.00'),
  taux_epargne: '10.00',
  depenses_par_categorie: [
    { groupe: 'CATEGORIE', libelle: 'Alimentation', pourcentage: '66.67', categorie_id: 1, categorie: 'Alimentation', montant: M('200.00') },
    { groupe: 'CATEGORIE', libelle: 'Transport', pourcentage: '33.33', categorie_id: 2, categorie: 'Transport', montant: M('100.00') },
  ],
  depenses_par_nature: [
    { groupe: 'NATURE', libelle: 'NECESSAIRE', pourcentage: '100.00', categorie: 'NECESSAIRE', montant: M('300.00') },
  ],
  budgets: [
    {
      budget_id: 1, libelle: 'Alimentation et entretien courant du logement', portee: 'PAR_CATEGORIE', devise: 'USD',
      periode_debut: '2026-12-01', periode_fin: '2026-12-31',
      limite: M('200.00'), depense: M('250.00'), reste: M('0.00'),
      consommation_pct: '125.00', depassement: M('50.00'),
      par_categorie: [
        {
          categorie_id: 1, categorie: 'Alimentation',
          limite: M('200.00'), depense: M('250.00'), reste: M('0.00'),
          consommation_pct: '125.00', depassement: M('50.00'),
        },
      ],
    },
  ],
  depassements: [
    {
      budget_id: 1, budget_libelle: 'Alimentation et entretien courant du logement', categorie_id: 1, categorie: 'Alimentation',
      limite: M('200.00'), depense: M('250.00'), depassement: M('50.00'), recurrent: false,
    },
  ],
  comparaison: COMPARAISON_TOTAUX,
  constats: [
    {
      code: 'TAUX_EPARGNE', libelle: 'Taux d’épargne',
      justification: 'L’épargne nette de 100.00 USD représente 10.00 % des revenus du mois (1000.00 USD).',
      montant: null, pourcentage: '10.00',
    },
  ],
}


const JANVIER = { debut: '2027-01-01', fin: '2027-01-31' }
const VIDE = {
  ...BILAN, mois: '2027-01', periode: JANVIER,
  revenus: M('0.00'), depenses: M('0.00'), epargne: M('0.00'), solde: M('0.00'), taux_epargne: null,
  budgets: [], depassements: [], depenses_par_categorie: [], depenses_par_nature: [], constats: [],
  comparaison: {
    periode_a: BILAN.periode, periode_b: JANVIER,
    revenus_a: BILAN.revenus, depenses_a: BILAN.depenses, epargne_a: BILAN.epargne,
    revenus_b: M('0.00'), depenses_b: M('0.00'), epargne_b: M('0.00'),
    variation_revenus: M('-1000.00'), variation_depenses: M('-300.00'), variation_epargne: M('-100.00'),
    variation_revenus_pct: '-100.00', variation_depenses_pct: '-100.00', variation_epargne_pct: '-100.00', lignes: [],
  },
}

function Exemple({ donnees, moisInitial, etat, mode, exporter }) {
  const [mois, setMois] = useState(moisInitial ?? donnees.mois)
  const [exportation, setExportation] = useState({})
  const requete = etat ?? { data: mois === donnees.mois ? donnees : mois === VIDE.mois ? VIDE : BILAN }
  return <BilanMensuel
    mois={mois} valide={Boolean(mois)} requete={requete} exportation={exportation}
    surMois={valeur => { setMois(valeur); setExportation({}) }}
    surExporter={format => {
      exporter(mois, format)
      setExportation(mode === 'attente' ? { format } : mode === 'refus'
        ? { erreur: 'Le serveur a refusé cet export.' } : { succes: format })
    }} />
}

const meta = preview.meta({
  component: BilanMensuel,
  args: { donnees: BILAN, exporter: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/rapports/mensuel']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/rapports/mensuel" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Synthèse annuelle' })).toHaveAttribute('href', '/rapports/annuel')
    await expect(canvas.getByRole('link', { name: 'Mensuel' })).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('region', { name: 'Variation des totaux' })).toHaveAttribute('tabindex', '0')
    await expect(canvas.getByText('Base nulle')).toBeVisible()
  },
})
export const JanvierSansOperation = meta.story({
  args: { donnees: VIDE },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Résumé de janvier 2027' })).toBeVisible()
    await expect(canvas.getByText('31/12/2026')).toBeVisible()
    await expect(canvas.getByText('Aucun budget applicable à ce mois.')).toBeVisible()
  },
})
export const TauxManquant = meta.story({
  args: { donnees: {
    ...BILAN, depenses: null, solde: null,
    depenses_par_categorie: BILAN.depenses_par_categorie.map(item => ({ ...item, montant: null, pourcentage: null })),
  } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('Taux manquant').length).toBeGreaterThan(0)
    await expect(canvas.getByRole('table', { name: 'Dépenses par catégorie' })).toBeVisible()
  },
})
export const MoisInvalide = meta.story({
  args: { moisInitial: '' },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Mois')).toHaveAttribute('aria-invalid', 'true')
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeDisabled()
  },
})
export const Chargement = meta.story({ args: { etat: { isPending: true } } })
export const ErreurRequete = meta.story({
  args: { etat: { isError: true, refetch: fn(), error: { message: 'Le bilan est indisponible.' } } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etat.refetch).toHaveBeenCalledTimes(1)
  },
})
export const ActualisationRefusee = meta.story({ args: { etat: { data: BILAN, isError: true, isRefetchError: true } } })
export const ExportEnCours = meta.story({
  args: { mode: 'attente' },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en Excel (XLSX)' }))
    await expect(args.exporter).toHaveBeenCalledWith('2026-12', 'XLSX')
    await expect(canvas.getByRole('button', { name: 'Export XLSX en cours…' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeDisabled()
    await expect(canvas.getByLabelText('Mois')).toBeDisabled()
    await expect(canvas.queryByText(/transmis au navigateur/)).not.toBeInTheDocument()
  },
})
export const ExportReussi = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en PDF' }))
    await expect(args.exporter).toHaveBeenCalledWith('2026-12', 'PDF')
    await expect(canvas.getByText('Export PDF transmis au navigateur.')).toBeVisible()
  },
})
export const ExportRefuse = meta.story({
  args: { mode: 'refus' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en PDF' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Le serveur a refusé cet export.')
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeEnabled()
  },
})
