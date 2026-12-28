import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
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
    rendreAvecFournisseurs(
      <Routes>
        <Route path="/previsions/nouvelle" element={<PagePrevision />} />
        <Route path="/previsions" element={<h1>Registre des prévisions</h1>} />
      </Routes>,
      { route: '/previsions/nouvelle' },
    )
    await screen.findByRole('option', { name: 'Logement' })

    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Internet' } })
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '25.00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Date d’échéance'), { target: { value: '2026-12-20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Créer la prévision' }))

    expect(await screen.findByRole('heading', { name: 'Registre des prévisions' })).toBeVisible()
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

  it('envoie le début de la série comme date d’échéance exigée par l’API, sans compte suggéré', async () => {
    const creer = vi.fn(() => [201, PREVISION])
    simulerApi(apiDeBase({ 'POST /previsions': creer }))
    rendreAvecFournisseurs(<PagePrevision />, { route: '/previsions/nouvelle' })
    await screen.findByRole('option', { name: 'Logement' })

    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Abonnement' } })
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '25,50' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Répéter la prévision' }))
    expect(screen.queryByLabelText('Date d’échéance')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Début de la récurrence'), { target: { value: '2027-01-31' } })
    fireEvent.change(screen.getByLabelText('Jour du mois'), { target: { value: '31' } })
    fireEvent.change(screen.getByLabelText('Si le jour est non ouvré'), { target: { value: 'APRES' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Montant estimé' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un frais prévu' }))
    fireEvent.change(screen.getByLabelText('Libellé du frais 1'), { target: { value: ' Commission ' } })
    const bouton = screen.getByRole('button', { name: 'Créer la prévision' })
    expect(bouton).toBeDisabled()
    fireEvent.submit(bouton.closest('form'))
    expect(creer).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Montant du frais 1'), { target: { value: '1,25' } })
    fireEvent.click(bouton)
    await waitFor(() => expect(creer).toHaveBeenCalledExactlyOnceWith({
      libelle: 'Abonnement', montant: '25.50', estimation: true, devise: 'USD', categorie_id: 3,
      date_echeance: '2027-01-31',
      recurrence: {
        frequence: 'MENSUELLE', jour_du_mois: 31, date_debut: '2027-01-31',
        regle_jour_absent: 'DERNIER_JOUR', regle_jour_non_ouvre: 'APRES',
      },
      frais_prevus: [{ libelle: 'Commission', montant: '1.25' }],
    }))
  })

  it('conserve le brouillon et la clé de création quand une écriture identique est retentée', async () => {
    const requetes = simulerApi(apiDeBase({
      'POST /previsions': () => [409, { code: 'PREVISION_REFUSEE', message: 'Création refusée.' }],
    }))
    rendreAvecFournisseurs(<PagePrevision />, { route: '/previsions/nouvelle' })
    await screen.findByRole('option', { name: 'Logement' })

    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Internet' } })
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '25.00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Date d’échéance'), { target: { value: '2027-01-15' } })
    const bouton = screen.getByRole('button', { name: 'Créer la prévision' })
    fireEvent.click(bouton)
    expect(await screen.findByText('Création refusée.')).toBeVisible()
    expect(screen.getByLabelText('Libellé')).toHaveValue('Internet')
    expect(screen.getByLabelText('Montant prévu')).toHaveValue('25.00')

    fireEvent.click(bouton)
    const cles = () => requetes.mock.calls.filter(([, options]) => options.method === 'POST')
      .map(([, options]) => options.headers['Idempotency-Key'])
    await waitFor(() => expect(cles()).toHaveLength(2))
    expect(cles()[0]).toBeTruthy()
    expect(cles()[1]).toBe(cles()[0])
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '26.00' } })
    fireEvent.click(bouton)
    await waitFor(() => expect(cles()).toHaveLength(3))
    expect(cles()[2]).not.toBe(cles()[0])
  })

  it('conserve la route et la requête de modification avec les comptes partagés', async () => {
    const modifier = vi.fn(() => [200, PREVISION])
    simulerApi(apiDeBase({
      'GET /previsions/1': () => [200, PREVISION],
      'PATCH /previsions/1': modifier,
    }))
    rendreAvecFournisseurs(
      <Routes>
        <Route path="/previsions/:id/modifier" element={<PagePrevision />} />
        <Route path="/previsions" element={<h1>Registre des prévisions</h1>} />
      </Routes>,
      { route: '/previsions/1/modifier' },
    )
    const libelle = await screen.findByLabelText('Libellé')
    expect(libelle).toHaveValue('Loyer')
    expect(screen.getByLabelText('Compte suggéré')).toHaveValue('1')
    fireEvent.change(libelle, { target: { value: 'Loyer révisé' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))
    expect(await screen.findByRole('heading', { name: 'Registre des prévisions' })).toBeVisible()
    expect(modifier).toHaveBeenCalledExactlyOnceWith({
      libelle: 'Loyer révisé', portee: 'CETTE_OCCURRENCE',
    })
  })

  it('envoie uniquement les valeurs changées et la règle choisie pour les occurrences suivantes', async () => {
    const source = {
      ...PREVISION, etat: 'REPORTEE', date_report: '2026-12-19',
      recurrence: {
        id: 4, etat: 'ACTIVE', frequence: 'MENSUELLE', jour_du_mois: 15,
        date_debut: '2026-01-15', date_fin: null, regle_jour_absent: 'DERNIER_JOUR', regle_jour_non_ouvre: 'AUCUNE',
      },
    }
    const modifier = vi.fn(() => [409, { code: 'CONFLIT_TEST', message: 'La prévision a changé.' }])
    simulerApi(apiDeBase({
      'GET /previsions/1': () => [200, source],
      'PATCH /previsions/1': modifier,
    }))
    rendreAvecFournisseurs(
      <Routes><Route path="/previsions/:id/modifier" element={<PagePrevision />} /></Routes>,
      { route: '/previsions/1/modifier' },
    )
    const portee = await screen.findByLabelText('Portée de la modification')
    fireEvent.change(screen.getByLabelText('Date d’échéance'), { target: { value: '2026-12-16' } })
    fireEvent.change(portee, { target: { value: 'LES_SUIVANTES' } })
    expect(screen.queryByLabelText('Date d’échéance')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Montant prévu'), { target: { value: '75,00' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Modifier la règle de récurrence' }))
    expect(screen.getByLabelText('Début de la récurrence')).toHaveValue('2026-12-15')
    fireEvent.change(screen.getByLabelText('Fréquence'), { target: { value: 'HEBDOMADAIRE' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))

    expect(await screen.findByText('La prévision a changé.')).toBeVisible()
    expect(modifier).toHaveBeenCalledExactlyOnceWith({
      portee: 'LES_SUIVANTES', montant: '75.00',
      recurrence: { frequence: 'HEBDOMADAIRE', regle_jour_non_ouvre: 'AUCUNE', date_debut: '2026-12-15' },
    })
    expect(portee).toHaveValue('LES_SUIVANTES')
    expect(screen.getByLabelText('Montant prévu')).toHaveValue('75,00')
    expect(screen.getByLabelText('Fréquence')).toHaveValue('HEBDOMADAIRE')
  })

  it('affiche le retour au registre si la prévision est introuvable', async () => {
    simulerApi(apiDeBase({ 'GET /previsions/9': () => [404, { code: 'NON_TROUVE', message: 'Prévision absente.' }] }))
    rendreAvecFournisseurs(
      <Routes><Route path="/previsions/:id/modifier" element={<PagePrevision />} /></Routes>,
      { route: '/previsions/9/modifier' },
    )
    expect(await screen.findByText('Prévision introuvable.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Retour aux prévisions' })).toHaveAttribute('href', '/previsions')
    expect(screen.queryByRole('button', { name: 'Enregistrer les modifications' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Créer la prévision' })).not.toBeInTheDocument()
  })
})
