import { useRef, useState, useSyncExternalStore } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Tableau from '../../components/Tableau.jsx'
import { formaterDate, libelle, messageErreur, TYPES_OPERATION } from '../../utils/libelles.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes.js'
import './Sauvegardes.css'

const PETIT_ECRAN = '(width < 768px)'
const TYPES = { MANUELLE: 'Manuelle', AUTOMATIQUE: 'Automatique', SECURITE: 'Sécurité' }
const FORMATS = [['CSV', 'Télécharger le CSV'], ['XLSX', 'Excel (XLSX)'], ['PDF', 'PDF']]

function suivreEcran(notifier) {
  const media = window.matchMedia?.(PETIT_ECRAN)
  media?.addEventListener('change', notifier)
  return () => media?.removeEventListener('change', notifier)
}

function ecranEtroit() {
  return window.matchMedia?.(PETIT_ECRAN).matches ?? false
}

function DateHeure({ valeur }) {
  return <time dateTime={valeur}>{formaterDate(valeur)} {valeur.slice(11, 16)}</time>
}

function taille(octets) {
  if (!Number.isFinite(octets)) return '—'
  if (octets < 1024) return `${octets} o`
  const kilo = octets < 1024 ** 2
  const valeur = octets / (kilo ? 1024 : 1024 ** 2)
  return `${valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${kilo ? 'Ko' : 'Mo'}`
}

function DetailsFichier({ fiche }) {
  return (
    <details className="sauvegardes__details">
      <summary>Détails du fichier</summary>
      <p>Référence #{fiche.id}</p>
      {fiche.empreinte && <p>Empreinte SHA-256 <code>{fiche.empreinte}</code></p>}
    </details>
  )
}

function ActionsFichier({ fiche, action, surTelecharger, surChoisir }) {
  const enCours = action.enCours && action.type === 'fichier' && action.id === fiche.id
  return (
    <div className="sauvegardes__actions sauvegardes__actions-fichier">
      <Bouton variante="secondaire" enCours={enCours} disabled={action.enCours}
        aria-describedby={`sauvegarde-fichier-${fiche.id}`} onClick={() => surTelecharger(fiche)}>
        {enCours ? 'Téléchargement…' : 'Télécharger'}
      </Bouton>
      <Bouton variante="danger" disabled={action.enCours} aria-describedby={`sauvegarde-fichier-${fiche.id}`}
        onClick={() => surChoisir(fiche)}>
        Restaurer
      </Bouton>
    </div>
  )
}

function RegistreSauvegardes({ fiches, ...commandes }) {
  const mobile = useSyncExternalStore(suivreEcran, ecranEtroit, () => false)
  if (mobile) {
    return (
      <ul className="sauvegardes__cartes" aria-label="Sauvegardes créées">
        {fiches.map(fiche => (
          <li key={fiche.id}>
            <Carte>
              <h3 id={`sauvegarde-fichier-${fiche.id}`}>{fiche.nom_fichier}</h3>
              <dl>
                <div><dt>Créée le</dt><dd><DateHeure valeur={fiche.cree_le} /></dd></div>
                <div><dt>Type</dt><dd>{libelle(TYPES, fiche.type_sauvegarde)}</dd></div>
                <div><dt>Version du schéma</dt><dd>{fiche.version_schema}</dd></div>
                <div><dt>Taille</dt><dd>{taille(fiche.taille_octets)}</dd></div>
              </dl>
              <DetailsFichier fiche={fiche} />
              <ActionsFichier fiche={fiche} {...commandes} />
            </Carte>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <Tableau titre="Sauvegardes créées" masquerTitre>
      <thead><tr>
        {['Fichier', 'Créée le', 'Type', 'Version', 'Taille', 'Actions'].map(titre => <th key={titre} scope="col">{titre}</th>)}
      </tr></thead>
      <tbody>
        {fiches.map(fiche => (
          <tr key={fiche.id}>
            <th scope="row">
              <span id={`sauvegarde-fichier-${fiche.id}`}>{fiche.nom_fichier}</span>
              <DetailsFichier fiche={fiche} />
            </th>
            <td><DateHeure valeur={fiche.cree_le} /></td>
            <td>{libelle(TYPES, fiche.type_sauvegarde)}</td>
            <td>{fiche.version_schema}</td>
            <td>{taille(fiche.taille_octets)}</td>
            <td><ActionsFichier fiche={fiche} {...commandes} /></td>
          </tr>
        ))}
      </tbody>
    </Tableau>
  )
}

function RetourAction({ action }) {
  if (action.erreur) return <Alerte ton="danger">{action.erreur}</Alerte>
  return action.succes ? <Alerte ton="succes">{action.succes}</Alerte> : null
}

function ExportTransactions({ comptes, categories, action, surExporter }) {
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [filtres, setFiltres] = useState({ compte_id: '', categorie_id: '', type_operation: '', statut: '' })
  const erreurPeriode = verifierPeriode(periode)
  const dates = periode.periode === 'PERSONNALISEE'
  const choix = [
    ['compte_id', 'Compte', 'Tous', (comptes.data?.elements ?? []).map(compte => [compte.id, compte.nom])],
    ['categorie_id', 'Catégorie', 'Toutes', (categories.data ?? []).map(categorie => [categorie.id, categorie.nom])],
    ['type_operation', 'Type d’opération', 'Tous', Object.entries(TYPES_OPERATION)],
    ['statut', 'Statut', 'Tous', [['ACTIVE', 'Active'], ['ANNULEE', 'Annulée']]],
  ]

  return (
    <Carte balise="section" className="sauvegardes__panneau" aria-labelledby="export-csv-titre">
      <h2 id="export-csv-titre">Exporter les transactions (CSV, Excel, PDF)</h2>
      <p className="legende">Ces fichiers contiennent les transactions filtrées. La restauration utilise une sauvegarde complète de la base.</p>
      <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      <fieldset className="sauvegardes__filtres" disabled={action.enCours}>
        <legend className="visuellement-cache">Filtres des transactions</legend>
        <ChoixPeriode valeur={periode} onChange={setPeriode} erreurs={dates ? {
          debut: !periode.debut ? 'Choisissez la date de début.' : undefined,
          fin: !periode.fin ? 'Choisissez la date de fin.' : periode.debut ? erreurPeriode : undefined,
        } : undefined} />
        <div className="sauvegardes__choix">
          {choix.map(([cle, titre, vide, options]) => (
            <Champ key={cle} libelle={titre}>
              <select value={filtres[cle]} onChange={e => setFiltres({ ...filtres, [cle]: e.target.value })}>
                <option value="">{vide}</option>
                {options.map(([id, texte]) => <option key={id} value={id}>{texte}</option>)}
              </select>
            </Champ>
          ))}
        </div>
      </fieldset>
      <div className="sauvegardes__actions">
        {FORMATS.map(([format, titre]) => {
          const enCours = action.enCours && action.type === 'transactions' && action.id === format
          return (
            <Bouton key={format} variante="secondaire" disabled={Boolean(erreurPeriode) || action.enCours}
              enCours={enCours} onClick={() => surExporter(format, { ...parametresPeriode(periode), ...filtres })}>
              {enCours ? `Export ${format} en cours…` : titre}
            </Bouton>
          )
        })}
      </div>
      {action.type === 'transactions' && <RetourAction action={action} />}
    </Carte>
  )
}

export default function Sauvegardes({
  liste, journal, comptes, categories, surCreer, surRestaurer, surTelecharger, surExporterJournal, surExporterTransactions,
}) {
  const [cible, setCible] = useState(null)
  const [action, setAction] = useState({})
  const verrou = useRef(false)

  async function executer(type, travail, id) {
    if (verrou.current) return false
    verrou.current = true
    setAction({ type, id, enCours: true })
    try {
      const succes = await travail()
      setAction({ type, succes })
      return true
    } catch (erreur) {
      setAction({ type, erreur: messageErreur(erreur) })
      return false
    } finally {
      verrou.current = false
    }
  }

  function annulerRestauration() {
    setCible(null)
    if (action.type === 'restauration') setAction({})
  }

  return (
    <section className="sauvegardes">
      <header className="entete-page"><h1>Sauvegardes</h1></header>
      <Carte balise="section" className="sauvegardes__panneau" aria-labelledby="sauvegardes-titre">
        <div className="sauvegardes__entete">
          <div>
            <h2 id="sauvegardes-titre">Liste des sauvegardes</h2>
            <p className="legende">Copie complète de la base de données, utilisable pour une restauration.</p>
          </div>
          <Bouton disabled={action.enCours} enCours={action.type === 'creation' && action.enCours}
            onClick={() => executer('creation', async () => {
              const fiche = await surCreer()
              return `Sauvegarde créée : ${fiche.nom_fichier}`
            })}>
            {action.type === 'creation' && action.enCours ? 'Sauvegarde en cours…' : 'Créer une sauvegarde'}
          </Bouton>
        </div>
        {['creation', 'fichier', 'restauration'].includes(action.type) && !cible && <RetourAction action={action} />}
        <EtatRequete requete={liste} chargement="Chargement des sauvegardes…" />
        {liste.isRefetchError && <Alerte ton="attention">Actualisation impossible. La dernière liste reste affichée.</Alerte>}
        {liste.data?.elements.length === 0 && <EtatVide>Aucune sauvegarde pour le moment.</EtatVide>}
        {liste.data?.elements.length > 0 && (
          <RegistreSauvegardes fiches={liste.data.elements} action={action} surChoisir={setCible}
            surTelecharger={fiche => executer('fichier', async () => {
              await surTelecharger(fiche)
              return `Fichier transmis au navigateur : ${fiche.nom_fichier}`
            }, fiche.id)} />
        )}
        <ConfirmDialog ouvert={Boolean(cible)} titre="Restaurer cette sauvegarde ?" libelleAnnuler="Annuler"
          libelleConfirmer="Confirmer la restauration" enCours={action.type === 'restauration' && action.enCours}
          onAnnuler={annulerRestauration} onConfirmer={async () => {
            if (await executer('restauration', async () => {
              const resultat = await surRestaurer(cible.id)
              return `Restauration terminée. Sauvegarde de sécurité #${resultat.sauvegarde_securite_id}.`
            })) setCible(null)
          }}>
          <p className="sauvegardes__cible"><strong>{cible?.nom_fichier}</strong></p>
          <p>Les données actuelles seront remplacées par celles de ce fichier.</p>
          <p>Le serveur crée d’abord une sauvegarde de sécurité. Si cette création échoue, la restauration est interrompue.</p>
          {action.type === 'restauration' && action.enCours && <p role="status">Restauration en cours…</p>}
          {action.type === 'restauration' && action.erreur && <RetourAction action={action} />}
        </ConfirmDialog>
      </Carte>

      <Carte balise="section" className="sauvegardes__panneau sauvegardes__journal" aria-labelledby="journal-titre">
        <div className="sauvegardes__entete">
          <h2 id="journal-titre">Journal des restaurations</h2>
          <Bouton variante="secondaire" disabled={action.enCours} enCours={action.type === 'journal' && action.enCours}
            onClick={() => executer('journal', async () => {
              await surExporterJournal()
              return 'Journal CSV transmis au navigateur.'
            })}>
            {action.type === 'journal' && action.enCours ? 'Export du journal en cours…' : 'Exporter le journal (CSV)'}
          </Bouton>
        </div>
        {action.type === 'journal' && <RetourAction action={action} />}
        <EtatRequete requete={journal} chargement="Chargement du journal…" />
        {journal.isRefetchError && <Alerte ton="attention">Actualisation impossible. Le dernier journal reste affiché.</Alerte>}
        {journal.data?.elements.length === 0 && <EtatVide>Aucune restauration pour le moment.</EtatVide>}
        {journal.data?.elements.length > 0 && (
          <Tableau titre="Restaurations effectuées" masquerTitre>
            <thead><tr>
              {['Date', 'Sauvegarde restaurée', 'Sauvegarde de sécurité', 'Résultat'].map(titre => <th key={titre} scope="col">{titre}</th>)}
            </tr></thead>
            <tbody>
              {journal.data.elements.map(entree => (
                <tr key={entree.id}>
                  <th scope="row"><DateHeure valeur={entree.date_heure} /></th>
                  <td>#{entree.sauvegarde_id}</td>
                  <td>#{entree.sauvegarde_securite_id}</td>
                  <td>{entree.resultat === 'REUSSIE'
                    ? <Badge ton="succes">Réussie</Badge>
                    : <Badge ton="danger">Échec</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </Tableau>
        )}
      </Carte>

      <ExportTransactions comptes={comptes} categories={categories} action={action}
        surExporter={(format, filtres) => executer('transactions', async () => {
          await surExporterTransactions(format, filtres)
          return `Export ${format} transmis au navigateur.`
        }, format)} />
    </section>
  )
}
