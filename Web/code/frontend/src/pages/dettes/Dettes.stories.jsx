import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Dettes from './Dettes.jsx'

const m = (montant, devise = 'USD') => ({ montant, devise })
const marie = { id: 1, nom: 'Marie Ilunga', actif: true, type_tiers: 'PERSONNE' }
const association = { id: 2, nom: 'Association de solidarité du quartier', actif: true, type_tiers: 'ORGANISATION' }
const comptes = { data: [
  { id: 1, nom: 'Caisse USD', actif: true, devises: [{ devise: 'USD' }] },
  { id: 2, nom: 'Airtel Money', actif: true, devises: [{ devise: 'CDF' }] },
] }
const dette = { id: 1, sens: 'DETTE', tiers: marie, initial: m('120.00'), restant: m('30.00'),
  statut: 'EN_COURS', date_engagement: '2026-12-01', echeance: '2027-01-01', operation_initiale_id: 20 }
const soldee = { ...dette, id: 2, tiers: association, initial: m('150000', 'CDF'), restant: m('0', 'CDF'),
  statut: 'SOLDE', operation_initiale_id: 21 }
const creance = { ...dette, id: 3, sens: 'CREANCE', operation_initiale_id: 22 }
const annulee = { ...dette, id: 4, tiers: association, restant: m('120.00'), statut: 'ANNULE', operation_initiale_id: 23 }

function Exemple({
  compteRequete, tiersRequete, donnees, etatRegistre, sensInitial = 'DETTE',
  creer, creerTier, rembourser, refus, resteApres, charger, suite, attente,
}) {
  const [sens, choisirSens] = useState(sensInitial)
  const [statut, choisirStatut] = useState('')
  const [liste, setListe] = useState(donnees)
  const [tiers, setTiers] = useState(tiersRequete.data)
  const [retourTier, setRetourTier] = useState({})
  const [retourCreation, setRetourCreation] = useState({})
  const [retourRemboursement, setRetourRemboursement] = useState({})
  const [suiteChargee, afficherSuite] = useState(false)
  const visibles = liste.filter(item => item.sens === sens && (!statut || item.statut === statut))
  const creationTier = {
    ...retourTier, reset: () => setRetourTier({}),
    mutate: (corps, { onSuccess }) => {
      creerTier(corps)
      const resultat = { ...corps, id: 9, actif: true }
      setTiers(avant => [...avant, resultat])
      setRetourTier({ isSuccess: true, data: resultat })
      onSuccess(resultat)
    },
  }
  const creation = {
    ...retourCreation, isPending: attente === 'creation', reset: () => setRetourCreation({}),
    mutate: (variables, { onSuccess }) => {
      const { sens, corps } = variables
      creer(sens, corps)
      const resultat = { ...dette, id: 9, sens, tiers: tiers.find(item => item.id === corps.tiers_id),
        initial: m(corps.montant, corps.devise), restant: m(corps.montant, corps.devise),
        echeance: corps.echeance, operation_initiale_id: 30 }
      setListe(avant => [resultat, ...avant])
      setRetourCreation({ isSuccess: true })
      onSuccess(resultat)
    },
  }
  const remboursement = {
    ...retourRemboursement, reset: () => setRetourRemboursement({}),
    mutate: (variables, { onSuccess }) => {
      const { sens, id, corps } = variables
      rembourser(sens, id, corps)
      if (refus) { setRetourRemboursement({ isError: true, error: refus, variables }); return }
      if (resteApres) setListe(avant => avant.map(item => item.id === id
        ? { ...item, restant: resteApres, statut: Number(resteApres.montant) === 0 ? 'SOLDE' : 'EN_COURS' } : item))
      const data = { operation: { id: 50 } }
      setRetourRemboursement({ isSuccess: true, data, variables })
      onSuccess(data)
    },
  }
  const engagements = etatRegistre ?? {
    data: { pages: [{ elements: visibles }, ...(suiteChargee ? [{ elements: suite }] : [])] },
    hasNextPage: Boolean(suite) && !suiteChargee,
    fetchNextPage: () => { charger(); afficherSuite(true) },
  }
  return <Dettes sens={sens} choisirSens={choisirSens} statut={statut} choisirStatut={choisirStatut}
    comptes={compteRequete} tiers={{ ...tiersRequete, data: tiers }} engagements={engagements}
    creationTier={creationTier} creation={creation} remboursement={remboursement} />
}

const meta = preview.meta({
  component: Dettes,
  args: { compteRequete: comptes, tiersRequete: { data: [marie, association] }, donnees: [dette, soldee, creance],
    creer: fn(), creerTier: fn(), rembourser: fn(), charger: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/dettes']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/dettes" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  args: { sensInitial: 'CREANCE' },
})
export const Filtres = meta.story({
  args: { donnees: [dette, soldee, creance, annulee] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Filtrer par statut' }), 'ANNULE')
    await expect(canvas.getByText('Annulée', { selector: '.lf-badge' })).toBeVisible()
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Filtrer par statut' }), 'SOLDE')
    await expect(canvas.getByText('Soldée', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.queryByText('Rembourser la dette', { selector: 'summary' })).not.toBeInTheDocument()
    const bouton = canvas.getByRole('button', { name: 'Créances' })
    bouton.focus()
    await userEvent.keyboard('{Enter}')
    await expect(bouton).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByRole('combobox', { name: 'Filtrer par statut' })).toHaveValue('SOLDE')
  },
})
export const Creation = meta.story({
  name: 'Créer une dette avec un nouveau tiers',
  args: { donnees: [] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Ajouter un tiers', { selector: 'summary' }))
    await userEvent.type(canvas.getByRole('textbox', { name: 'Nom du tiers' }), 'Joseph')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer le tiers' }))
    await expect(args.creerTier).toHaveBeenCalledWith({ nom: 'Joseph', type_tiers: 'PERSONNE' })
    await expect(canvas.getByRole('combobox', { name: 'Tier / personne' })).toHaveValue('9')
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Compte qui reçoit le prêt' }), '1')
    await userEvent.type(canvas.getByRole('textbox', { name: 'Montant initial' }), '50.00')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer la dette' }))
    await expect(args.creer).toHaveBeenCalledWith('DETTE', { tiers_id: 9, compte_id: 1, montant: '50.00', devise: 'USD' })
    await expect(canvas.getByRole('heading', { name: 'Joseph' })).toBeVisible()
  },
})

async function saisirRemboursement(canvas, userEvent, sens, compte, montant) {
  const estDette = sens === 'DETTE'
  await userEvent.click(canvas.getByText(estDette ? 'Rembourser la dette' : 'Enregistrer un remboursement reçu', { selector: 'summary' }))
  await userEvent.selectOptions(canvas.getByRole('combobox', { name: estDette ? 'Compte à débiter' : 'Compte à créditer' }), compte)
  await userEvent.type(canvas.getByRole('textbox', { name: 'Montant du remboursement' }), montant)
}

export const RemboursementPartiel = meta.story({
  args: { donnees: [dette], resteApres: m('20.00') },
  play: async ({ canvas, userEvent, args }) => {
    await saisirRemboursement(canvas, userEvent, 'DETTE', '1', '10.00')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le remboursement' }))
    await expect(args.rembourser).toHaveBeenCalledWith('DETTE', 1, { compte_id: 1, montant: '10.00', devise: 'USD' })
    await expect(canvas.getByText('Remboursement payé enregistré.')).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Voir le remboursement' })).toHaveAttribute('href', '/transactions/50')
  },
})
export const RemboursementTotal = meta.story({
  args: { donnees: [dette], resteApres: m('0.00') },
  play: async ({ canvas, userEvent }) => {
    await saisirRemboursement(canvas, userEvent, 'DETTE', '1', '30.00')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le remboursement' }))
    await expect(canvas.getByText('Soldée', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.queryByText('Rembourser la dette', { selector: 'summary' })).not.toBeInTheDocument()
    await expect(canvas.getByRole('link', { name: 'Voir l’opération d’origine' })).toHaveAttribute('href', '/transactions/20')
  },
})
export const Conversion = meta.story({
  name: 'Remboursement reçu dans une autre devise',
  args: { donnees: [creance], sensInitial: 'CREANCE', resteApres: m('20.00') },
  play: async ({ canvas, userEvent, args }) => {
    await saisirRemboursement(canvas, userEvent, 'CREANCE', '2', '28000')
    await expect(canvas.getByRole('combobox', { name: 'Devise du remboursement' })).toHaveValue('CDF')
    await expect(canvas.getByText('Le serveur applique le taux courant. Le restant est suivi en USD.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le remboursement' }))
    await expect(args.rembourser).toHaveBeenCalledWith('CREANCE', 3, { compte_id: 2, montant: '28000', devise: 'CDF' })
    await expect(canvas.getByText('Remboursement reçu enregistré.')).toBeVisible()
  },
})
export const Refus = meta.story({
  name: 'Dépassement du restant',
  args: { donnees: [dette], refus: { message: 'Le remboursement dépasse le montant restant.' } },
  play: async ({ canvas, userEvent }) => {
    await saisirRemboursement(canvas, userEvent, 'DETTE', '1', '200.00')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer le remboursement' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Le remboursement dépasse le montant restant.')
    await expect(canvas.getByRole('textbox', { name: 'Montant du remboursement' })).toHaveValue('200.00')
  },
})
export const Chargement = meta.story({
  args: { compteRequete: { isPending: true }, tiersRequete: { isPending: true }, etatRegistre: { isPending: true } },
})
export const Erreur = meta.story({
  name: 'Registre indisponible',
  args: { etatRegistre: { isError: true, error: { message: 'Impossible de charger les engagements.' }, refetch: fn() } },
})
export const Vide = meta.story({
  args: { donnees: [] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('Nouvelle dette', { selector: 'h2' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Créer une dette' }))
    await expect(canvas.getByRole('combobox', { name: 'Tier / personne' })).toBeVisible()
  },
})
export const SansCompte = meta.story({ name: 'Aucun compte actif', args: { compteRequete: { data: [] }, donnees: [] } })
export const Enregistrement = meta.story({ name: 'Création en cours', args: { attente: 'creation' } })
export const Pagination = meta.story({
  args: { donnees: [dette], suite: [soldee] },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Afficher plus d’engagements' })
    await userEvent.click(bouton)
    await expect(args.charger).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('heading', { name: association.nom })).toBeVisible()
    await expect(bouton).toHaveAccessibleName('Fin des résultats')
  },
})
