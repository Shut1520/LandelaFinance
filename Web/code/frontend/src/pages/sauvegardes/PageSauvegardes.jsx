import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import { Badge } from '../../components/BlocsAnalyse.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import {
  CLES_SAUVEGARDES,
  creerSauvegarde,
  listerRestaurations,
  listerSauvegardes,
  restaurerSauvegarde,
  telechargerExportCsv,
  telechargerRapport,
  telechargerSauvegarde,
  telechargerTexte,
} from '../../services/sauvegardes.js'
import { formaterDate, libelle, messageErreur, TYPES_OPERATION } from '../../utils/libelles.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT } from '../../utils/periodes.js'
import '../analyses/Analyses.css'
import './Sauvegardes.css'

const TYPES_SAUVEGARDE = {
  MANUELLE: 'Manuelle',
  AUTOMATIQUE: 'Automatique',
  SECURITE: 'Sécurité',
}

const TYPES_EXPORT = {
  '': 'Tous',
  ...TYPES_OPERATION,
}

function formaterTaille(octets) {
  if (!Number.isFinite(octets)) return '—'
  if (octets < 1024) return `${octets} o`
  if (octets < 1024 * 1024) return `${(octets / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Ko`
  return `${(octets / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}

function formaterDateHeure(texte) {
  if (!texte) return '—'
  const heure = texte.slice(11, 16)
  return heure ? `${formaterDate(texte)} ${heure}` : formaterDate(texte)
}

function SectionSauvegardes() {
  const clientRequetes = useQueryClient()
  const [confirmationId, setConfirmationId] = useState(null)
  const [message, setMessage] = useState('')
  const [erreurAction, setErreurAction] = useState('')

  const liste = useQuery({
    queryKey: CLES_SAUVEGARDES.liste,
    queryFn: () => listerSauvegardes(),
  })
  const creation = useMutation({
    mutationFn: () => creerSauvegarde(),
    onSuccess: (fiche) => {
      setErreurAction('')
      setMessage(`Sauvegarde créée : ${fiche.nom_fichier}`)
      clientRequetes.invalidateQueries({ queryKey: CLES_SAUVEGARDES.liste })
    },
    onError: (erreur) => setErreurAction(messageErreur(erreur)),
  })
  const restauration = useMutation({
    mutationFn: (id) => restaurerSauvegarde(id),
    onSuccess: () => {
      setErreurAction('')
      setConfirmationId(null)
      setMessage('Restauration terminée : les données ont été remplacées par la sauvegarde choisie.')
      clientRequetes.invalidateQueries({ queryKey: CLES_SAUVEGARDES.liste })
      clientRequetes.invalidateQueries({ queryKey: CLES_SAUVEGARDES.restaurations })
    },
    onError: (erreur) => {
      setErreurAction(messageErreur(erreur))
      setConfirmationId(null)
    },
  })

  const telecharger = async (fiche) => {
    setErreurAction('')
    try {
      await telechargerSauvegarde(fiche)
    } catch (erreur) {
      setErreurAction(messageErreur(erreur))
    }
  }

  return (
    <section className="an-bloc" aria-labelledby="sauvegardes-titre">
      <h2 id="sauvegardes-titre">Liste des sauvegardes</h2>
      <p className="legende">
        Une sauvegarde copie l’ensemble des données financières dans un fichier distinct.
        Avant toute restauration, une sauvegarde de sécurité de l’état actuel est créée automatiquement.
      </p>
      <div className="an-actions">
        <Bouton onClick={() => creation.mutate()} disabled={creation.isPending}>
          {creation.isPending ? 'Sauvegarde en cours…' : 'Créer une sauvegarde'}
        </Bouton>
      </div>
      {message && <p role="status">{message}</p>}
      {erreurAction && (
        <p className="bandeau-erreur" role="alert">{erreurAction}</p>
      )}
      <EtatRequete requete={liste} chargement="Chargement des sauvegardes…" />
      {liste.data && liste.data.elements.length === 0 && (
        <p className="legende">Aucune sauvegarde pour le moment.</p>
      )}
      {liste.data && liste.data.elements.length > 0 && (
        <div className="an-table-wrap">
          <table className="an-table">
            <caption>Sauvegardes créées</caption>
            <thead>
              <tr>
                <th scope="col">Fichier</th>
                <th scope="col">Créée le</th>
                <th scope="col">Type</th>
                <th scope="col">Version</th>
                <th scope="col">Taille</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {liste.data.elements.map((fiche) => (
                <tr key={fiche.id}>
                  <th scope="row" title={`Empreinte SHA-256 : ${fiche.empreinte}`}>
                    {fiche.nom_fichier}
                  </th>
                  <td>{formaterDateHeure(fiche.cree_le)}</td>
                  <td>{libelle(TYPES_SAUVEGARDE, fiche.type_sauvegarde)}</td>
                  <td>{fiche.version_schema}</td>
                  <td>{formaterTaille(fiche.taille_octets)}</td>
                  <td>
                    <span className="sauvegardes__actions">
                      <Bouton variante="secondaire" onClick={() => telecharger(fiche)}>
                        Télécharger
                      </Bouton>
                      <Bouton variante="danger" onClick={() => setConfirmationId(fiche.id)}>
                        Restaurer
                      </Bouton>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirmationId !== null && (
        <div className="sauvegardes__confirmation" role="alertdialog" aria-labelledby="confirmation-restauration-titre">
          <h3 id="confirmation-restauration-titre">Restaurer cette sauvegarde ?</h3>
          <p>
            Les données actuelles seront remplacées par celles de la sauvegarde choisie.
            Une sauvegarde de sécurité de l’état actuel sera créée avant tout remplacement ;
            si elle échoue, la restauration ne sera pas lancée.
          </p>
          <div className="sauvegardes__actions">
            <Bouton
              variante="danger"
              disabled={restauration.isPending}
              onClick={() => restauration.mutate(confirmationId)}
            >
              {restauration.isPending ? 'Restauration en cours…' : 'Confirmer la restauration'}
            </Bouton>
            <Bouton variante="secondaire" onClick={() => setConfirmationId(null)} disabled={restauration.isPending}>
              Annuler
            </Bouton>
          </div>
        </div>
      )}
    </section>
  )
}

function SectionJournal() {
  const journal = useQuery({
    queryKey: CLES_SAUVEGARDES.restaurations,
    queryFn: () => listerRestaurations(),
  })
  const [erreur, setErreur] = useState('')

  const exporterJournal = async () => {
    setErreur('')
    try {
      const [sauvegardes, restaurations] = await Promise.all([
        listerSauvegardes({ limite: 200 }),
        listerRestaurations({ limite: 200 }),
      ])
      const lignes = [
        'type;id;date;reference;detail',
        ...sauvegardes.elements.map((f) => [
          'SAUVEGARDE', f.id, f.cree_le, f.nom_fichier,
          `${f.type_sauvegarde} ; version ${f.version_schema} ; ${f.taille_octets} octets`,
        ]),
        ...restaurations.elements.map((r) => [
          'RESTAURATION', r.id, r.date_heure,
          `sauvegarde ${r.sauvegarde_id}`, `${r.resultat} ; sécurité ${r.sauvegarde_securite_id}`,
        ]),
      ]
      const contenu = `\uFEFF${lignes.map((l) => l.join(';')).join('\r\n')}\r\n`
      telechargerTexte(contenu, 'journal-sauvegardes.csv')
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  return (
    <section className="an-bloc" aria-labelledby="journal-titre">
      <h2 id="journal-titre">Journal des restaurations</h2>
      <EtatRequete requete={journal} chargement="Chargement du journal…" />
      {erreur && <p className="bandeau-erreur" role="alert">{erreur}</p>}
      {journal.data && journal.data.elements.length === 0 && (
        <p className="legende">Aucune restauration pour le moment.</p>
      )}
      {journal.data && journal.data.elements.length > 0 && (
        <div className="an-table-wrap">
          <table className="an-table">
            <caption>Restaurations effectuées</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Sauvegarde restaurée</th>
                <th scope="col">Sauvegarde de sécurité</th>
                <th scope="col">Résultat</th>
              </tr>
            </thead>
            <tbody>
              {journal.data.elements.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{formaterDateHeure(r.date_heure)}</th>
                  <td>#{r.sauvegarde_id}</td>
                  <td>#{r.sauvegarde_securite_id}</td>
                  <td>
                    {r.resultat === 'REUSSIE'
                      ? <Badge ton="bon">Réussie</Badge>
                      : <Badge ton="hausse">Échec</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="an-actions">
        <Bouton variante="secondaire" onClick={exporterJournal}>
          Exporter le journal (CSV)
        </Bouton>
      </div>
    </section>
  )
}

function SectionExportCsv() {
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [compteId, setCompteId] = useState('')
  const [categorieId, setCategorieId] = useState('')
  const [typeOperation, setTypeOperation] = useState('')
  const [statut, setStatut] = useState('')
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  const comptes = useQuery({
    queryKey: CLES_COMPTES.liste('actifs'),
    queryFn: () => listerComptes({ etat: 'tous' }),
  })
  const categories = useQuery({
    queryKey: CLES_CATEGORIES,
    queryFn: () => listerCategories({}),
  })

  const paramsPeriode = parametresPeriode(periode)
  const pret = paramsPeriode !== null

  const exporter = async (format = 'CSV') => {
    setErreur('')
    setEnCours(true)
    const filtres = {
      ...(paramsPeriode || {}),
      compte_id: compteId || undefined,
      categorie_id: categorieId || undefined,
      type_operation: typeOperation || undefined,
      statut: statut || undefined,
    }
    try {
      if (format === 'CSV') {
        await telechargerExportCsv(filtres)
      } else {
        await telechargerRapport(
          { rapport: 'TRANSACTIONS', format, ...filtres },
          `transactions.${format.toLowerCase()}`,
        )
      }
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <section className="an-bloc" aria-labelledby="export-csv-titre">
      <h2 id="export-csv-titre">Exporter les transactions (CSV, Excel, PDF)</h2>
      <p className="legende">
        Fichiers lisibles dans un tableur ou un lecteur PDF, distincts de la sauvegarde technique :
        ils ne permettent pas de restaurer les données.
      </p>
      <div className="analyses__filtres">
        <div className="analyses__periode">
          <ChoixPeriode valeur={periode} onChange={setPeriode} />
        </div>
        <Champ libelle="Compte">
          <select value={compteId} onChange={(e) => setCompteId(e.target.value)}>
            <option value="">Tous</option>
            {(comptes.data?.elements ?? []).map((compte) => (
              <option key={compte.id} value={compte.id}>{compte.nom}</option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Catégorie">
          <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
            <option value="">Toutes</option>
            {(categories.data ?? []).map((categorie) => (
              <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Type d’opération">
          <select value={typeOperation} onChange={(e) => setTypeOperation(e.target.value)}>
            {Object.entries(TYPES_EXPORT).map(([code, texte]) => (
              <option key={code} value={code}>{texte}</option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Statut">
          <select value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option>
            <option value="ACTIVE">Active</option>
            <option value="ANNULEE">Annulée</option>
          </select>
        </Champ>
      </div>
      {periode.periode === 'PERSONNALISEE' && (!periode.debut || !periode.fin) && (
        <p className="legende">Choisissez les deux dates de la période.</p>
      )}
      {erreur && <p className="bandeau-erreur" role="alert">{erreur}</p>}
      <div className="an-actions">
        <Bouton onClick={() => exporter('CSV')} disabled={!pret || enCours}>
          {enCours ? 'Export en cours…' : 'Télécharger le CSV'}
        </Bouton>
        <Bouton variante="secondaire" onClick={() => exporter('XLSX')} disabled={!pret || enCours}>
          Excel (XLSX)
        </Bouton>
        <Bouton variante="secondaire" onClick={() => exporter('PDF')} disabled={!pret || enCours}>
          PDF
        </Bouton>
      </div>
    </section>
  )
}

export default function PageSauvegardes() {
  useTitrePage('Sauvegardes')
  return (
    <section className="analyses">
      <div className="entete-page">
        <h1>Sauvegardes</h1>
      </div>
      <SectionSauvegardes />
      <SectionJournal />
      <SectionExportCsv />
    </section>
  )
}
