import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import { PERIODE_PAR_DEFAUT } from '../../utils/periodes'
import TableauDeBord from './TableauDeBord'

const usd = montant => ({ montant, devise: 'USD' })
const cdf = montant => ({ montant, devise: 'CDF' })
const dates = { debut: '2026-06-01', fin: '2026-06-30' }
const synthese = {
  periode: dates,
  revenus: usd('2400.00'),
  depenses_nettes: usd('1564.50'),
  solde_periode: usd('835.50'),
  epargne: usd('250.00'),
  patrimoine: { par_devise: [usd('2180.00'), cdf('420000')], total_reference: usd('2330.00') },
  fonds_disponibles: [usd('1500.00'), cdf('420000')],
  soldes_epargne: [usd('680.00')],
}
const repartition = { lignes: [
  { categorie_id: 1, categorie: 'Logement', montant: usd('900.00'), pourcentage: '57.53' },
  { categorie_id: 2, categorie: 'Alimentation', montant: usd('440.00'), pourcentage: '28.12' },
  { categorie_id: 3, categorie: 'Transport', montant: usd('224.50'), pourcentage: '14.35' },
] }
const evolution = { lignes: [
  { periode: '2026-05', revenus: usd('2340.00'), depenses: usd('1500.00') },
  { periode: '2026-06', revenus: usd('2400.00'), depenses: usd('1564.50') },
] }
const charge = { isPending: true }

function Exemple({ periode, onChange, ...requetes }) {
  const [choix, changer] = useState(periode)
  return <TableauDeBord {...requetes} periode={choix} onChange={valeur => {
    changer(valeur)
    onChange(valeur)
  }} />
}

const meta = preview.meta({
  component: TableauDeBord,
  args: {
    periode: PERIODE_PAR_DEFAUT,
    synthese: { data: synthese },
    repartition: { data: repartition },
    evolution: { data: evolution },
    onChange: fn(),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={null} />}>
          <Route index element={<Exemple {...args} />} />
          <Route path="operations/nouvelle" element={<h1>Nouvelle opération</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })

export const TauxManquant = meta.story({
  args: { synthese: { data: {
    ...synthese,
    patrimoine: { ...synthese.patrimoine, total_reference: null },
    solde_periode: null,
  } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Consulter les taux de change' }))
      .toHaveAttribute('href', '/taux-de-change')
    await expect(canvas.queryByText('Total converti')).not.toBeInTheDocument()
  },
})

export const PeriodeVide = meta.story({
  name: 'Période vide et zéro réel',
  args: {
    synthese: { data: { ...synthese, revenus: usd('0.00'), depenses_nettes: usd('0.00'), solde_periode: usd('0.00'), epargne: usd('0.00') } },
    repartition: { data: { lignes: [] } },
    evolution: { data: { lignes: [] } },
  },
})

export const Chargement = meta.story({
  args: { synthese: charge, repartition: charge, evolution: charge },
})

export const ErreurPartielle = meta.story({
  args: { repartition: { isError: true, error: { message: 'Répartition indisponible.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'Évolution' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.repartition.refetch).toHaveBeenCalledTimes(1)
  },
})

export const PeriodePersonnalisee = meta.story({
  name: 'Période personnalisée',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Période'), 'PERSONNALISEE')
    await expect(args.onChange).toHaveBeenCalledWith({ periode: 'PERSONNALISEE', debut: '', fin: '' })
    await expect(canvas.getByText('Choisissez les deux dates de la période.')).toBeVisible()
    await expect(canvas.queryByRole('heading', { name: 'Sur la période' })).not.toBeInTheDocument()
  },
})
