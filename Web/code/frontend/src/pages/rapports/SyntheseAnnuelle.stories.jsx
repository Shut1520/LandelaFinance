import { useState } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage'
import base from '../../styles/base.css?inline'
import SyntheseAnnuelle from './SyntheseAnnuelle.jsx'

const usd = montant => ({ montant, devise: 'USD' })
const zero = usd('0.00')
const moisSansMontant = { revenus: zero, depenses: zero, epargne: zero, solde: zero, taux_epargne: null }
const periode = annee => ({ periode: 'ANNEE', debut: annee + '-01-01', fin: annee + '-12-31' })
const lignesMensuelles = annee => Array.from({ length: 12 }, (_, i) => ({
  ...moisSansMontant,
  mois: String(annee).padStart(4, '0') + '-' + String(i + 1).padStart(2, '0'),
}))

const SYNTHESE = {
  annee: 2026,
  periode: periode('2026'),
  mois: lignesMensuelles(2026).map((mois, i) => {
    if (i === 0) return { ...mois, revenus: usd('1400.00'), depenses: usd('260.00'), epargne: usd('120.00'), solde: usd('1140.00'), taux_epargne: '8.57' }
    if (i === 11) return { ...mois, depenses: usd('80.00'), solde: usd('-80.00') }
    return mois
  }),
  totaux: { revenus: usd('1400.00'), depenses: usd('340.00'), epargne: usd('120.00'), solde: usd('1060.00'), taux_epargne: '8.57' },
  depenses_par_categorie: [
    { libelle: 'Entretien du logement et remplacement des équipements ménagers', montant: usd('260.00'), pourcentage: '76.47' },
    { libelle: 'Transport', montant: usd('80.00'), pourcentage: '23.53' },
  ],
  depenses_par_nature: [{ libelle: 'NECESSAIRE', montant: usd('340.00'), pourcentage: '100.00' }],
  comparaison: {
    periode_a: periode('2025'), periode_b: periode('2026'),
    revenus_a: usd('1000.00'), revenus_b: usd('1400.00'), variation_revenus: usd('400.00'), variation_revenus_pct: '40.00',
    depenses_a: usd('400.00'), depenses_b: usd('340.00'), variation_depenses: usd('-60.00'), variation_depenses_pct: '-15.00',
    epargne_a: zero, epargne_b: usd('120.00'), variation_epargne: usd('120.00'), variation_epargne_pct: null,
    lignes: [{
      categorie_id: 1, libelle: 'Entretien du logement et remplacement des équipements ménagers',
      montant_a: usd('400.00'), montant_b: usd('260.00'), variation: usd('-140.00'), variation_pct: '-35.00',
      classe: 'BAISSE', classement: 1, plus_forte_hausse: false, depassement: null,
    }],
  },
  constats: [{ code: 'TAUX_EPARGNE', libelle: 'Taux d’épargne', justification: 'L’épargne nette représente 8,57 % des revenus annuels.' }],
}

const ANNEE_VIDE = {
  ...SYNTHESE,
  annee: 2027,
  periode: periode('2027'),
  mois: lignesMensuelles(2027),
  totaux: moisSansMontant,
  depenses_par_categorie: [], depenses_par_nature: [], constats: [],
  comparaison: {
    periode_a: periode('2026'), periode_b: periode('2027'),
    revenus_a: usd('1400.00'), revenus_b: zero, variation_revenus: usd('-1400.00'), variation_revenus_pct: '-100.00',
    depenses_a: usd('340.00'), depenses_b: zero, variation_depenses: usd('-340.00'), variation_depenses_pct: '-100.00',
    epargne_a: usd('120.00'), epargne_b: zero, variation_epargne: usd('-120.00'), variation_epargne_pct: '-100.00',
    lignes: [],
  },
}

function Exemple({ donnees, anneeInitiale, etat, mode, exporter }) {
  const [anneeTexte, setAnneeTexte] = useState(anneeInitiale ?? String(donnees.annee))
  const [exportation, setExportation] = useState({})
  const annee = Number(anneeTexte)
  const valide = Number.isInteger(annee) && annee >= 1 && annee <= 9999
  const resultat = [donnees, ANNEE_VIDE].find(rapport => rapport.annee === annee)
  return (
    <SyntheseAnnuelle anneeTexte={anneeTexte} valide={valide} requete={etat ?? { data: resultat, isPending: !resultat }}
      exportation={exportation}
      surAnnee={valeur => { setAnneeTexte(valeur); setExportation({}) }}
      surExporter={format => {
        exporter(annee, format)
        setExportation(mode === 'attente' ? { format } : mode === 'refus'
          ? { erreur: 'Le serveur a refusé cet export.' } : { succes: format })
      }}
    />
  )
}

const meta = preview.meta({
  component: SyntheseAnnuelle,
  args: { donnees: SYNTHESE, exporter: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: args => (
    <MemoryRouter initialEntries={['/rapports/annuel']}>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={null} />}>
          <Route path="/rapports/annuel" element={<Exemple {...args} />} />
          <Route path="/rapports/mensuel" element={<><h1>Bilan mensuel</h1><Link to="/rapports/annuel">Revenir à la synthèse</Link></>} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: /revenus, dépenses, épargne/i })).toHaveAttribute('tabindex', '0')
    await expect(canvas.getByRole('rowheader', { name: 'Janvier 2026' })).toBeVisible()
    await expect(canvas.getByRole('row', { name: /Décembre 2026.*[-−]80,00/ })).toBeVisible()
    await expect(canvas.getByText('Base nulle')).toBeVisible()
  },
})
export const AnneeSansDepense = meta.story({
  args: { donnees: ANNEE_VIDE },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Aucune dépense à répartir sur cette année.')).toBeVisible()
    await expect(canvas.getByRole('row', { name: /Janvier 2027.*0,00.*Indisponible/ })).toBeVisible()
  },
})
export const PremiereAnnee = meta.story({
  args: { donnees: { ...ANNEE_VIDE, annee: 1, periode: periode('0001'), mois: lignesMensuelles(1) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Aucune année précédente à comparer.')).toBeVisible()
    await expect(canvas.queryByRole('table', { name: 'Variation des totaux annuels' })).not.toBeInTheDocument()
  },
})
export const ConversionIndisponible = meta.story({
  args: { donnees: { ...SYNTHESE, totaux: { ...SYNTHESE.totaux, depenses: null, solde: null } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('Taux manquant')).toHaveLength(2)
  },
})
export const ChangementAnnee = meta.story({
  play: async ({ canvas, userEvent }) => {
    const annee = canvas.getByRole('spinbutton', { name: 'Année' })
    await userEvent.clear(annee)
    await expect(annee).toHaveAttribute('aria-invalid', 'true')
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeDisabled()
    await userEvent.type(annee, '2027')
    await expect(canvas.getByRole('heading', { name: 'Résumé de l’année 2027' })).toBeVisible()
    await expect(canvas.queryByRole('rowheader', { name: 'Janvier 2026' })).not.toBeInTheDocument()
  },
})
export const NavigationMensuelle = meta.story({
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole('navigation', { name: 'Périodicité du rapport' })
    await expect(navigation.querySelector('[aria-current="page"]')).toHaveTextContent('Synthèse annuelle')
    await userEvent.click(canvas.getByRole('link', { name: 'Mensuel', exact: true }))
    await expect(canvas.getByRole('heading', { name: 'Bilan mensuel' })).toBeVisible()
    await userEvent.click(canvas.getByRole('link', { name: 'Revenir à la synthèse' }))
    await expect(canvas.getByRole('heading', { name: 'Synthèse annuelle' })).toBeVisible()
  },
})
export const AnneeInvalide = meta.story({ args: { anneeInitiale: '10000' } })
export const Chargement = meta.story({ args: { etat: { isPending: true } } })
export const ErreurRequete = meta.story({
  args: { etat: { isError: true, refetch: fn(), error: { message: 'La synthèse ne répond pas.' } } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Réessayer' }))
    await expect(args.etat.refetch).toHaveBeenCalledTimes(1)
  },
})
export const ActualisationRefusee = meta.story({
  args: { etat: { data: SYNTHESE, isError: true, isRefetchError: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/l’actualisation a échoué/i)).toBeVisible()
    await expect(canvas.getByRole('heading', { name: 'Résumé de l’année 2026' })).toBeVisible()
  },
})
export const ExportEnCours = meta.story({
  args: { mode: 'attente' },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en Excel (XLSX)' }))
    await expect(canvas.getByRole('button', { name: 'Export XLSX en cours…' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeDisabled()
    await expect(canvas.getByRole('spinbutton', { name: 'Année' })).toBeDisabled()
    await expect(args.exporter).toHaveBeenCalledExactlyOnceWith(2026, 'XLSX')
  },
})
export const ExportReussi = meta.story({
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en PDF' }))
    await expect(canvas.getByText('Export PDF transmis au navigateur.')).toBeVisible()
    await expect(args.exporter).toHaveBeenCalledExactlyOnceWith(2026, 'PDF')
  },
})
export const ExportRefuse = meta.story({
  args: { mode: 'refus' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Exporter en PDF' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('Le serveur a refusé cet export.')
    await expect(canvas.getByRole('button', { name: 'Exporter en PDF' })).toBeEnabled()
  },
})
