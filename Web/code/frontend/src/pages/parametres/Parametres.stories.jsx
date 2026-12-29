import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage.jsx'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import Parametres from './Parametres.jsx'

const PREFERENCES = [
  { cle: 'devise_reference', valeur: 'USD' },
  { cle: 'periode_defaut', valeur: 'MOIS_COURANT' },
  { cle: 'inactivite_minutes', valeur: '30' },
  { cle: 'tolerance_doublon_jours', valeur: '2' },
  { cle: 'seuil_alerte_budget_pct', valeur: '80' },
  { cle: 'sauvegarde_auto_frequence', valeur: 'HEBDOMADAIRE' },
  { cle: 'seuil_petite_depense', valeur: '5.00' },
  { cle: 'jours_non_ouvres', valeur: '6,7' },
]

const NOTIFICATIONS = {
  actif: true, canal: 'EMAIL', destination: 'lea@exemple.test', envoi_actif: false,
  dernieres_notifications: [{
    id: 1, canal: 'EMAIL', statut: 'NON_ENVOYEE', cree_le: '2026-12-08T12:00:00Z',
    raison: 'Envoi externe non configuré dans cette installation.',
  }],
}
const NOTIFICATIONS_INACTIVES = {
  actif: false, canal: null, destination: null, envoi_actif: false, dernieres_notifications: [],
}

function Exemple({ parametres, notifications, surEnregistrerParametre, surEnregistrerNotifications, surChangerMotDePasse }) {
  const [preferences, setPreferences] = useState(parametres)
  const [configuration, setConfiguration] = useState(notifications)
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <Parametres parametres={preferences} notifications={configuration}
        surEnregistrerParametre={async (cle, valeur) => {
          await surEnregistrerParametre(cle, valeur)
          setPreferences(ancienne => ({
            ...ancienne, data: ancienne.data.map(ligne => ligne.cle === cle ? { ...ligne, valeur } : ligne),
          }))
        }}
        surEnregistrerNotifications={async saisie => {
          await surEnregistrerNotifications(saisie)
          setConfiguration(ancienne => ({ ...ancienne, data: { ...ancienne.data, ...saisie } }))
        }}
        surChangerMotDePasse={surChangerMotDePasse} />
    </QueryClientProvider>
  )
}

const meta = preview.meta({
  component: Parametres,
  args: {
    parametres: { data: PREFERENCES }, notifications: { data: NOTIFICATIONS },
    surEnregistrerParametre: fn(async () => {}),
    surEnregistrerNotifications: fn(async () => {}),
    surChangerMotDePasse: fn(async () => {}),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: (args, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <MemoryRouter initialEntries={['/parametres']}>
        <style>{base}</style>
        <Routes><Route element={<MiseEnPage deconnexion={null} />}>
          <Route path="/parametres" element={<Exemple {...args} />} />
        </Route></Routes>
      </MemoryRouter>
    </Theme>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' }, apparence: 'light' },
  args: { parametres: { data: [...PREFERENCES, {
    cle: 'reference_interne', description: 'Libellé spécifique fourni par le serveur et conservé dans la liste des préférences',
    valeur: 'Référence de démonstration',
  }] } },
})

export const ApparenceSombre = meta.story({
  globals: { apparence: 'light' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Thème de l’interface'), 'dark')
    await expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await expect(canvas.getByLabelText('Thème', { exact: true })).toHaveValue('dark')
    await expect(args.surEnregistrerParametre).not.toHaveBeenCalled()
  },
})
export const Chargement = meta.story({
  args: { parametres: { isPending: true }, notifications: { isPending: true } },
})
export const ErreurPreferences = meta.story({
  args: { parametres: { isError: true, error: new Error('Les préférences sont indisponibles.'), refetch: fn() } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.parametres.refetch).toHaveBeenCalledTimes(1)
    await expect(canvas.getByLabelText('Mot de passe actuel')).toBeVisible()
    await expect(canvas.getByLabelText('Destination')).toBeVisible()
  },
})
export const PreferencesVides = meta.story({
  args: { parametres: { data: [] }, notifications: { data: NOTIFICATIONS_INACTIVES } },
})
export const NotificationsInaccessibles = meta.story({
  args: { notifications: { isError: true, error: new Error('La configuration est indisponible.'), refetch: fn() } },
})
export const ModificationPreference = meta.story({
  args: { parametres: { data: [PREFERENCES[0]] }, notifications: {} },
  play: async ({ canvas, args, userEvent }) => {
    const enregistrer = canvas.getByRole('button', { name: 'Enregistrer' })
    await expect(enregistrer).toBeDisabled()
    await userEvent.selectOptions(canvas.getByLabelText('Devise de référence'), 'CDF')
    await userEvent.click(enregistrer)
    await expect(args.surEnregistrerParametre).toHaveBeenCalledExactlyOnceWith('devise_reference', 'CDF')
    await expect(await canvas.findByText('Enregistré.')).toBeVisible()
    await expect(enregistrer).toBeDisabled()
  },
})
export const PreferenceHorsBorne = meta.story({
  args: { parametres: { data: [PREFERENCES[4]] }, notifications: {} },
  play: async ({ canvas, args, userEvent }) => {
    const seuil = canvas.getByLabelText('Seuil d’alerte des budgets (%)')
    await userEvent.clear(seuil)
    await userEvent.type(seuil, '150')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await expect(seuil).toHaveAttribute('aria-invalid', 'true')
    await expect(args.surEnregistrerParametre).not.toHaveBeenCalled()
  },
})
export const PreferenceRefusee = meta.story({
  args: {
    parametres: { data: [PREFERENCES[0]] }, notifications: {},
    surEnregistrerParametre: fn(async () => { throw new Error('Devise inconnue ou inactive.') }),
  },
  play: async ({ canvas, userEvent }) => {
    const devise = canvas.getByLabelText('Devise de référence')
    await userEvent.selectOptions(devise, 'CDF')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await expect(await canvas.findByText('Devise inconnue ou inactive.')).toBeVisible()
    await expect(devise).toHaveValue('CDF')
  },
})
export const PreferenceEnCours = meta.story({
  args: { parametres: { data: [PREFERENCES[0]] }, notifications: {}, surEnregistrerParametre: fn(() => new Promise(() => {})) },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Devise de référence'), 'CDF')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await expect(canvas.getByRole('button', { name: 'Enregistrement…' })).toBeDisabled()
    await expect(canvas.getByLabelText('Mot de passe actuel')).not.toBeDisabled()
    await expect(args.surEnregistrerParametre).toHaveBeenCalledTimes(1)
  },
})
export const DestinationRequise = meta.story({
  args: { parametres: { data: [] }, notifications: { data: NOTIFICATIONS_INACTIVES } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Activer les notifications externes' }))
    await userEvent.selectOptions(canvas.getByLabelText('Canal'), 'EMAIL')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await expect(canvas.getByLabelText('Destination')).toHaveAttribute('aria-invalid', 'true')
    await expect(args.surEnregistrerNotifications).not.toHaveBeenCalled()
  },
})
export const NotificationEnregistree = meta.story({
  args: { parametres: { data: [] }, notifications: { data: NOTIFICATIONS_INACTIVES } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Activer les notifications externes' }))
    await userEvent.selectOptions(canvas.getByLabelText('Canal'), 'EMAIL')
    await userEvent.type(canvas.getByLabelText('Destination'), 'lea@exemple.test')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer' }))
    await expect(args.surEnregistrerNotifications).toHaveBeenCalledExactlyOnceWith({
      actif: true, canal: 'EMAIL', destination: 'lea@exemple.test',
    })
    await expect(await canvas.findByText('Configuration enregistrée.')).toBeVisible()
  },
})

async function saisirMotDePasse(canvas, userEvent, confirmation) {
  await userEvent.type(canvas.getByLabelText('Mot de passe actuel', { exact: true }), 'ancien-exemple-1')
  await userEvent.type(canvas.getByLabelText('Nouveau mot de passe', { exact: true }), 'nouvel-exemple-1')
  await userEvent.type(canvas.getByLabelText('Confirmer le nouveau mot de passe'), confirmation)
  await userEvent.click(canvas.getByRole('button', { name: 'Changer le mot de passe' }))
}
export const ConfirmationDifferent = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await saisirMotDePasse(canvas, userEvent, 'autre-exemple-1')
    await expect(await canvas.findByText('Les deux mots de passe diffèrent.')).toBeVisible()
    await expect(args.surChangerMotDePasse).not.toHaveBeenCalled()
  },
})
export const MotDePasseChange = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await saisirMotDePasse(canvas, userEvent, 'nouvel-exemple-1')
    await expect(await canvas.findByText(/Mot de passe changé/)).toBeVisible()
    await expect(args.surChangerMotDePasse).toHaveBeenCalledTimes(1)
    await expect(canvas.getByLabelText('Mot de passe actuel', { exact: true })).toHaveValue('')
    await expect(canvas.getByLabelText('Nouveau mot de passe', { exact: true })).toHaveValue('')
    await expect(canvas.getByLabelText('Confirmer le nouveau mot de passe')).toHaveValue('')
  },
})
