import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import { verifierPeriode } from '../../utils/periodes.js'
import { AUTRE_DEVISE } from '../../services/taux.js'
import Conversion from './Conversion.jsx'
import FormulaireTaux from './FormulaireTaux.jsx'
import HistoriqueTaux from './HistoriqueTaux.jsx'
import Taux from './Taux.jsx'

const tauxActuel = {
  id: 3, taux: '2800.0000', ancien_taux: '2750.0000',
  fixe_le: '2026-10-12T08:00:00Z', motif: 'Révision du taux après le relevé des opérations de la semaine.',
}
const tauxInitial = { id: 1, taux: '2750.0000', fixe_le: '2026-09-01T08:00:00Z' }
const courantInitial = { data: tauxActuel }
const periodeInitiale = { periode: 'ANNEE', debut: '', fin: '' }
const versions = { data: { pages: [{ elements: [tauxActuel, tauxInitial] }] } }
const sansTaux = { isError: true, error: { code: 'TAUX_NON_INITIALISE' } }
const estimations = {
  USD: { cible: { montant: '280000', devise: 'CDF' }, taux: tauxActuel.taux },
  CDF: { cible: { montant: '0.50', devise: 'USD' }, taux: tauxActuel.taux },
}

function Exemple({ courant, requete, enregistrer, erreurEnvoi, etatConversion, attenteEnvoi, charger, suite }) {
  const [taux, choisirTaux] = useState(courant.data)
  const [retour, setRetour] = useState({})
  const [source, setSource] = useState('USD')
  const [montant, saisirMontant] = useState(null)
  const [periode, choisirPeriode] = useState(periodeInitiale)
  const [suivante, afficherSuite] = useState(false)
  const fixation = {
    ...retour, isPending: attenteEnvoi, reset: () => setRetour({}),
    mutate: (corps, options) => {
      enregistrer(corps)
      if (erreurEnvoi) {
        setRetour({ error: erreurEnvoi })
        options.onError(erreurEnvoi)
        return
      }
      choisirTaux({ ...tauxActuel, ...corps })
      setRetour({ isSuccess: true })
      options.onSuccess()
    },
  }
  const conversion = {
    source, saisirMontant,
    choisirSource: code => { setSource(code); saisirMontant(null) },
    resultat: (source === 'USD' && montant === '100') || (source === 'CDF' && montant === '1400')
      ? estimations[source] : undefined,
    ...etatConversion,
  }
  const historique = {
    periode, choisirPeriode, erreurPeriode: verifierPeriode(periode),
    requete: {
      ...requete,
      data: suivante ? { pages: [...requete.data.pages, { elements: suite }] } : requete.data,
      hasNextPage: !suivante && requete.hasNextPage,
      fetchNextPage: () => { charger(); if (suite) afficherSuite(true) },
    },
  }
  return <Taux courant={taux ? { data: taux } : courant}
    fixation={fixation} conversion={conversion} historique={historique} />
}

const meta = preview.meta({
  component: Taux,
  subcomponents: { FormulaireTaux, Conversion, HistoriqueTaux },
  args: { courant: courantInitial, requete: versions, enregistrer: fn(), charger: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/taux-de-change']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/taux-de-change" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  args: { etatConversion: { resultat: estimations.USD } },
})
export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })
export const PremierTaux = meta.story({
  name: 'Aucun taux fixé',
  args: { courant: sansTaux, requete: { data: { pages: [{ elements: [] }] } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Montant' })).toBeDisabled()
    await expect(canvas.getByRole('heading', { name: 'Fixer le taux de départ' })).toBeVisible()
  },
})
async function proposerRemplacement(canvas, userEvent) {
  await userEvent.type(canvas.getByRole('textbox', { name: 'Nouveau taux (CDF pour 1 USD)' }), '2850')
  await userEvent.type(canvas.getByRole('textbox', { name: 'Motif du changement' }), 'Révision hebdomadaire')
  await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le taux' }))
}

export const Confirmation = meta.story({
  name: 'Confirmer le remplacement',
  play: async ({ canvas, userEvent, args }) => {
    await proposerRemplacement(canvas, userEvent)
    await expect(canvas.getByRole('heading', { name: 'Remplacer le taux ?' })).toHaveFocus()
    await expect(canvas.getByRole('dialog')).toHaveTextContent('Motif du changement · Révision hebdomadaire')
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})
export const RefusEnvoi = meta.story({
  name: 'Refus du serveur',
  args: { erreurEnvoi: { code: 'MOTIF_REQUIS', champs: { motif: 'Motif requis.' } } },
  play: async ({ canvas, userEvent, args }) => {
    await proposerRemplacement(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Remplacer le taux', exact: true }))
    await expect(args.enregistrer).toHaveBeenCalledWith({ taux: '2850', motif: 'Révision hebdomadaire' })
    await expect(canvas.getByText(/Le motif est obligatoire/)).toBeVisible()
    await expect(canvas.getByRole('textbox', { name: 'Motif du changement' })).toHaveValue('Révision hebdomadaire')
  },
})
export const TauxInvalide = meta.story({
  name: 'Taux invalide',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Nouveau taux (CDF pour 1 USD)' }), '0')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le taux' }))
    await expect(canvas.getByText('Indiquez un taux strictement positif.')).toBeVisible()
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})
export const Estimation = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Montant' }), '100')
    await expect(canvas.getByText(/arrondi à l’unité/)).toBeVisible()
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Vers' }), 'USD')
    await expect(canvas.getByRole('combobox', { name: 'De' })).toHaveValue(AUTRE_DEVISE.USD)
    const montant = canvas.getByRole('textbox', { name: 'Montant' })
    await expect(montant).toHaveValue('')
    await expect(canvas.queryByText('Estimation')).not.toBeInTheDocument()
    await userEvent.type(montant, '1400')
    await expect(canvas.getByText(/arrondi au centime/)).toBeVisible()
  },
})
export const ErreurConversion = meta.story({
  name: 'Simulation indisponible',
  args: { etatConversion: { erreur: { message: 'La conversion est indisponible.' } } },
})
export const Chargement = meta.story({ args: { courant: { isPending: true }, requete: { isPending: true } } })
export const PanneTaux = meta.story({
  name: 'Taux indisponible',
  args: { courant: { isError: true, error: { message: 'Le taux actuel est indisponible.' }, refetch: fn() } },
})
export const Pagination = meta.story({
  args: { requete: { data: { pages: [{ elements: [tauxActuel] }] }, hasNextPage: true }, suite: [tauxInitial] },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Afficher plus' })
    await userEvent.click(bouton)
    await expect(args.charger).toHaveBeenCalledOnce()
    await expect(canvas.getByText(/Départ à/)).toBeVisible()
    await expect(bouton).toHaveAccessibleName('Fin des résultats')
    await expect(bouton).toHaveFocus()
  },
})
export const ErreurHistorique = meta.story({
  name: 'Page suivante indisponible',
  args: { requete: { ...versions, hasNextPage: true, isError: true, isFetchNextPageError: true } },
})
export const PeriodeIncomplete = meta.story({
  name: 'Période personnalisée',
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Période' }), 'PERSONNALISEE')
    await expect(canvas.getByText('Choisissez les deux dates de la période.')).toBeVisible()
  },
})

export const Enregistrement = meta.story({
  name: 'Enregistrement en cours',
  args: { attenteEnvoi: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Nouveau taux (CDF pour 1 USD)' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Enregistrement…' })).toHaveAttribute('aria-disabled', 'true')
  },
})
export const CalculEnCours = meta.story({
  name: 'Simulation en cours',
  args: { etatConversion: { enCalcul: true } },
})
export const Initialisation = meta.story({
  name: 'Enregistrer le taux de départ',
  args: { courant: sansTaux, requete: { data: { pages: [{ elements: [] }] } } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Nouveau taux (CDF pour 1 USD)' }), '2800')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le taux' }))
    await expect(args.enregistrer).toHaveBeenCalledWith({ taux: '2800' })
    await expect(canvas.getByText('Taux enregistré.')).toBeVisible()
    await expect(canvas.getByRole('textbox', { name: 'Montant' })).toBeEnabled()
  },
})
