import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Habitudes from './Habitudes.jsx'

const m = montant => ({ montant, devise: 'USD' })
const a = { periode: 'PERSONNALISEE', debut: '2026-11-01', fin: '2026-11-30' }
const b = { periode: 'PERSONNALISEE', debut: '2026-12-01', fin: '2026-12-31' }
const petites = {
  periode: b, seuil_utilise: m('5.00'), total_depenses: m('200.00'),
  regle_significativite: 'Le cumul est significatif à partir de trois petites dépenses représentant au moins 5 % du total net.',
  nombre_petites_depenses: 12, total_petites_depenses: m('30.00'), cumul_significatif: true, non_converties: 0,
  petites_depenses: [{ categorie_id: 1, categorie: 'Alimentation et boissons du foyer', nombre: 12, montant_total: m('30.00'), pourcentage_total: '15.00', significatif: true }],
  depenses_repetitives: [{
    categorie_id: 1, categorie: 'Alimentation et boissons du foyer', description: 'Café du matin près de la gare',
    nombre: 4, montant_total: m('8.00'), montant_moyen: m('2.00'), ecart_moyen_jours: '7.0',
    premiere_date: '2026-12-02', derniere_date: '2026-12-23',
  }],
  constats: [{ code: 'PETITES_DEPENSES', libelle: 'Cumul des achats de faible montant', justification: 'Les 12 dépenses retenues représentent 15 % du total net de la période.' }],
}
const depassement = {
  budget_id: 2, budget_libelle: 'Budget des dépenses courantes', categorie_id: 1, categorie: 'Alimentation et boissons du foyer',
  limite: m('180.00'), depense: m('200.00'), depassement: m('20.00'), recurrent: true,
}
const ligne = {
  categorie_id: 1, libelle: 'Alimentation et boissons du foyer', montant_a: m('185.00'), montant_b: m('200.00'), variation: m('15.00'),
  variation_pct: '8.11', classe: 'HAUSSE', classement: 1, plus_forte_hausse: true, depassement,
}
const comparaison = {
  periode_a: a, periode_b: b, groupe: 'CATEGORIE', lignes: [ligne], total_a: m('185.00'), total_b: m('200.00'),
  variation: m('15.00'), variation_pct: '8.11', nombre_en_hausse: 1,
  ventilation: {
    depenses_reelles: m('200.00'), depenses_planifiees: m('150.00'),
    depenses_non_planifiees: m('50.00'), depenses_previsionnelles: m('20.00'),
    indicateur_non_planifiees_calcule: true,
    justification: 'Les prévisionnelles représentent le montant restant à payer sur la période B.',
  },
  depassements: [depassement],
  constats: [{ code: 'PLUS_FORTE_HAUSSE', libelle: 'Hausse du poste Alimentation', justification: 'Les dépenses nettes de ce poste augmentent de 15 USD entre A et B.' }],
}
const sansReference = {
  ...comparaison, total_a: m('0.00'), variation: m('200.00'), variation_pct: null, depassements: [], constats: [],
  lignes: [{ ...ligne, montant_a: m('0.00'), variation: m('200.00'), variation_pct: null, depassement: null }],
  ventilation: {
    depenses_reelles: m('200.00'), depenses_planifiees: m('0.00'), depenses_non_planifiees: null,
    depenses_previsionnelles: m('0.00'), indicateur_non_planifiees_calcule: false,
    justification: 'La période ne comporte ni budget applicable ni prévision permettant le calcul.',
  },
}
const horsTaux = {
  ...petites, total_depenses: null, cumul_significatif: null, non_converties: 2, constats: [],
  petites_depenses: petites.petites_depenses.map(item => ({ ...item, pourcentage_total: null, significatif: null })),
}
const vide = {
  ...petites, total_depenses: m('0.00'), nombre_petites_depenses: 0, total_petites_depenses: m('0.00'),
  cumul_significatif: null, petites_depenses: [], depenses_repetitives: [], constats: [],
}
const comparaisonVide = {
  ...sansReference, total_b: m('0.00'), variation: m('0.00'), nombre_en_hausse: 0, lignes: [],
  ventilation: { ...sansReference.ventilation, depenses_reelles: m('0.00') },
}

function Exemple({ etatHabitudes, etatComparaison, valeursHabitudes, valeursComparaison, appliquer, choisirA, choisirB, choisirGroupe }) {
  const [filtresAppliques, setFiltres] = useState({})
  const [periodeA, setA] = useState({ debut: a.debut, fin: a.fin })
  const [periodeB, setB] = useState({ debut: b.debut, fin: b.fin })
  const [groupe, setGroupe] = useState('CATEGORIE')
  const seuil = filtresAppliques.seuil_petite_depense
  const habitudes = etatHabitudes ?? { data: {
    ...valeursHabitudes, ...(seuil ? { seuil_utilise: m(seuil) } : {}),
  } }
  const comparaison = etatComparaison ?? { data: {
    ...valeursComparaison, groupe, periode_a: { ...a, ...periodeA }, periode_b: { ...b, ...periodeB },
    lignes: groupe === 'NATURE' ? valeursComparaison.lignes.map(item => ({ ...item, libelle: 'NECESSAIRE' })) : valeursComparaison.lignes,
  } }
  return <Habitudes
    habitudes={{ requete: habitudes, filtresAppliques, surAppliquer: value => { appliquer(value); setFiltres(value) } }}
    comparaison={{
      requete: comparaison, periodeA, periodeB, groupe,
      surPeriodeA: valeur => { choisirA(valeur); setA(valeur) },
      surPeriodeB: valeur => { choisirB(valeur); setB(valeur) },
      surGroupe: valeur => { choisirGroupe(valeur); setGroupe(valeur) },
    }}
  />
}

const meta = preview.meta({
  component: Habitudes,
  args: {
    valeursHabitudes: petites, valeursComparaison: comparaison, appliquer: fn(), choisirA: fn(), choisirB: fn(), choisirGroupe: fn(),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/analyses/habitudes']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/analyses/habitudes" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Cumul significatif', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.getByRole('rowheader', { name: 'Café du matin près de la gare' })).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Retour aux analyses' })).toHaveAttribute('href', '/analyses')
  },
})

export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Dépenses répétitives détectées' })).toHaveAttribute('tabindex', '0')
    await expect(canvas.getByRole('region', { name: 'Comparaison des périodes' })).toHaveAttribute('tabindex', '0')
    await expect(canvas.getByRole('table', { name: 'Dépassements de budget sur la période' })).toBeVisible()
  },
})

export const SeuilPersonnalise = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const seuil = canvas.getByLabelText('Seuil d’une petite dépense')
    const appliquer = canvas.getByRole('button', { name: 'Appliquer les filtres' })
    await userEvent.type(seuil, 'abc')
    await expect(seuil).toHaveAttribute('aria-invalid', 'true')
    await expect(appliquer).toBeDisabled()
    await userEvent.clear(seuil)
    await userEvent.type(seuil, '7,25')
    await expect(args.appliquer).not.toHaveBeenCalled()
    await userEvent.click(appliquer)
    await expect(args.appliquer).toHaveBeenCalledWith(expect.objectContaining({ seuil_petite_depense: '7.25' }))
    await expect(canvas.getByText('7,25', { selector: '.montant__valeur' })).toBeVisible()
  },
})

export const PeriodesComparaison = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const finB = canvas.getByLabelText('Comparée — fin')
    const proposer = canvas.getByRole('button', { name: 'Proposer la période équivalente' })
    await userEvent.clear(finB)
    await userEvent.type(finB, '2026-11-30')
    await expect(finB).toHaveAttribute('aria-invalid', 'true')
    await expect(proposer).toBeDisabled()
    await expect(canvas.queryByRole('table', { name: 'Comparaison des périodes' })).not.toBeInTheDocument()
    await userEvent.clear(finB)
    await userEvent.type(finB, '2026-12-31')
    await userEvent.click(proposer)
    await expect(args.choisirA).toHaveBeenCalledWith({ debut: '2026-10-31', fin: '2026-11-30' })
    await expect(canvas.getByLabelText('Référence — début')).toHaveValue('2026-10-31')
  },
})

export const RegroupementParNature = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Grouper par'), 'NATURE')
    await expect(args.choisirGroupe).toHaveBeenCalledWith('NATURE')
    await expect(canvas.getByRole('rowheader', { name: /Nécessaire/ })).toBeVisible()
  },
})

export const ReferenceNulle = meta.story({
  args: { valeursComparaison: sansReference },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Pourcentage indisponible avec une référence à zéro.')).toBeVisible()
    await expect(canvas.getByText('Non calculées')).toBeVisible()
    await expect(canvas.getByText(sansReference.ventilation.justification)).toBeVisible()
  },
})

export const TauxManquant = meta.story({
  args: {
    valeursHabitudes: horsTaux,
    valeursComparaison: { ...comparaison, total_b: null, variation: null, variation_pct: null },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/2 dépenses non converties/)).toBeVisible()
    await expect(canvas.getByText('Significativité indéterminée')).toBeVisible()
    await expect(canvas.getByText('Un taux de change manque pour une partie de la comparaison.')).toBeVisible()
  },
})

export const Vide = meta.story({
  args: { valeursHabitudes: vide, valeursComparaison: comparaisonVide },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Aucune petite dépense sur cette période.')).toBeVisible()
    await expect(canvas.getByText('Aucune dépense répétitive détectée sur cette période.')).toBeVisible()
    await expect(canvas.getByText('Aucune dépense à comparer sur ces périodes.')).toBeVisible()
  },
})

export const Chargement = meta.story({ args: { etatHabitudes: { isPending: true }, etatComparaison: { isPending: true } } })

export const ErreurHabitudes = meta.story({
  args: { etatHabitudes: { isError: true, error: { message: 'Les habitudes sont indisponibles.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('table', { name: 'Comparaison des périodes' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etatHabitudes.refetch).toHaveBeenCalledTimes(1)
  },
})

export const ErreurComparaison = meta.story({
  args: { etatComparaison: { isError: true, error: { message: 'La comparaison est indisponible.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('table', { name: 'Dépenses répétitives détectées' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etatComparaison.refetch).toHaveBeenCalledTimes(1)
  },
})

export const ActualisationRefusee = meta.story({
  args: {
    etatHabitudes: { data: petites, isError: true, isRefetchError: true },
    etatComparaison: { data: comparaison, isError: true, isRefetchError: true },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('L’actualisation a échoué. Les derniers résultats de ces filtres restent affichés.')).toBeVisible()
    await expect(canvas.getByText('L’actualisation a échoué. La dernière comparaison reste affichée.')).toBeVisible()
    await expect(canvas.getByRole('table', { name: 'Comparaison des périodes' })).toBeVisible()
  },
})
