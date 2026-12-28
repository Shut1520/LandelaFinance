import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import Categories from './Categories.jsx'

const alimentation = { id: 1, nom: 'Alimentation', sens: 'DEPENSE', personnalisee: false, active: true }
const jardin = { id: 16, nom: 'Jardin', sens: 'DEPENSE', personnalisee: true, active: true }
const travaux = { id: 17, nom: 'Entretien et travaux de la maison familiale', sens: 'DEPENSE', personnalisee: true, active: false }
const salaire = { id: 18, nom: 'Salaire', sens: 'REVENU', personnalisee: false, active: true }
const liste = [alimentation, jardin, travaux, salaire]
const doublon = { champs: { nom: 'Une catégorie porte déjà ce nom pour ce sens.' } }

function Exemple({ donnees, etatInitial = 'actifs', requete, refus, creer, renommer, desactiver, reactiver, attendre }) {
  const [sens, choisirSens] = useState('DEPENSE')
  const [etat, choisirEtat] = useState(etatInitial)
  const [categories, definir] = useState(donnees)
  const [retours, setRetours] = useState({})

  function operation(action, appel, preparer) {
    return {
      ...retours[action],
      isPending: action === attendre,
      reset: () => setRetours(avant => ({ ...avant, [action]: undefined })),
      mutate: (corps, { onSuccess }) => {
        appel(corps)
        const erreur = refus?.[action]
        if (erreur) {
          setRetours(avant => ({ ...avant, [action]: { isError: true, error: erreur } }))
          return
        }
        const resultat = preparer(corps)
        definir(avant => avant.some(c => c.id === resultat.id)
          ? avant.map(c => c.id === resultat.id ? resultat : c) : [...avant, resultat])
        setRetours(avant => ({ ...avant, [action]: { isSuccess: true, data: resultat } }))
        onSuccess(resultat)
      },
    }
  }

  const visibles = categories.filter(c => c.sens === sens && (etat === 'toutes' || c.active === (etat === 'actifs')))
  return (
    <Categories sens={sens} etat={etat} choisirSens={choisirSens} choisirEtat={choisirEtat}
      categories={requete ?? { data: visibles }}
      creation={operation('creation', creer, corps => ({ id: 20, ...corps, personnalisee: true, active: true }))}
      modification={operation('modification', renommer, ({ id, nom }) => ({ ...categories.find(c => c.id === id), nom }))}
      desactivation={operation('desactivation', desactiver, id => ({ ...categories.find(c => c.id === id), active: false }))}
      reactivation={operation('reactivation', reactiver, id => ({ ...categories.find(c => c.id === id), active: true }))} />
  )
}

const meta = preview.meta({
  component: Categories,
  args: { donnees: liste, creer: fn(), renommer: fn(), desactiver: fn(), reactiver: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/categories']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/categories" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  args: { etatInitial: 'toutes' },
})
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  args: { etatInitial: 'toutes' },
})
export const CreationRepliable = meta.story({
  name: 'Panneau de création replié',
  play: async ({ canvas, userEvent }) => {
    const champ = canvas.getByRole('textbox', { name: 'Nom' })
    await userEvent.type(champ, 'Transport')
    const entete = canvas.getByText('Nouvelle catégorie')
    await userEvent.click(entete)
    await expect(champ).not.toBeVisible()
    await userEvent.click(entete)
    await expect(champ).toHaveValue('Transport')
    await userEvent.click(entete)
  },
})
export const Filtres = meta.story({
  play: async ({ canvas, userEvent }) => {
    const revenus = canvas.getByRole('button', { name: 'Revenus' })
    revenus.focus()
    await userEvent.keyboard('{Enter}')
    await expect(revenus).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByText('Salaire')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Renommer Salaire' })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Désactivées' }))
    await expect(canvas.getByText('Aucune catégorie dans cette vue.')).toBeVisible()
  },
})
export const Creation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Nom' }), 'Livres')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer la catégorie' }))
    await expect(args.creer).toHaveBeenCalledWith({ nom: 'Livres', sens: 'DEPENSE' })
    await expect(canvas.getByText('Livres', { exact: true })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Actives' })).toHaveAttribute('aria-pressed', 'true')
  },
})
export const NomDejaUtilise = meta.story({
  name: 'Nom déjà utilisé',
  args: { refus: { creation: doublon } },
  play: async ({ canvas, userEvent }) => {
    const nom = canvas.getByRole('textbox', { name: 'Nom' })
    await userEvent.type(nom, 'Jardin')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer la catégorie' }))
    await expect(nom).toHaveAccessibleDescription(doublon.champs.nom)
    await expect(nom).toHaveValue('Jardin')
  },
})
export const Renommer = meta.story({
  name: 'Renommage',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Renommer Jardin' }))
    await expect(canvas.getByRole('heading', { name: 'Renommer « Jardin »' })).toHaveFocus()
    const nom = canvas.getByRole('textbox', { name: 'Nouveau nom' })
    const confirmer = canvas.getByRole('button', { name: 'Renommer', exact: true })
    await expect(confirmer).toBeDisabled()
    await userEvent.clear(nom)
    await userEvent.type(nom, 'Potager')
    await userEvent.click(confirmer)
    await expect(args.renommer).toHaveBeenCalledWith({ id: 16, nom: 'Potager' })
    await expect(canvas.getByText('Potager', { exact: true })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Renommer Potager' })).toHaveFocus()
  },
})
export const Confirmation = meta.story({
  name: 'Confirmer la désactivation',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Désactiver Jardin' }))
    await expect(canvas.getByRole('heading', { name: 'Désactiver « Jardin » ?' })).toHaveFocus()
    await expect(canvas.getByRole('dialog')).toHaveTextContent('Les opérations existantes garderont cette catégorie.')
    await expect(args.desactiver).not.toHaveBeenCalled()
  },
})
export const Desactivation = meta.story({
  name: 'Retour au filtre après désactivation',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Désactiver Jardin' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Désactiver', exact: true }))
    await expect(args.desactiver).toHaveBeenCalledWith(16)
    await expect(canvas.queryByText('Jardin', { exact: true })).not.toBeInTheDocument()
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Actives' })).toHaveFocus())
  },
})
export const Reactivation = meta.story({
  name: 'Réactivation',
  args: { etatInitial: 'desactivees' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Réactiver Entretien/ }))
    await expect(args.reactiver).toHaveBeenCalledWith(17)
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Désactivées' })).toHaveFocus())
  },
})
export const Chargement = meta.story({ args: { requete: { isPending: true } } })
export const Vide = meta.story({ args: { donnees: [] } })
export const ErreurRequete = meta.story({
  name: 'Registre indisponible',
  args: { requete: { isError: true, error: { message: 'Les catégories sont indisponibles.' }, refetch: fn() } },
})
export const CreationEnCours = meta.story({
  name: 'Création en cours',
  args: { attendre: 'creation' },
})

export const RefusRenommage = meta.story({
  name: 'Renommage refusé',
  args: { refus: { modification: doublon } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Renommer Jardin' }))
    const nom = canvas.getByRole('textbox', { name: 'Nouveau nom' })
    await userEvent.clear(nom)
    await userEvent.type(nom, 'Alimentation')
    await userEvent.click(canvas.getByRole('button', { name: 'Renommer', exact: true }))
    await expect(nom).toHaveAccessibleDescription(doublon.champs.nom)
    await expect(nom).toHaveValue('Alimentation')
  },
})
export const RefusDesactivation = meta.story({
  name: 'Désactivation refusée',
  args: { refus: { desactivation: { message: 'La désactivation est temporairement indisponible.' } } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Désactiver Jardin' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Désactiver', exact: true }))
    await expect(canvas.getByRole('dialog')).toHaveTextContent('La désactivation est temporairement indisponible.')
  },
})
