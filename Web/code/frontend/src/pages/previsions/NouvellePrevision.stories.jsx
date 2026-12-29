import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import NouvellePrevision from './NouvellePrevision.jsx'

const categories = { data: [{ id: 7, nom: 'Logement' }, { id: 8, nom: 'Services et abonnements' }] }
const comptes = { data: [{ id: 4, nom: 'Caisse principale' }, { id: 5, nom: 'Portefeuille mobile' }] }
const refus = 'La prévision n’a pas pu être enregistrée.'

function Exemple({ categories, comptes, envoyer, reponse }) {
  const [enregistrement, setEnregistrement] = useState({})
  return (
    <NouvellePrevision
      categories={categories}
      comptes={comptes}
      enregistrement={{
        ...enregistrement,
        reset: () => { if (enregistrement.isError) setEnregistrement({}) },
      }}
      surEnregistrer={corps => {
        envoyer(corps)
        if (reponse === 'attente') setEnregistrement({ isPending: true })
        if (reponse === 'refus') setEnregistrement({ isError: true, error: { message: refus } })
      }}
    />
  )
}

const meta = preview.meta({
  component: NouvellePrevision,
  args: { categories, comptes, envoyer: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/previsions/nouvelle']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}><Route path="/previsions/nouvelle" element={<Exemple {...args} />} /></Route></Routes>
    </MemoryRouter>
  ),
})

async function remplirDepense(canvas, userEvent, libelle = 'Abonnement internet') {
  await userEvent.type(canvas.getByLabelText('Libellé'), libelle)
  await userEvent.type(canvas.getByLabelText('Montant prévu'), '25,50')
  await userEvent.selectOptions(canvas.getByLabelText('Catégorie'), '8')
}

async function remplirDateSimple(canvas, userEvent) {
  await userEvent.type(canvas.getByLabelText('Date d’échéance'), '2027-01-15')
}

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Créer la prévision' })).toBeDisabled()
    await expect(canvas.getByRole('link', { name: 'Retour aux prévisions' })).toHaveAttribute('href', '/previsions')
    await expect(canvas.queryByLabelText('Fréquence')).not.toBeInTheDocument()
  },
})

export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
})

export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Répéter la prévision' }))
    await userEvent.selectOptions(canvas.getByLabelText('Fréquence'), 'HEBDOMADAIRE')
    await expect(canvas.queryByLabelText('Jour du mois')).not.toBeInTheDocument()
    await expect(canvas.queryByLabelText('Si le jour n’existe pas')).not.toBeInTheDocument()
    await expect(canvas.getByLabelText('Si le jour est non ouvré')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter un frais prévu' }))
    await expect(canvas.getByLabelText('Libellé du frais 1')).toBeVisible()
  },
})

export const DepenseSimple = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await remplirDepense(canvas, userEvent)
    await remplirDateSimple(canvas, userEvent)
    await expect(canvas.getByLabelText('Compte suggéré')).toHaveValue('')
    await userEvent.click(canvas.getByRole('button', { name: 'Créer la prévision' }))
    await expect(args.envoyer).toHaveBeenCalledWith({
      libelle: 'Abonnement internet', montant: '25.50', devise: 'USD', estimation: false,
      categorie_id: 8, date_echeance: '2027-01-15', frais_prevus: [],
    })
  },
})

export const RecurrenceMensuelle = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await remplirDepense(canvas, userEvent, 'Loyer du logement')
    await userEvent.selectOptions(canvas.getByLabelText('Compte suggéré'), '5')
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Montant estimé' }))
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Répéter la prévision' }))
    await userEvent.type(canvas.getByLabelText('Jour du mois'), '31')
    await userEvent.type(canvas.getByLabelText('Début de la récurrence'), '2027-01-31')
    const fin = canvas.getByLabelText('Fin de la récurrence')
    const bouton = canvas.getByRole('button', { name: 'Créer la prévision' })
    await userEvent.type(fin, '2027-01-30')
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await expect(bouton).toBeDisabled()
    await userEvent.clear(fin)
    await userEvent.selectOptions(canvas.getByLabelText('Si le jour est non ouvré'), 'APRES')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter un frais prévu' }))
    await userEvent.type(canvas.getByLabelText('Libellé du frais 1'), 'Commission bancaire')
    await expect(bouton).toBeDisabled()
    await userEvent.type(canvas.getByLabelText('Montant du frais 1'), '0,50')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter un frais prévu' }))
    await expect(canvas.getByLabelText('Libellé du frais 2')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Retirer le frais 2' }))
    await expect(canvas.queryByLabelText('Libellé du frais 2')).not.toBeInTheDocument()
    await expect(canvas.getByText('Mensuelle · Sans date de fin')).toBeVisible()
    await userEvent.click(bouton)
    await expect(args.envoyer).toHaveBeenCalledWith({
      libelle: 'Loyer du logement', montant: '25.50', devise: 'USD', estimation: true,
      categorie_id: 8, compte_suggere_id: 5, date_echeance: '2027-01-31',
      recurrence: {
        frequence: 'MENSUELLE', jour_du_mois: 31, date_debut: '2027-01-31',
        regle_jour_absent: 'DERNIER_JOUR', regle_jour_non_ouvre: 'APRES',
      },
      frais_prevus: [{ libelle: 'Commission bancaire', montant: '0.50' }],
    })
  },
})

export const MontantInvalide = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await remplirDepense(canvas, userEvent)
    await remplirDateSimple(canvas, userEvent)
    await userEvent.selectOptions(canvas.getByLabelText('Devise'), 'CDF')
    await expect(canvas.getByLabelText('Montant prévu')).toHaveAccessibleDescription('Saisis un montant entier en CDF.')
    await expect(canvas.getByRole('button', { name: 'Créer la prévision' })).toBeDisabled()
    await expect(args.envoyer).not.toHaveBeenCalled()
  },
})

export const Chargement = meta.story({
  args: { categories: { isPending: true }, comptes: { isPending: true } },
})

export const SansCategorie = meta.story({
  args: { categories: { data: [] } },
})

export const CategoriesIndisponibles = meta.story({
  args: { categories: { isError: true, error: { message: 'Les catégories sont indisponibles.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByLabelText('Catégorie')).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.categories.refetch).toHaveBeenCalled()
  },
})

export const EcritureEnCours = meta.story({
  args: { reponse: 'attente' },
  play: async ({ canvas, userEvent, args }) => {
    await remplirDepense(canvas, userEvent)
    await remplirDateSimple(canvas, userEvent)
    const bouton = canvas.getByRole('button', { name: 'Créer la prévision' })
    await userEvent.click(bouton)
    await expect(bouton).toHaveAttribute('aria-busy', 'true')
    await expect(bouton).toBeDisabled()
    await expect(args.envoyer).toHaveBeenCalledTimes(1)
  },
})

export const EnregistrementRefuse = meta.story({
  args: { reponse: 'refus' },
  play: async ({ canvas, userEvent }) => {
    await remplirDepense(canvas, userEvent)
    await remplirDateSimple(canvas, userEvent)
    await userEvent.click(canvas.getByRole('button', { name: 'Créer la prévision' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent(refus)
    await expect(canvas.getByLabelText('Montant prévu')).toHaveValue('25,50')
  },
})
