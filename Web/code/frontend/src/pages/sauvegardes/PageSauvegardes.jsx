import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import {
  CLES_SAUVEGARDES, creerSauvegarde, listerRestaurations, listerSauvegardes, restaurerSauvegarde,
  telechargerExportCsv, telechargerRapport, telechargerSauvegarde, telechargerTexte,
} from '../../services/sauvegardes.js'
import Sauvegardes from './Sauvegardes.jsx'

async function exporterJournal() {
  const [sauvegardes, restaurations] = await Promise.all([
    listerSauvegardes({ limite: 200 }),
    listerRestaurations({ limite: 200 }),
  ])
  const lignes = [
    ['type', 'id', 'date', 'reference', 'detail'],
    ...sauvegardes.elements.map(fiche => [
      'SAUVEGARDE', fiche.id, fiche.cree_le, fiche.nom_fichier,
      `${fiche.type_sauvegarde} ; version ${fiche.version_schema} ; ${fiche.taille_octets} octets`,
    ]),
    ...restaurations.elements.map(entree => [
      'RESTAURATION', entree.id, entree.date_heure, `sauvegarde ${entree.sauvegarde_id}`,
      `${entree.resultat} ; sécurité ${entree.sauvegarde_securite_id}`,
    ]),
  ]
  const csv = lignes.map(ligne => ligne.map(cellule => {
    const texte = String(cellule)
    return /[;"\r\n]/.test(texte) ? '"' + texte.replaceAll('"', '""') + '"' : texte
  }).join(';')).join('\r\n')
  telechargerTexte('\uFEFF' + csv + '\r\n', 'journal-sauvegardes.csv')
}

function exporterTransactions(format, filtres) {
  if (format === 'CSV') return telechargerExportCsv(filtres)
  return telechargerRapport(
    { rapport: 'TRANSACTIONS', format, ...filtres },
    `transactions.${format.toLowerCase()}`,
  )
}

export default function PageSauvegardes() {
  useTitrePage('Sauvegardes')
  const client = useQueryClient()
  const liste = useQuery({ queryKey: CLES_SAUVEGARDES.liste, queryFn: () => listerSauvegardes() })
  const journal = useQuery({ queryKey: CLES_SAUVEGARDES.restaurations, queryFn: () => listerRestaurations() })
  const comptes = useQuery({ queryKey: CLES_COMPTES.liste('tous'), queryFn: () => listerComptes({ etat: 'tous' }) })
  const categories = useQuery({ queryKey: CLES_CATEGORIES, queryFn: () => listerCategories({}) })

  async function creer() {
    const fiche = await creerSauvegarde()
    void client.invalidateQueries({ queryKey: CLES_SAUVEGARDES.liste })
    return fiche
  }

  async function restaurer(id) {
    const resultat = await restaurerSauvegarde(id)
    if (resultat.resultat !== 'REUSSIE') throw new Error('La restauration a échoué.')
    // La restauration remplace les données utilisées par les autres écrans également.
    void client.invalidateQueries()
    return resultat
  }

  return (
    <Sauvegardes
      liste={liste} journal={journal} comptes={comptes} categories={categories}
      surCreer={creer} surRestaurer={restaurer} surTelecharger={telechargerSauvegarde}
      surExporterJournal={exporterJournal} surExporterTransactions={exporterTransactions}
    />
  )
}
