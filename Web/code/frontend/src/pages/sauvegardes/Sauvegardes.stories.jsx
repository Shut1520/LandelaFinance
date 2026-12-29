import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Sauvegardes from './Sauvegardes.jsx'

const fiche = {
  id: 25,
  nom_fichier: 'fintrack-20261210T120000-manuelle.db',
  cree_le: '2026-12-10T12:00:00Z',
  type_sauvegarde: 'MANUELLE',
  empreinte: '1234567890abcdef'.repeat(4),
  version_schema: 7,
  taille_octets: 204800,
}
const securite = {
  ...fiche, id: 26, nom_fichier: 'fintrack-20261211T100000-securite.db',
  cree_le: '2026-12-11T10:00:00Z', type_sauvegarde: 'SECURITE',
}
const resultat = {
  id: 8, sauvegarde_id: fiche.id, sauvegarde_securite_id: securite.id,
  date_heure: '2026-12-11T10:00:00Z', resultat: 'REUSSIE',
}
const liste = { data: { elements: [fiche, securite] } }
const journal = { data: { elements: [resultat, { ...resultat, id: 9, resultat: 'ECHEC' }] } }
const vide = { data: { elements: [] } }
const attend = () => new Promise(() => {})

const meta = preview.meta({
  component: Sauvegardes,
  args: {
    liste, journal,
    comptes: { data: { elements: [{ id: 1, nom: 'Portefeuille' }] } },
    categories: { data: [{ id: 2, nom: 'Alimentation' }] },
    surCreer: fn(async () => fiche),
    surRestaurer: fn(async () => resultat),
    surTelecharger: fn(async () => {}),
    surExporterJournal: fn(async () => {}),
    surExporterTransactions: fn(async () => {}),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/sauvegardes']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/sauvegardes" element={<Sauvegardes {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' }, apparence: 'light' },
  args: { liste: { data: { elements: [{
    ...fiche, nom_fichier: 'fintrack-20261210T120000-sauvegarde-avant-cloture-annuelle-simulation.db',
  }] } } },
})
export const RegistresVides = meta.story({ args: { liste: vide, journal: vide } })
export const Chargement = meta.story({
  args: { liste: { isPending: true }, journal: { isPending: true } },
})
export const ErreurRequete = meta.story({
  args: { liste: { isError: true, error: { message: 'Impossible de charger les sauvegardes.' }, refetch: fn() } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.liste.refetch).toHaveBeenCalledTimes(1)
  },
})
export const CreationReussie = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Créer une sauvegarde' }))
    await expect(args.surCreer).toHaveBeenCalledTimes(1)
    await expect(await canvas.findByText(/Sauvegarde créée/)).toBeVisible()
  },
})
export const CreationRefusee = meta.story({
  args: { surCreer: fn(async () => { throw new Error('Création de la sauvegarde refusée.') }) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Créer une sauvegarde' }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Création de la sauvegarde refusée.')
  },
})
export const TelechargementEnCours = meta.story({
  args: { surTelecharger: fn(attend) },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: 'Télécharger', exact: true })[0])
    await expect(args.surTelecharger).toHaveBeenCalledWith(fiche)
    await expect(canvas.getByRole('button', { name: 'Téléchargement…' })).toBeDisabled()
  },
})
export const FichierIndisponible = meta.story({
  args: { surTelecharger: fn(async () => { throw new Error('Le fichier demandé est introuvable.') }) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: 'Télécharger', exact: true })[0])
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Le fichier demandé est introuvable.')
  },
})
export const ConfirmationRestauration = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: 'Restaurer', exact: true })[0])
    const dialogue = await canvas.findByRole('dialog', { name: 'Restaurer cette sauvegarde ?' })
    await expect(dialogue).toHaveTextContent(fiche.nom_fichier)
    await expect(dialogue).toHaveTextContent(/les données actuelles seront remplacées/i)
    await expect(args.surRestaurer).not.toHaveBeenCalled()
  },
})
export const RestaurationAnnulee = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    const declencheur = canvas.getAllByRole('button', { name: 'Restaurer', exact: true })[0]
    await userEvent.click(declencheur)
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler' }))
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()
    await expect(args.surRestaurer).not.toHaveBeenCalled()
    await expect(declencheur).toHaveFocus()
  },
})
export const RestaurationRefusee = meta.story({
  args: { surRestaurer: fn(async () => { throw new Error('Restauration impossible pour ce fichier.') }) },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: 'Restaurer', exact: true })[0])
    await userEvent.click(canvas.getByRole('button', { name: 'Confirmer la restauration' }))
    await expect(args.surRestaurer).toHaveBeenCalledWith(fiche.id)
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Restauration impossible pour ce fichier.')
    await expect(canvas.getByRole('dialog')).toBeVisible()
    await expect(canvas.queryByText(/restauration terminée/i)).not.toBeInTheDocument()
  },
})
export const RestaurationEnCours = meta.story({
  args: { surRestaurer: fn(attend) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getAllByRole('button', { name: 'Restaurer', exact: true })[0])
    await userEvent.click(canvas.getByRole('button', { name: 'Confirmer la restauration' }))
    await expect(canvas.getByText('Restauration en cours…')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Annuler' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Confirmer la restauration' })).toBeDisabled()
  },
})
export const ExportJournal = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter le journal (CSV)' }))
    await expect(args.surExporterJournal).toHaveBeenCalledTimes(1)
    await expect(await canvas.findByText('Journal CSV transmis au navigateur.')).toBeVisible()
  },
})
export const ExportTransactions = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Compte'), '1')
    await userEvent.selectOptions(canvas.getByLabelText('Catégorie'), '2')
    await userEvent.selectOptions(canvas.getByLabelText('Statut'), 'ACTIVE')
    await userEvent.click(canvas.getByRole('button', { name: 'Excel (XLSX)' }))
    await expect(args.surExporterTransactions).toHaveBeenCalledWith('XLSX', expect.objectContaining({
      compte_id: '1', categorie_id: '2', statut: 'ACTIVE',
    }))
    await expect(await canvas.findByText('Export XLSX transmis au navigateur.')).toBeVisible()
  },
})
export const PeriodeIncomplete = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Période', { exact: true }), 'PERSONNALISEE')
    await expect(canvas.getByText('Choisissez la date de début.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Télécharger le CSV' })).toBeDisabled()
    await expect(args.surExporterTransactions).not.toHaveBeenCalled()
  },
})
