import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import Previsions from './Previsions.jsx'

const m = (montant, devise = 'USD') => ({ montant, devise })
const mensuelle = {
  id: 1, frequence: 'MENSUELLE', jour_du_mois: 15, etat: 'ACTIVE', date_debut: '2026-12-15',
}
const loyer = {
  id: 1, libelle: 'Loyer du logement', etat: 'PREVUE', estimation: true, devise: 'USD',
  montant: m('200.00'), montant_paye: m('70.00'), montant_restant: m('130.00'), depassement: m('0.00'),
  date_echeance: '2026-12-15', date_theorique: '2026-12-15', date_ajustee: '2026-12-15',
  categorie_id: 1, compte_suggere_id: 1, recurrence: mensuelle,
  frais_prevus: [{ id: 9, libelle: 'Commission de paiement', montant_prevu: m('2.00') }],
}
const retard = {
  ...loyer, id: 2, libelle: 'Entretien du logement et remplacement des équipements électroménagers',
  etat: 'EN_RETARD', recurrence: null, estimation: false,
  date_echeance: '2026-12-06', date_theorique: '2026-12-06', date_ajustee: '2026-12-06',
  devise: 'CDF', montant: m('87000', 'CDF'), montant_paye: m('0', 'CDF'),
  montant_restant: m('87000', 'CDF'), depassement: m('0', 'CDF'), frais_prevus: [],
}
const reportee = {
  ...loyer, id: 3, libelle: 'Abonnement à Internet', etat: 'REPORTEE',
  date_report: '2026-12-23', recurrence: { ...mensuelle, id: 2, etat: 'SUSPENDUE' }, frais_prevus: [],
}
const realisee = {
  ...retard, id: 4, libelle: 'Fournitures scolaires', etat: 'REALISEE',
  montant_paye: m('90000', 'CDF'), montant_restant: m('0', 'CDF'), depassement: m('3000', 'CDF'),
  frais_prevus: [{ id: 10, libelle: 'Commission', montant_prevu: m('200', 'CDF'), montant_reel: m('250', 'CDF') }],
}
const annulee = { ...retard, id: 5, libelle: 'Entretien supplémentaire', etat: 'ANNULEE' }
const comptes = { data: [{ id: 1, nom: 'Caisse principale' }, { id: 2, nom: 'Portefeuille mobile' }] }
const categories = [{ id: 1, nom: 'Logement' }]
const messageRefus = 'Paiement refusé. Le compte ne dispose pas de la devise choisie.'

function Exemple({ donnees, retourOccurrences, retourRegistre, refus, demanderOccurrences, envoyer }) {
  const [filtres, setFiltres] = useState({ etat: '', du: '', au: '' })
  const [fenetre, setFenetre] = useState(null)
  const [liste, setListe] = useState(donnees)
  const [retour, setRetour] = useState({})
  const { etat, du, au } = filtres
  const registre = retourRegistre ?? { data: {
    pages: [{ elements: liste.filter(item => {
      const echeance = item.date_report ?? item.date_ajustee ?? item.date_echeance
      return (!etat || item.etat === etat) && (!du || echeance >= du) && (!au || echeance <= au)
    }) }],
  } }
  const action = {
    ...retour,
    reset: () => setRetour({}),
    mutate: (variables, options) => {
      envoyer(variables)
      if (refus) {
        setRetour({ isError: true, variables, error: { message: refus } })
        return
      }
      const { id, type, corps } = variables
      setListe(actuelle => actuelle.map(item => {
        if (item.id !== id) return item
        if (type === 'report') return { ...item, etat: 'REPORTEE', date_report: corps.date_report }
        if (type === 'annulation') return { ...item, etat: 'ANNULEE' }
        if (type === 'suspension' || type === 'reprise') {
          return { ...item, recurrence: { ...item.recurrence, etat: type === 'suspension' ? 'SUSPENDUE' : 'ACTIVE' } }
        }
        return item
      }))
      setRetour({ isSuccess: true, variables })
      options?.onSuccess?.()
    },
  }
  return (
    <Previsions
      registre={registre} filtres={filtres} surFiltres={setFiltres}
      plageInvalide={Boolean(du && au && au < du)}
      comptes={comptes} categories={categories} fenetre={fenetre}
      occurrences={fenetre ? retourOccurrences : {}}
      surFenetre={valeur => { demanderOccurrences(valeur); setFenetre(valeur) }}
      action={action}
    />
  )
}

const meta = preview.meta({
  component: Previsions,
  args: {
    donnees: [retard, loyer, reportee, realisee, annulee],
    retourOccurrences: { data: [reportee] }, demanderOccurrences: fn(), envoyer: fn(),
  },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/previsions']}>
      <style>{base}</style>
      <Routes><Route element={<MiseEnPage deconnexion={null} />}>
        <Route path="/previsions" element={<Exemple {...args} />} />
      </Route></Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
})

export const Tablette = meta.story({
  globals: { viewport: { value: 'tablette' }, apparence: 'dark' },
})

export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('En retard', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.getByText('Réalisée', { selector: '.lf-badge' })).toBeVisible()
    await expect(canvas.getByText('Dépassement', { selector: 'dt' })).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Nouvelle prévision' })).toHaveAttribute('href', '/previsions/nouvelle')
  },
})

export const FiltreSansResultat = meta.story({
  args: { donnees: [loyer] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'État' }), 'ANNULEE')
    await expect(canvas.getByText('Aucune prévision pour ces filtres.')).toBeVisible()
  },
})

export const Chargement = meta.story({
  args: { retourRegistre: { isPending: true } },
})

export const ErreurRegistre = meta.story({
  args: { retourRegistre: { isError: true, error: { message: 'Le registre est temporairement indisponible.' }, refetch: fn() } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.retourRegistre.refetch).toHaveBeenCalled()
  },
})

export const Occurrences = meta.story({
  args: { donnees: [] },
  play: async ({ canvas, userEvent, args }) => {
    const debut = canvas.getByLabelText('Début des occurrences')
    const fin = canvas.getByLabelText('Fin des occurrences')
    const bouton = canvas.getByRole('button', { name: 'Afficher les occurrences' })
    await userEvent.type(debut, '2026-12-01')
    await userEvent.type(fin, '2028-01-01')
    await expect(fin).toHaveAttribute('aria-invalid', 'true')
    await expect(bouton).toBeDisabled()
    await userEvent.clear(fin)
    await userEvent.type(fin, '2026-12-20')
    await userEvent.click(bouton)
    await expect(args.demanderOccurrences).toHaveBeenCalledWith({ du: '2026-12-01', au: '2026-12-20' })
    await expect(canvas.getByText('23/12/2026')).toBeVisible()
    await expect(canvas.getByText(reportee.libelle)).toBeVisible()
  },
})

export const PaiementRefuse = meta.story({
  args: { donnees: [loyer], refus: messageRefus },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Actions de la prévision', { selector: 'summary' }))
    await userEvent.click(canvas.getByText('Réaliser (payer)', { selector: 'summary' }))
    await expect(args.envoyer).not.toHaveBeenCalled()
    await userEvent.selectOptions(canvas.getByLabelText('Compte'), '2')
    await userEvent.selectOptions(canvas.getByLabelText('Devise du paiement'), 'CDF')
    await userEvent.type(canvas.getByLabelText('Montant réellement payé'), '325000')
    await userEvent.type(canvas.getByLabelText('Taux ponctuel'), '2500')
    await userEvent.click(canvas.getByRole('button', { name: 'Ajouter un frais réel' }))
    await userEvent.type(canvas.getByLabelText('Libellé du frais 1'), 'Commission')
    await userEvent.type(canvas.getByLabelText('Montant du frais 1'), '250')
    await userEvent.click(canvas.getByRole('button', { name: 'Confirmer le paiement' }))
    await expect(args.envoyer).toHaveBeenCalledWith(expect.objectContaining({
      type: 'paiement', id: 1, corps: {
        compte_id: 2, devise: 'CDF', montant_reel: '325000', nature: 'NECESSAIRE', taux: '2500',
        frais: [{ libelle: 'Commission', montant_reel: '250' }],
      },
    }))
    await expect(canvas.getByRole('alert')).toHaveTextContent(messageRefus)
    await expect(canvas.getByLabelText('Montant réellement payé')).toHaveValue('325000')
  },
})

export const Report = meta.story({
  args: { donnees: [reportee] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Actions de la prévision', { selector: 'summary' }))
    await userEvent.click(canvas.getByText('Reporter', { selector: 'summary' }))
    const champ = canvas.getByLabelText('Nouvelle échéance')
    const valider = canvas.getByRole('button', { name: 'Confirmer le report' })
    await userEvent.type(champ, '2026-12-23')
    await expect(valider).toBeDisabled()
    await userEvent.clear(champ)
    await userEvent.type(champ, '2026-12-28')
    await userEvent.click(valider)
    await expect(args.envoyer).toHaveBeenCalledWith(expect.objectContaining({
      type: 'report', id: reportee.id, corps: { date_report: '2026-12-28' },
    }))
    await expect(canvas.getByText('28/12/2026')).toBeVisible()
  },
})

export const Annulation = meta.story({
  args: { donnees: [loyer] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Actions de la prévision', { selector: 'summary' }))
    const bouton = canvas.getByRole('button', { name: 'Annuler la prévision', exact: true })
    await userEvent.click(bouton)
    await expect(canvas.getByRole('dialog')).toHaveAccessibleName(`Annuler « ${loyer.libelle} » ?`)
    await expect(args.envoyer).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Garder la prévision' }))
    await expect(bouton).toHaveFocus()
    await userEvent.click(bouton)
    await userEvent.selectOptions(canvas.getByLabelText('Portée'), 'LES_SUIVANTES')
    await userEvent.type(canvas.getByLabelText('Motif'), 'Fin du bail')
    await userEvent.click(canvas.getByRole('button', { name: 'Annuler et arrêter la récurrence' }))
    await expect(args.envoyer).toHaveBeenCalledWith(expect.objectContaining({
      id: 1, type: 'annulation', corps: { portee: 'LES_SUIVANTES', motif: 'Fin du bail' },
    }))
    await expect(canvas.getByText('Annulée', { selector: '.lf-badge' })).toBeVisible()
  },
})

export const Recurrence = meta.story({
  args: { donnees: [loyer] },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText('Actions de la prévision', { selector: 'summary' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Suspendre la récurrence' }))
    await expect(args.envoyer).toHaveBeenCalledWith(expect.objectContaining({ id: loyer.id, type: 'suspension' }))
    const reprendre = canvas.getByRole('button', { name: 'Reprendre la récurrence' })
    await userEvent.click(reprendre)
    await expect(args.envoyer).toHaveBeenCalledWith(expect.objectContaining({ id: loyer.id, type: 'reprise' }))
  },
})
