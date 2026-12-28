import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendreAvecFournisseurs, simulerApi } from '../../test/outils.jsx'
import PagePrevisions from './PagePrevisions.jsx'
import PagePrevision from './PagePrevision.jsx'

afterEach(() => vi.unstubAllGlobals())

const PREVISION = {
  id: 1,
  libelle: 'Loyer',
  montant: { montant: '50.00', devise: 'USD' },
  estimation: true,
  devise: 'USD',
  categorie_id: 3,
  compte_suggere_id: 1,
  date_echeance: '2026-12-15',
  date_theorique: '2026-12-15',
  date_ajustee: '2026-12-15',
  etat: 'PREVUE',
  date_report: null,
  montant_paye: { montant: '20.00', devise: 'USD' },
  montant_restant: { montant: '30.00', devise: 'USD' },
  depassement: { montant: '0.00', devise: 'USD' },
  recurrence: null,
  frais_prevus: [],
}

function apiDeBase(extra = {}) {
  return {
    'GET /comptes': () => [200, { elements: [{ id: 1, nom: 'Caisse' }] }],
    'GET /categories': () => [200, [{ id: 3, nom: 'Logement', sens: 'DEPENSE', personnalisee: false, active: true }]],
    'GET /previsions': () => [200, { elements: [PREVISION], curseur_suivant: null }],
    ...extra,
  }
}

describe('Prévisions (PRV-01 à PRV-11)', () => {
  it('affiche la liste, l’état, le reste à régler et le montant estimé', async () => {
    simulerApi(apiDeBase())
    rendreAvecFournisseurs(<PagePrevisions />)

    expect(await screen.findByRole('heading', { name: 'Prévisions' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Loyer' })).toBeInTheDocument()
    expect(screen.getAllByText('Prévue').length).toBeGreaterThan(0)
    expect(screen.getByText('Montant estimé')).toBeInTheDocument()
    expect(screen.getAllByText(/Reste à régler/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Caisse').length).toBeGreaterThan(0)
  })

  it('affiche les occurrences calculées pour une fenêtre', async () => {
    simulerApi(apiDeBase({
      'GET /previsions/occurrences': () => [200, [{
        ...PREVISION, id: 7, date_theorique: '2026-01-31', date_echeance: '2026-01-31',
      }]],
    }))
    rendreAvecFournisseurs(<PagePrevisions />)
    await screen.findByRole('heading', { name: 'Loyer' })

    fireEvent.change(screen.getByLabelText('Début des occurrences'), { target: { value: '2026-01-01' } })
    fireEvent.change(screen.getByLabelText('Fin des occurrences'), { target: { value: '2026-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Afficher les occurrences' }))

    expect(await screen.findByText(/31\/01\/2026/)).toBeInTheDocument()
  })

  it('crée une prévision depuis le formulaire', async () => {
    let corpsRecu
    simulerApi(apiDeBase({
      'POST /previsions': (corps) => {
        corpsRecu = corps
        return [201, { ...PREVISION, libelle: corps.libelle, montant: { montant: corps.montant, devise: corps.devise } }]
      },
    }))
    rendreAvecFournisseurs(<PagePrevision />, { route: '/previsions/nouvelle' })
    await screen.findByLabelText('Libellé')

    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Internet' } })
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '25.00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Date d’échéance'), { target: { value: '2026-12-20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Créer la prévision' }))

    expect(await screen.findByLabelText('Libellé')).toBeInTheDocument()
    expect(corpsRecu).toMatchObject({
      libelle: 'Internet', montant: '25.00', devise: 'USD', categorie_id: 3, date_echeance: '2026-12-20',
    })
    expect(corpsRecu.recurrence).toBeUndefined()
  })

  it('envoie le paiement en CDF avec taux et frais, puis conserve les valeurs si le service refuse', async () => {
    const payer = vi.fn(() => [409, { code: 'PAIEMENT_REFUSE', message: 'Paiement refusé.' }])
    simulerApi(apiDeBase({ 'POST /previsions/1/realisation': payer }))
    rendreAvecFournisseurs(<PagePrevisions />)

    await screen.findByRole('heading', { name: 'Loyer' })
    fireEvent.click(screen.getByText('Actions de la prévision', { selector: 'summary' }))
    fireEvent.click(screen.getByText('Réaliser (payer)', { selector: 'summary' }))
    expect(payer).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Compte'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Devise du paiement'), { target: { value: 'CDF' } })
    expect(screen.getByLabelText('Montant réellement payé')).toHaveValue('')
    fireEvent.change(screen.getByLabelText('Montant réellement payé'), { target: { value: '75000' } })
    fireEvent.change(screen.getByLabelText('Taux ponctuel'), { target: { value: '2500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un frais réel' }))
    fireEvent.change(screen.getByLabelText('Libellé du frais 1'), { target: { value: 'Commission' } })
    expect(screen.getByRole('button', { name: 'Confirmer le paiement' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Montant du frais 1'), { target: { value: '250' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer le paiement' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Paiement refusé.')
    expect(payer).toHaveBeenCalledExactlyOnceWith({
      compte_id: 1, devise: 'CDF', montant_reel: '75000', taux: '2500', nature: 'NECESSAIRE',
      frais: [{ libelle: 'Commission', montant_reel: '250' }],
    })
    expect(screen.getByLabelText('Montant réellement payé')).toHaveValue('75000')
    expect(screen.getByLabelText('Montant du frais 1')).toHaveValue('250')
    expect(screen.queryByText(/Paiement enregistré/)).not.toBeInTheDocument()
  })

  it('exige une date postérieure au report en vigueur et actualise l’échéance enregistrée', async () => {
    let ligne = { ...PREVISION, etat: 'REPORTEE', date_report: '2026-12-20' }
    const reporter = vi.fn(corps => {
      ligne = { ...ligne, date_report: corps.date_report }
      return [200, ligne]
    })
    simulerApi(apiDeBase({
      'GET /previsions': () => [200, { elements: [ligne] }],
      'POST /previsions/1/report': reporter,
    }))
    rendreAvecFournisseurs(<PagePrevisions />)

    await screen.findByRole('heading', { name: 'Loyer' })
    fireEvent.click(screen.getByText('Actions de la prévision', { selector: 'summary' }))
    fireEvent.click(screen.getByText('Reporter', { selector: 'summary' }))
    const date = screen.getByLabelText('Nouvelle échéance')
    const bouton = screen.getByRole('button', { name: 'Confirmer le report' })
    fireEvent.change(date, { target: { value: '2026-12-20' } })
    expect(date).toHaveAttribute('aria-invalid', 'true')
    fireEvent.submit(bouton.closest('form'))
    expect(reporter).not.toHaveBeenCalled()

    fireEvent.change(date, { target: { value: '2026-12-21' } })
    fireEvent.click(bouton)
    expect(await screen.findByText(/Échéance reportée/)).toBeInTheDocument()
    expect(reporter).toHaveBeenCalledExactlyOnceWith({ date_report: '2026-12-21' })
    expect(screen.getByText('21/12/2026')).toBeVisible()
  })
})
