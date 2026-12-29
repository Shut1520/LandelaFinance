import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import { PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes.js'
import Analyses from './Analyses.jsx'

const m = (montant, devise = 'USD') => ({ montant, devise })
const periode = { periode: 'MOIS_COURANT', debut: '2026-12-01', fin: '2026-12-31' }
const ligne = (libelle, montant, pourcentage, donnees = {}) => ({ libelle, montant, pourcentage, ...donnees })
const nettes = {
  periode, total: m('1000.00'),
  lignes: [
    ligne('Logement, énergie et entretien des équipements du foyer', m('843.20'), '84.32', { categorie_id: 1 }),
    ligne('Alimentation', m('123.40'), '12.34', { categorie_id: 2 }),
    ligne('Transports', m('33.40'), '3.34', { categorie_id: 3 }),
  ],
}
const brutes = {
  ...nettes, total: m('1050.00'),
  lignes: [
    ligne(nettes.lignes[0].libelle, m('893.20'), '85.07', { categorie_id: 1 }),
    ligne('Alimentation', m('123.40'), '11.75', { categorie_id: 2 }),
    ligne('Transports', m('33.40'), '3.18', { categorie_id: 3 }),
  ],
}
const natures = {
  periode, total: m('1000.00'),
  lignes: [ligne('NECESSAIRE', m('876.60'), '87.66'), ligne('UTILE', m('123.40'), '12.34')],
}
const comptes = {
  periode, total: m('1000.00'),
  lignes: [ligne('Portefeuille mobile', m('700.00'), '70.00'), ligne('Caisse principale', m('300.00'), '30.00')],
}
const mensuelles = {
  periode: { periode: 'ANNEE', debut: '2026-01-01', fin: '2026-12-31' }, total: m('1000.00'),
  lignes: [ligne('2026-12', m('650.00'), '65.00'), ligne('2026-11', m('350.00'), '35.00')],
}
const tauxManquant = {
  periode, total: null,
  lignes: [ligne('Transports', m('33.40'), null), ligne('Logement', null, null)],
}
const zeroNet = {
  periode, total: m('0.00'),
  lignes: [ligne('Alimentation', m('20.00'), null), ligne('Transports', m('-20.00'), null)],
}
const partsSignees = {
  periode, total: m('50.00'),
  lignes: [ligne('Alimentation', m('60.00'), '120.00'), ligne('Transports', m('-10.00'), '-20.00')],
}

function Exemple({ etat, donnees, variantes, changerPeriode, changerGroupe, changerNet, periodeInitiale }) {
  const [periode, setPeriode] = useState(periodeInitiale)
  const [groupe, setGroupe] = useState('CATEGORIE')
  const [net, setNet] = useState(true)
  const data = variantes?.[`${groupe}-${net}`] ?? donnees
  const analyse = etat ?? { data }
  return <Analyses
    analyse={analyse} periode={periode} groupe={groupe} net={net}
    surPeriode={valeur => {
      setPeriode(valeur)
      if (!verifierPeriode(valeur)) changerPeriode(valeur)
    }}
    surGroupe={valeur => { setGroupe(valeur); changerGroupe(valeur) }}
    surNet={valeur => { setNet(valeur); changerNet(valeur) }}
  />
}

const meta = preview.meta({
  component: Analyses,
  args: { donnees: nettes, periodeInitiale: PERIODE_PAR_DEFAUT, changerPeriode: fn(), changerGroupe: fn(), changerNet: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/analyses']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/analyses" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Poste le plus élevé')).toBeVisible()
    await expect(canvas.getByText('84,32 % du total')).toBeVisible()
    await expect(canvas.getByText('01/12/2026')).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Habitudes et comparaison' })).toHaveAttribute('href', '/analyses/habitudes')
  },
})

export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  args: { donnees: {
    periode, total: m('1000000', 'CDF'),
    lignes: [
      ligne(nettes.lignes[0].libelle, m('843200', 'CDF'), '84.32', { categorie_id: 1 }),
      ligne('Alimentation', m('123400', 'CDF'), '12.34', { categorie_id: 2 }),
      ligne('Transports', m('33400', 'CDF'), '3.34', { categorie_id: 3 }),
    ],
  } },
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Détail des dépenses' })).toBeVisible()
    await expect(canvas.getByRole('rowheader', { name: nettes.lignes[0].libelle })).toBeVisible()
  },
})

export const Regroupements = meta.story({
  args: {
    periodeInitiale: { ...PERIODE_PAR_DEFAUT, periode: 'ANNEE' },
    donnees: { ...nettes, periode: mensuelles.periode },
    variantes: {
      'NATURE-true': { ...natures, periode: mensuelles.periode },
      'COMPTE-true': { ...comptes, periode: mensuelles.periode },
      'MOIS-true': mensuelles,
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const groupe = canvas.getByLabelText('Grouper par')
    await userEvent.selectOptions(groupe, 'NATURE')
    await expect(args.changerGroupe).toHaveBeenCalledWith('NATURE')
    await expect(canvas.getByRole('rowheader', { name: 'Nécessaire' })).toBeVisible()
    await userEvent.selectOptions(groupe, 'COMPTE')
    await expect(canvas.getByRole('rowheader', { name: 'Portefeuille mobile' })).toBeVisible()
    await userEvent.selectOptions(groupe, 'MOIS')
    await expect(canvas.getByRole('rowheader', { name: 'décembre 2026' })).toBeVisible()
  },
})

export const DepensesBrutes = meta.story({
  args: { variantes: { 'CATEGORIE-false': brutes } },
  play: async ({ canvas, userEvent, args }) => {
    const option = canvas.getByRole('checkbox', { name: 'Déduire les remboursements' })
    await expect(option).toBeChecked()
    await userEvent.click(option)
    await expect(args.changerNet).toHaveBeenCalledWith(false)
    await expect(canvas.getByText('Dépenses brutes')).toBeVisible()
    await expect(canvas.getByText('85,07 % du total')).toBeVisible()
  },
})

export const PeriodePersonnalisee = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Période'), 'PERSONNALISEE')
    await expect(canvas.getByText('Choisissez les deux dates de la période.')).toBeVisible()
    await userEvent.type(canvas.getByLabelText('Du'), '2026-12-01')
    const fin = canvas.getByLabelText('Au')
    await userEvent.type(fin, '2026-11-30')
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await expect(canvas.queryByRole('heading', { name: 'Résultats' })).not.toBeInTheDocument()
    await expect(args.changerPeriode).not.toHaveBeenCalled()
    await userEvent.clear(fin)
    await userEvent.type(fin, '2026-12-31')
    await expect(args.changerPeriode).toHaveBeenCalledWith({
      periode: 'PERSONNALISEE', debut: '2026-12-01', fin: '2026-12-31',
    })
    await expect(canvas.getByRole('heading', { name: 'Résultats' })).toBeVisible()
  },
})

export const TauxManquant = meta.story({
  args: { donnees: tauxManquant },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('Taux manquant')).toHaveLength(2)
    await expect(canvas.queryByText('Poste le plus élevé')).not.toBeInTheDocument()
    await expect(canvas.getByRole('rowheader', { name: 'Transports' })).toBeVisible()
  },
})

export const TotalNul = meta.story({
  args: { donnees: zeroNet },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Taux manquant')).not.toBeInTheDocument()
    await expect(canvas.getByText('Les parts sont indisponibles lorsque le total est nul ou négatif.')).toBeVisible()
    await expect(canvas.getByRole('rowheader', { name: 'Alimentation' })).toBeVisible()
  },
})

export const PartsSignees = meta.story({
  args: { donnees: partsSignees },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('120,00 % du total')).toBeVisible()
    await expect(canvas.getByText('-20,00 % du total')).toBeVisible()
    await expect(canvas.queryByText('Poste le plus élevé')).not.toBeInTheDocument()
  },
})

export const Vide = meta.story({ args: { donnees: { periode, total: m('0.00'), lignes: [] } } })
export const Chargement = meta.story({ args: { etat: { isPending: true } } })

export const ErreurAnalyse = meta.story({
  args: { etat: { isError: true, error: { message: 'Les analyses sont indisponibles.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etat.refetch).toHaveBeenCalledTimes(1)
  },
})

export const ActualisationRefusee = meta.story({
  args: { etat: { data: nettes, isError: true, isRefetchError: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('L’actualisation a échoué. Les derniers résultats de cette sélection restent affichés.')).toBeVisible()
    await expect(canvas.getByRole('table', { name: 'Détail des dépenses' })).toBeVisible()
  },
})
