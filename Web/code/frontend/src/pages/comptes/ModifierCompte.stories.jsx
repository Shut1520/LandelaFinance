import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import ModifierCompte from './ModifierCompte'

const montant = (montant, devise) => ({ montant, devise })
const fonds = (devise, solde, initial) => ({
  devise, solde: montant(solde, devise), solde_initial: montant(initial, devise),
})
const airtel = {
  id: 8, nom: 'Airtel Money', type_compte: 'MONNAIE_MOBILE', actif: true, est_epargne: false,
  devises: [fonds('CDF', '85000', '150000')],
}
const deuxDevises = { ...airtel, devises: [...airtel.devises, fonds('USD', '120.50', '100.00')] }
const devisesActives = { data: [
  { code: 'CDF', decimales: 0, active: true },
  { code: 'USD', decimales: 2, active: true },
] }

function Exemple({ compte, devises, enregistrer, designer, ajouter, reactiver, refus, attente }) {
  const [courant, setCourant] = useState(compte.data)
  const [retours, setRetours] = useState({})

  function reussir(action, enregistre, data = enregistre) {
    setCourant(enregistre)
    setRetours(avant => ({ ...avant, [action]: { isSuccess: true, data } }))
  }

  const modification = {
    ...retours.identite,
    isPending: attente === 'identite',
    mutate: (valeurs, { onSuccess }) => {
      enregistrer(valeurs)
      const enregistre = { ...courant, ...valeurs, est_epargne: courant.est_epargne || valeurs.type_compte === 'EPARGNE' }
      reussir('identite', enregistre)
      onSuccess(enregistre)
    },
  }
  const designation = {
    ...retours.epargne,
    mutate: valeur => {
      designer(valeur)
      if (refus) {
        setRetours(avant => ({ ...avant, epargne: { isError: true, error: refus } }))
        return
      }
      reussir('epargne', { ...courant, est_epargne: valeur })
    },
  }
  const ajout = {
    ...retours.devise,
    mutate: ({ devise, solde_initial }) => {
      ajouter({ devise, solde_initial })
      const ligne = fonds(devise, solde_initial, solde_initial)
      reussir('devise', { ...courant, devises: [...courant.devises, ligne] }, ligne)
    },
    reset: () => setRetours(avant => ({ ...avant, devise: undefined })),
  }
  const reactivation = {
    ...retours.reactivation,
    mutate: () => {
      reactiver()
      reussir('reactivation', { ...courant, actif: true })
    },
  }
  return <ModifierCompte compte={{ ...compte, data: courant }} devises={devises}
    modification={modification} designation={designation} ajout={ajout} reactivation={reactivation} />
}

const meta = preview.meta({
  component: ModifierCompte,
  args: { compte: { data: airtel }, devises: devisesActives, enregistrer: fn(), designer: fn(), ajouter: fn(), reactiver: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/comptes/8/modifier']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/comptes/8/modifier" element={<Exemple {...args} />} />
        <Route path="/comptes" element={<h1>Comptes</h1>} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  args: { compte: { data: deuxDevises } },
})
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  args: { compte: { data: { ...airtel, nom: 'Réserve familiale pour les dépenses à long terme', type_compte: 'EPARGNE', est_epargne: true } } },
})
export const Desactive = meta.story({
  name: 'Compte désactivé',
  args: { compte: { data: { ...deuxDevises, actif: false } } },
})
export const Chargement = meta.story({ args: { compte: { isPending: true } } })
export const ErreurCompte = meta.story({
  args: { compte: { isError: true, error: { message: 'Le compte est indisponible.' }, refetch: fn() } },
})
export const ErreurDevises = meta.story({
  args: { devises: { isError: true, error: { message: 'Les devises sont indisponibles.' }, refetch: fn() } },
})
export const Enregistrement = meta.story({
  name: 'Enregistrement en cours',
  args: { attente: 'identite' },
})
export const Identite = meta.story({
  name: 'Modification du nom',
  play: async ({ canvas, userEvent, args }) => {
    const nom = canvas.getByRole('textbox', { name: 'Nom du compte' })
    const bouton = canvas.getByRole('button', { name: 'Enregistrer' })
    await expect(bouton).toBeDisabled()
    await userEvent.type(nom, '   ')
    await expect(bouton).toBeDisabled()
    await userEvent.clear(nom)
    await userEvent.type(nom, 'Compte mobile')
    await userEvent.click(bouton)
    await expect(args.enregistrer).toHaveBeenCalledWith({ nom: 'Compte mobile', type_compte: 'MONNAIE_MOBILE' })
    await expect(canvas.getByText('Enregistré.')).toBeVisible()
    await expect(bouton).toHaveFocus()
    await expect(bouton).toHaveAttribute('aria-disabled', 'true')
  },
})
export const Ajout = meta.story({
  name: 'Ajout de devise',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Solde de départ' }), '120,50')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter' }))
    await expect(args.ajouter).toHaveBeenCalledWith({ devise: 'USD', solde_initial: '120.50' })
    await expect(canvas.getByText('USD ajoutée au compte.')).toBeVisible()
    await expect(canvas.getByRole('heading', { name: 'Devises tenues' })).toHaveFocus()
  },
})
export const Epargne = meta.story({
  name: 'Classement dans l’épargne',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'En faire un compte d’épargne' }))
    await expect(args.designer).toHaveBeenCalledWith(true)
    await expect(canvas.getByText('Le compte est classé dans l’épargne.')).toBeVisible()
  },
})
export const RefusEpargne = meta.story({
  name: 'Retrait de l’épargne refusé',
  args: { compte: { data: { ...airtel, est_epargne: true } }, refus: { message: 'Transférez d’abord les fonds.' } },
  play: async ({ canvas, userEvent, args }) => {
    const nom = canvas.getByRole('textbox', { name: 'Nom du compte' })
    await userEvent.type(nom, ' famille')
    await userEvent.click(canvas.getByRole('button', { name: 'Retirer la qualité d’épargne' }))
    await expect(args.designer).toHaveBeenCalledWith(false)
    await expect(canvas.getByRole('alert')).toHaveTextContent('Transférez d’abord les fonds.')
    await expect(nom).toHaveValue('Airtel Money famille')
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})
export const Reouvrir = meta.story({
  name: 'Réactivation',
  args: { compte: { data: { ...airtel, actif: false } } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole('textbox', { name: 'Nom du compte' })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Réactiver le compte' }))
    await expect(args.reactiver).toHaveBeenCalledOnce()
    await expect(canvas.getByText('Compte réactivé.')).toBeVisible()
    await expect(canvas.getByRole('textbox', { name: 'Nom du compte' })).toHaveValue('Airtel Money')
  },
})
