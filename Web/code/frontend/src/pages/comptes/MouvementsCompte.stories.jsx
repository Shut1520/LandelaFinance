import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import { PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes'
import MouvementsCompte from './MouvementsCompte'

const m = (montant, devise) => ({ montant, devise })
const airtel = {
  nom: 'Airtel Money', actif: true,
  devises: [
    { devise: 'USD', solde: m('245.50', 'USD') },
    { devise: 'CDF', solde: m('780000', 'CDF') },
  ],
}
const lignes = [
  { id: 9, nature: 'MOUVEMENT', date: '2026-12-14', description: 'Achat au marché', type_operation: 'DEPENSE',
    montant: m('-35000', 'CDF'), statut: 'ACTIVE' },
  { id: 8, nature: 'MOUVEMENT', date: '2026-12-12', description: 'Fournitures pour la réparation et l’entretien de la maison',
    type_operation: 'DEPENSE', montant: m('-45.50', 'USD'), statut: 'ANNULEE' },
  { id: 7, nature: 'MOUVEMENT', date: '2026-12-10', description: 'Remboursement reçu', type_operation: 'REVENU',
    montant: m('125.50', 'USD'), statut: 'ACTIVE' },
]
const ouverture = { id: 1, nature: 'OUVERTURE', date: '2026-12-01', montant: m('120.00', 'USD') }
const mouvementsInitiaux = { data: { pages: [{ elements: [...lignes, ouverture] }] } }

function Exemple({ compte, mouvements, deviseInitiale = '', periodeInitiale = PERIODE_PAR_DEFAUT, filtrer, charger, suite }) {
  const [devise, choisirDevise] = useState(deviseInitiale)
  const [periode, choisirPeriode] = useState(periodeInitiale)
  const [suiteChargee, afficherSuite] = useState(false)
  const pages = mouvements.data?.pages.map(page => ({
    ...page, elements: page.elements.filter(ligne => !devise || ligne.montant.devise === devise),
  }))
  if (suiteChargee) pages.push({ elements: suite })

  return (
    <MouvementsCompte compte={compte} devise={devise} periode={periode}
      erreurPeriode={verifierPeriode(periode)}
      choisirDevise={code => { choisirDevise(code); afficherSuite(false); filtrer(code) }}
      choisirPeriode={choisirPeriode}
      mouvements={{
        ...mouvements,
        data: pages ? { pages } : undefined,
        hasNextPage: !suiteChargee && mouvements.hasNextPage,
        isFetchNextPageError: !suiteChargee && mouvements.isFetchNextPageError,
        fetchNextPage: () => { charger(); if (suite) afficherSuite(true) },
      }} />
  )
}

const meta = preview.meta({
  component: MouvementsCompte,
  args: { compte: { data: airtel }, mouvements: mouvementsInitiaux, filtrer: fn(), charger: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/comptes/1/mouvements']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/comptes/1/mouvements" element={<Exemple {...args} />} />
        <Route path="/comptes" element={<h1>Comptes</h1>} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  args: { deviseInitiale: 'USD' },
})
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  args: { compte: { data: { ...airtel, nom: 'Compte des dépenses communes de la famille' } } },
})
export const Desactive = meta.story({ name: 'Compte désactivé', args: { compte: { data: { ...airtel, actif: false } } } })
export const FiltreDevise = meta.story({
  name: 'Changement de devise',
  args: { deviseInitiale: 'USD' },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Solde de départ (USD)')).toBeVisible()
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Devise' }), 'CDF')
    await expect(args.filtrer).toHaveBeenCalledWith('CDF')
    await expect(canvas.getByText('780 000')).toBeVisible()
    await expect(canvas.getByText('Achat au marché')).toBeVisible()
    await expect(canvas.queryByText('Solde de départ (USD)')).not.toBeInTheDocument()
  },
})
export const PeriodeIncomplete = meta.story({
  name: 'Période personnalisée',
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Période' }), 'PERSONNALISEE')
    await expect(canvas.getByText('Choisissez les deux dates de la période.')).toBeVisible()
    await expect(canvas.queryByText('Achat au marché')).not.toBeInTheDocument()
  },
})
export const DatesInversees = meta.story({
  name: 'Période inversée',
  args: { periodeInitiale: { periode: 'PERSONNALISEE', debut: '2026-12-31', fin: '2026-12-01' } },
})
export const Chargement = meta.story({ args: { mouvements: { isPending: true } } })
export const Vide = meta.story({ args: { mouvements: { data: { pages: [{ elements: [] }] } } } })
export const ErreurReleve = meta.story({
  name: 'Erreur du relevé',
  args: { mouvements: { isError: true, error: { message: 'Le relevé est indisponible.' }, refetch: fn() } },
})
export const CompteAbsent = meta.story({
  name: 'Compte introuvable',
  args: { compte: { isError: true, error: { message: 'Compte introuvable.' }, refetch: fn() } },
})
export const Pagination = meta.story({
  args: { mouvements: { data: { pages: [{ elements: lignes }] }, hasNextPage: true }, suite: [ouverture] },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Afficher plus de mouvements' })
    await userEvent.click(bouton)
    await expect(args.charger).toHaveBeenCalledOnce()
    await expect(canvas.getByText('Achat au marché')).toBeVisible()
    await expect(canvas.getByText('Solde de départ (USD)')).toBeVisible()
    await expect(bouton).toHaveAccessibleName('Fin des résultats')
    await expect(bouton).toHaveFocus()
  },
})
export const ErreurPagination = meta.story({
  name: 'Page suivante indisponible',
  args: { mouvements: { ...mouvementsInitiaux, hasNextPage: true, isError: true, isFetchNextPageError: true } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Impossible de charger les mouvements suivants.')
    await expect(canvas.getByText('Achat au marché')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Afficher plus de mouvements' }))
    await expect(args.charger).toHaveBeenCalledOnce()
  },
})
