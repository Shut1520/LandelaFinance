import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import ModifierPrevision from './ModifierPrevision.jsx'

const m = (montant, devise = 'USD') => ({ montant, devise })
const prevision = {
  id: 1, libelle: 'Loyer du logement', etat: 'PREVUE', estimation: true, devise: 'USD',
  montant: m('200.00'), montant_paye: m('70.00'), montant_restant: m('130.00'),
  categorie_id: 1, compte_suggere_id: 1, date_echeance: '2027-01-15', date_theorique: '2027-01-15',
  frais_prevus: [{ id: 9, libelle: 'Commission bancaire', montant_prevu: m('2.00'), montant_reel: m('1.50') }],
}
const recurrence = {
  id: 6, etat: 'ACTIVE', frequence: 'MENSUELLE', date_debut: '2026-12-15', jour_du_mois: 15,
  regle_jour_absent: 'DERNIER_JOUR', regle_jour_non_ouvre: 'APRES', date_fin: null,
}
const recurrente = {
  ...prevision, libelle: 'Entretien du logement et remplacement des équipements électroménagers',
  etat: 'REPORTEE', date_report: '2027-01-20', recurrence,
}
const categories = { data: [{ id: 1, nom: 'Logement' }, { id: 2, nom: 'Entretien' }] }
const comptes = { data: [{ id: 1, nom: 'Caisse principale' }] }
const refus = 'La prévision a changé. Réessayez après vérification.'

function Exemple({ requete, categories, comptes, envoyer, suite }) {
  const [etat, setEtat] = useState({})
  return <ModifierPrevision
    requete={requete} categories={categories} comptes={comptes}
    enregistrement={{ ...etat, reset: () => { if (etat.isError) setEtat({}) } }}
    surEnregistrer={corps => {
      envoyer(corps)
      if (suite === 'attente') setEtat({ isPending: true })
      if (suite === 'refus') setEtat({ isError: true, error: { message: refus } })
    }}
  />
}

const meta = preview.meta({
  component: ModifierPrevision,
  args: { requete: { data: prevision }, categories, comptes, envoyer: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/previsions/1/modifier']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/previsions/:id/modifier" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    const devise = canvas.getByLabelText('Devise')
    await expect(devise).toHaveValue('USD')
    await expect(devise).toHaveAttribute('readonly')
    await expect(canvas.getByRole('button', { name: 'Enregistrer les modifications' })).toBeDisabled()
    await expect(canvas.getByText('Commission bancaire')).toBeVisible()
  },
})

export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
  args: { requete: { data: recurrente } },
})

export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  args: { requete: { data: recurrente } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('20/01/2027')).toBeVisible()
    await expect(canvas.getByLabelText('Date d’échéance')).toHaveValue('2027-01-15')
    await expect(canvas.getByRole('link', { name: 'Retour aux prévisions' })).toHaveAttribute('href', '/previsions')
  },
})

export const OccurrenceSimple = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Compte suggéré'), '')
    await userEvent.clear(canvas.getByLabelText('Date d’échéance'))
    await userEvent.type(canvas.getByLabelText('Date d’échéance'), '2027-01-18')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer les modifications' }))
    await expect(args.envoyer).toHaveBeenCalledWith({
      portee: 'CETTE_OCCURRENCE', compte_suggere_id: null, date_echeance: '2027-01-18',
    })
  },
})

export const PorteeEtendue = meta.story({
  args: { requete: { data: recurrente } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Portée de la modification'), 'LES_SUIVANTES')
    await expect(canvas.queryByLabelText('Date d’échéance')).not.toBeInTheDocument()
    const montant = canvas.getByLabelText('Montant prévu')
    await userEvent.clear(montant)
    await userEvent.type(montant, '230,50')
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer les modifications' }))
    await expect(args.envoyer).toHaveBeenCalledWith({ portee: 'LES_SUIVANTES', montant: '230.50' })
  },
})

export const NouvelleRegle = meta.story({
  args: { requete: { data: recurrente } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByLabelText('Portée de la modification'), 'LES_SUIVANTES')
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Modifier la règle de récurrence' }))
    await expect(canvas.getByLabelText('Début de la récurrence')).toHaveValue('2027-01-15')
    await userEvent.selectOptions(canvas.getByLabelText('Fréquence'), 'HEBDOMADAIRE')
    await expect(canvas.queryByLabelText('Jour du mois')).not.toBeInTheDocument()
    const fin = canvas.getByLabelText('Fin de la récurrence')
    const bouton = canvas.getByRole('button', { name: 'Enregistrer les modifications' })
    await userEvent.type(fin, '2027-01-14')
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await expect(bouton).toBeDisabled()
    await userEvent.clear(fin)
    await userEvent.click(bouton)
    await expect(args.envoyer).toHaveBeenCalledWith({
      portee: 'LES_SUIVANTES', recurrence: { frequence: 'HEBDOMADAIRE', regle_jour_non_ouvre: 'APRES', date_debut: '2027-01-15' },
    })
  },
})

export const LectureSeule = meta.story({
  args: { requete: { data: { ...prevision, etat: 'REALISEE', montant_paye: m('200.00') } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Réalisée', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.getByText('Commission bancaire')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Enregistrer les modifications' })).not.toBeInTheDocument()
  },
})

export const Chargement = meta.story({ args: { requete: { isPending: true } } })

export const Introuvable = meta.story({
  args: { requete: { isError: true, error: { statut: 404 } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Prévision introuvable.')
    await expect(canvas.queryByLabelText('Libellé')).not.toBeInTheDocument()
  },
})

export const ErreurLecture = meta.story({
  args: { requete: { isError: true, error: { message: 'La lecture a échoué.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.requete.refetch).toHaveBeenCalled()
  },
})

export const EnregistrementEnCours = meta.story({
  args: { suite: 'attente' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByLabelText('Libellé'), ' révisé')
    const bouton = canvas.getByRole('button', { name: 'Enregistrer les modifications' })
    await userEvent.click(bouton)
    await expect(bouton).toHaveAttribute('aria-busy', 'true')
    await expect(bouton).toBeDisabled()
    await expect(args.envoyer).toHaveBeenCalledTimes(1)
  },
})

export const EnregistrementRefuse = meta.story({
  args: { suite: 'refus', requete: { data: recurrente } },
  play: async ({ canvas, userEvent }) => {
    const portee = canvas.getByLabelText('Portée de la modification')
    await userEvent.selectOptions(portee, 'LES_SUIVANTES')
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Modifier la règle de récurrence' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Enregistrer les modifications' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent(refus)
    await expect(portee).toHaveValue('LES_SUIVANTES')
    await expect(canvas.getByRole('checkbox', { name: 'Modifier la règle de récurrence' })).toBeChecked()
  },
})
