import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Alertes from './Alertes.jsx'

const critique = {
  id: 1, type_alerte: 'BUDGET_DEPASSE', niveau: 'CRITIQUE', statut: 'ACTIVE', creee_le: '2026-12-09T08:30:00Z',
  message: 'Le budget des dépenses du foyer et des fournitures scolaires a dépassé la limite prévue pour décembre.',
}
const attention = {
  id: 2, type_alerte: 'BUDGET_SEUIL', niveau: 'ATTENTION', statut: 'ACTIVE', creee_le: '2026-12-08T09:15:00Z',
  message: 'Le budget Transports a atteint 82 % de sa limite.',
}
const resolue = {
  id: 3, type_alerte: 'AUTRE', niveau: 'INFO', statut: 'RESOLUE', creee_le: '2026-12-02T09:15:00Z',
  resolue_le: '2026-12-05T12:30:00Z', message: 'Le suivi de fin de mois a été traité.',
}
const evolution = [
  { id: 1, ancien_niveau: null, nouveau_niveau: 'ATTENTION', commentaire: 'Création', date_heure: '2026-12-08T09:15:00Z' },
  { id: 2, ancien_niveau: 'ATTENTION', nouveau_niveau: 'CRITIQUE', commentaire: 'Dépassement du seuil mis à jour', date_heure: '2026-12-09T08:30:00Z' },
]
const refus = 'L’évaluation des alertes est temporairement indisponible.'

function Exemple({ donnees, etatRegistre, etatHistorique, resultat, evaluer, ouvrirHistorique, charger, suite }) {
  const [filtres, setFiltres] = useState({ statut: '', niveau: '' })
  const [ouverts, setOuverts] = useState([])
  const [evaluation, setEvaluation] = useState({})
  const [alertes, setAlertes] = useState(donnees)
  const [suiteChargee, setSuiteChargee] = useState(false)
  const liste = alertes.filter(item => (!filtres.statut || item.statut === filtres.statut)
    && (!filtres.niveau || item.niveau === filtres.niveau))
  const registre = etatRegistre ?? {
    data: {}, hasNextPage: Boolean(suite) && !suiteChargee,
    fetchNextPage: () => {
      charger()
      setAlertes(avant => [...avant, ...suite])
      setSuiteChargee(true)
    },
  }
  return <Alertes
    registre={registre} liste={liste} filtres={filtres}
    surFiltres={valeur => { setFiltres(valeur); setOuverts([]) }}
    historiques={Object.fromEntries(ouverts.map(id => [id, etatHistorique]))}
    surHistorique={(id, ouvert) => {
      if (ouvert) ouvrirHistorique(id)
      setOuverts(avant => ouvert ? [...avant, id] : avant.filter(item => item !== id))
    }}
    evaluation={evaluation}
    surEvaluer={() => {
      evaluer()
      if (resultat === 'attente') setEvaluation({ isPending: true })
      else if (resultat === 'refus') setEvaluation({ isError: true, error: { message: refus } })
      else {
        setAlertes(avant => avant.map(item => item.id === critique.id
          ? { ...item, statut: 'RESOLUE', resolue_le: '2026-12-10T09:00:00Z' }
          : item))
        setEvaluation({ isSuccess: true })
      }
    }}
  />
}

const meta = preview.meta({
  component: Alertes,
  args: {
    donnees: [critique, attention, resolue], etatHistorique: { data: evolution },
    evaluer: fn(), ouvrirHistorique: fn(), charger: fn(),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/alertes']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/alertes" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Critique', { selector: '.alertes__niveau' })).toBeVisible()
    await expect(canvas.getByText('Résolue', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.getByText('05/12/2026')).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Paramètres des alertes' })).toHaveAttribute('href', '/parametres')
  },
})

export const Filtres = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Statut' }), 'RESOLUE')
    const niveau = canvas.getByRole('combobox', { name: 'Niveau' })
    await userEvent.selectOptions(niveau, 'CRITIQUE')
    await expect(canvas.getByText('Aucune alerte pour ces filtres.')).toBeVisible()
    await userEvent.selectOptions(niveau, 'INFO')
    await expect(canvas.getByText(resolue.message)).toBeVisible()
    await expect(canvas.queryByText(critique.message)).not.toBeInTheDocument()
  },
})

export const Vide = meta.story({ args: { donnees: [] } })
export const Chargement = meta.story({ args: { donnees: [], etatRegistre: { isPending: true } } })
export const ErreurRegistre = meta.story({
  args: { donnees: [], etatRegistre: { isError: true, error: { message: 'Le registre est indisponible.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etatRegistre.refetch).toHaveBeenCalled()
  },
})

export const Historique = meta.story({
  args: { donnees: [critique] },
  play: async ({ canvas, userEvent, args }) => {
    const sommaire = canvas.getByText('Historique', { selector: 'summary' })
    await expect(args.ouvrirHistorique).not.toHaveBeenCalled()
    await userEvent.click(sommaire)
    await expect(args.ouvrirHistorique).toHaveBeenCalledWith(critique.id)
    await expect(canvas.getByText('Dépassement du seuil mis à jour')).toBeVisible()
    await expect(sommaire).toHaveFocus()
  },
})

export const ErreurHistorique = meta.story({
  args: { etatHistorique: { isError: true, error: { message: 'L’historique est indisponible.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getAllByText('Historique', { selector: 'summary' })[0])
    await expect(canvas.getByRole('alert')).toHaveTextContent('L’historique est indisponible.')
    await expect(canvas.getByText(attention.message)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etatHistorique.refetch).toHaveBeenCalled()
  },
})

export const EvaluationReussie = meta.story({
  args: { donnees: [critique] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Évaluer les alertes' }))
    await expect(args.evaluer).toHaveBeenCalledTimes(1)
    await expect(canvas.getByText('Évaluation terminée.')).toBeVisible()
    await expect(canvas.getByText('Résolue', { selector: '.lf-badge' })).toBeVisible()
  },
})

export const EvaluationEnCours = meta.story({
  args: { resultat: 'attente' },
  play: async ({ canvas, userEvent }) => {
    const bouton = canvas.getByRole('button', { name: 'Évaluer les alertes' })
    await userEvent.click(bouton)
    await expect(bouton).toBeDisabled()
    await expect(bouton).toHaveAttribute('aria-busy', 'true')
    await expect(bouton).toHaveTextContent('Évaluation en cours')
  },
})

export const EvaluationRefusee = meta.story({
  args: { donnees: [critique], resultat: 'refus' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Évaluer les alertes' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent(refus)
    await expect(canvas.getByText('Active', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.queryByText('Évaluation terminée.')).not.toBeInTheDocument()
  },
})

export const Pagination = meta.story({
  args: { donnees: [critique], suite: [attention] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Charger plus d’alertes' }))
    await expect(args.charger).toHaveBeenCalledTimes(1)
    await expect(canvas.getByText(critique.message)).toBeVisible()
    await expect(canvas.getByText(attention.message)).toBeVisible()
  },
})

export const HistoriqueChargement = meta.story({
  args: { donnees: [critique], etatHistorique: { isPending: true } },
  play: async ({ canvas, userEvent }) => {
    const sommaire = canvas.getByText('Historique', { selector: 'summary' })
    await userEvent.click(sommaire)
    await expect(canvas.getByText('Chargement de l’historique…')).toBeVisible()
    await expect(sommaire).toHaveFocus()
  },
})

export const HistoriqueVide = meta.story({
  args: { donnees: [critique], etatHistorique: { data: [] } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Historique', { selector: 'summary' }))
    await expect(canvas.getByText('Aucune évolution enregistrée.')).toBeVisible()
  },
})

export const ActualisationRefusee = meta.story({
  args: {
    donnees: [critique],
    etatRegistre: { data: {}, isError: true, isRefetchError: true },
    etatHistorique: { data: evolution, isError: true, isRefetchError: true },
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('L’actualisation a échoué. Les dernières alertes restent affichées.')).toBeVisible()
    await userEvent.click(canvas.getByText('Historique', { selector: 'summary' }))
    await expect(canvas.getByText('L’actualisation a échoué. Le dernier historique reste affiché.')).toBeVisible()
    await expect(canvas.getByText('Dépassement du seuil mis à jour')).toBeVisible()
  },
})
