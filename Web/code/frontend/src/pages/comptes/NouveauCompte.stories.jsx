import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import base from '../../styles/base.css?inline'
import MiseEnPage from '../../layouts/MiseEnPage'
import LignesDevises from './LignesDevises'
import NouveauCompte from './NouveauCompte'

const devises = { data: [
  { code: 'USD', decimales: 2, active: true },
  { code: 'CDF', decimales: 0, active: true },
] }

const meta = preview.meta({
  component: NouveauCompte,
  subcomponents: { LignesDevises },
  args: { devises, enregistrer: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: ({ devises, enregistrer, erreurChamp, ...creation }) => (
    <MemoryRouter initialEntries={['/comptes/nouveau']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/comptes/nouveau" element={
          <NouveauCompte devises={devises} creation={{ ...creation, mutate: (valeurs, { onError }) => {
            enregistrer(valeurs)
            if (erreurChamp) onError(erreurChamp)
          } }} />
        } />
        <Route path="/comptes" element={<h1>Comptes</h1>} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('Nom du compte'), 'Airtel Money')
    await userEvent.selectOptions(canvas.getByLabelText('Type de compte'), 'MONNAIE_MOBILE')
    await userEvent.type(canvas.getByRole('textbox', { name: 'Solde de départ' }), '120,50')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter une devise' }))
    const [usd, cdf] = canvas.getAllByRole('textbox', { name: 'Solde de départ' })
    await userEvent.type(cdf, '85000')
    await expect(usd).toHaveValue('120,50')
    await expect(cdf).toHaveValue('85000')
  },
})

export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Type de compte'), 'EPARGNE')
    await expect(canvas.getByText('Les fonds de ce compte sont classés dans l’épargne.')).toBeVisible()
  },
})

export const Mobile = meta.story({ globals: { viewport: { value: 'telephone' }, apparence: 'light' } })

export const GestionDesDevises = meta.story({
  name: 'Ajout et retrait de devise',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByLabelText('Nom du compte'), 'Caisse')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter une devise' }))
    const [usd, cdf] = canvas.getAllByLabelText('Devise')
    await expect(cdf).toHaveFocus()
    await expect(cdf.options).toHaveLength(1)
    await expect(canvas.queryByRole('button', { name: 'Ajouter une devise' })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Retirer CDF' }))
    await expect(usd).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: 'Créer le compte' }))
    await expect(args.enregistrer).toHaveBeenCalledWith({
      nom: 'Caisse', type_compte: 'ESPECES', est_epargne: false, devises: [{ devise: 'USD', solde_initial: '0' }],
    })
  },
})

export const Validation = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Créer le compte' }))
    await expect(canvas.getByText('Champ obligatoire.')).toBeVisible()
    await expect(canvas.getByLabelText('Nom du compte')).toHaveFocus()
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})

export const NomDejaUtilise = meta.story({
  name: 'Nom déjà utilisé',
  args: { erreurChamp: { champs: { nom: 'Un compte porte déjà ce nom.' } } },
  play: async ({ canvas, userEvent }) => {
    const nom = canvas.getByLabelText('Nom du compte')
    await userEvent.type(nom, 'Airtel Money')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer le compte' }))
    await expect(nom).toHaveAccessibleDescription('Un compte porte déjà ce nom.')
    await expect(nom).toHaveValue('Airtel Money')
  },
})

export const Chargement = meta.story({ args: { devises: { isPending: true } } })
export const SansDevise = meta.story({ args: { devises: { data: [] } } })
export const ErreurDevises = meta.story({
  name: 'Erreur de chargement',
  args: { devises: { isError: true, error: { message: 'Les devises sont indisponibles.' }, refetch: fn() } },
})
export const Enregistrement = meta.story({
  name: 'Création en cours',
  args: { isPending: true },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('button', { name: 'Création…' })).toHaveAttribute('aria-disabled', 'true')
    await expect(canvas.getByLabelText('Nom du compte')).toBeDisabled()
    await expect(args.enregistrer).not.toHaveBeenCalled()
  },
})
export const ErreurCreation = meta.story({
  name: 'Création interrompue',
  args: { error: { message: 'La connexion a été interrompue. Réessayez.', champs: {} } },
})
