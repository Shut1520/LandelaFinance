import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { listerCategories } from '../../services/categories.js'
import { listerComptes } from '../../services/comptes.js'
import { CLES_DETTES, listerCreances, listerDettes, listerTiers } from '../../services/dettes.js'
import { listerOperations } from '../../services/historique.js'
import { CLES_SAISIE_AVANCEE, listerAQualifier, qualifierOperation } from '../../services/saisie.js'
import { DEVISES, formaterDate, libelle, messageErreur, SENS_A_QUALIFIER } from '../../utils/libelles.js'
import './AQualifier.css'

const NATURES_REVENU = { REGULIER: 'Régulier', EXCEPTIONNEL: 'Exceptionnel' }
const NATURES_DEPENSE = { NECESSAIRE: 'Nécessaire', UTILE: 'Utile', EVITABLE: 'Évitable', IMPULSIVE: 'Impulsive' }

export default function PageAQualifier() {
  useTitrePage('À qualifier')
  const client = useQueryClient()
  const [aQualifier, setAQualifier] = useState(null)
  const [typeChoisi, setTypeChoisi] = useState('REVENU')
  const [categorieId, setCategorieId] = useState('')
  const [nature, setNature] = useState('REGULIER')
  const [tiersId, setTiersId] = useState('')
  const [contrepartieId, setContrepartieId] = useState('')
  const [deviseContrepartie, setDeviseContrepartie] = useState('')
  const [taux, setTaux] = useState('')
  const [depenseId, setDepenseId] = useState('')
  const [engagementId, setEngagementId] = useState('')
  const [echeance, setEcheance] = useState('')

  const comptes = useQuery({
    queryKey: ['comptes', 'liste', 'actifs'],
    queryFn: () => listerComptes({ etat: 'actifs', limite: 200 }),
  })
  const categories = useQuery({
    queryKey: ['categories', typeChoisi],
    queryFn: () => listerCategories({ sens: typeChoisi, active: true }),
    enabled: aQualifier !== null && (typeChoisi === 'REVENU' || typeChoisi === 'DEPENSE'),
  })
  const tiers = useQuery({
    queryKey: CLES_DETTES.tiers,
    queryFn: () => listerTiers({ limite: 200 }),
    enabled: aQualifier !== null && typeChoisi === 'ENGAGEMENT_INITIAL',
  })
  const dettes = useQuery({
    queryKey: CLES_DETTES.dettes('EN_COURS'),
    queryFn: () => listerDettes({ statut: 'EN_COURS', limite: 200 }),
    enabled: aQualifier !== null && typeChoisi === 'REMBOURSEMENT_ENGAGEMENT',
  })
  const creances = useQuery({
    queryKey: CLES_DETTES.creances('EN_COURS'),
    queryFn: () => listerCreances({ statut: 'EN_COURS', limite: 200 }),
    enabled: aQualifier !== null && typeChoisi === 'REMBOURSEMENT_ENGAGEMENT',
  })
  const depenses = useQuery({
    queryKey: ['operations', 'qualification-depenses'],
    queryFn: () => listerOperations({ type_operation: 'DEPENSE', statut: 'ACTIVE', limite: 200 }),
    enabled: aQualifier !== null && typeChoisi === 'REMBOURSEMENT_DEPENSE',
  })
  const enAttente = useInfiniteQuery({
    queryKey: CLES_SAISIE_AVANCEE.aQualifier(),
    queryFn: ({ pageParam }) => listerAQualifier({ curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const lignes = enAttente.data?.pages.flatMap((page) => page.elements) ?? []
  const nomCompte = (compteId) =>
    comptes.data?.elements.find((c) => c.id === compteId)?.nom ?? `Compte n° ${compteId}`

  const qualification = useMutation({
    mutationFn: (corps) => qualifierOperation(aQualifier.id, corps),
    onSuccess: () => {
      setAQualifier(null)
      client.invalidateQueries({ queryKey: CLES_SAISIE_AVANCEE.aQualifier() })
      client.invalidateQueries({ queryKey: ['operations'] })
      client.invalidateQueries({ queryKey: ['comptes'] })
    },
  })

  function ouvrirQualification(operation) {
    setAQualifier(operation)
    setTypeChoisi(operation.sens === 'SORTIE' ? 'DEPENSE' : 'REVENU')
    setCategorieId('')
    setNature(operation.sens === 'SORTIE' ? 'NECESSAIRE' : 'REGULIER')
    setTiersId('')
    setContrepartieId('')
    setDeviseContrepartie('')
    setTaux('')
    setDepenseId('')
    setEngagementId('')
    setEcheance('')
  }

  function corpsQualification() {
    const base = { type_operation: typeChoisi }
    if (typeChoisi === 'REVENU' || typeChoisi === 'DEPENSE') {
      return {
        ...base, categorie_id: Number(categorieId), nature,
        ...(typeChoisi === 'REVENU' && tiersId ? { tiers_id: Number(tiersId) } : {}),
      }
    }
    if (typeChoisi === 'TRANSFERT') {
      return {
        ...base, compte_contrepartie_id: Number(contrepartieId),
        ...(deviseContrepartie ? { devise_contrepartie: deviseContrepartie } : {}),
        ...(taux.trim() ? { taux: taux.trim() } : {}),
      }
    }
    if (typeChoisi === 'REMBOURSEMENT_DEPENSE') {
      return {
        ...base, depense_id: Number(depenseId),
        ...(taux.trim() ? { taux: taux.trim() } : {}),
      }
    }
    if (typeChoisi === 'REMBOURSEMENT_ENGAGEMENT') {
      return {
        ...base, engagement_id: Number(engagementId),
        ...(taux.trim() ? { taux: taux.trim() } : {}),
      }
    }
    return {
      ...base, tiers_id: Number(tiersId),
      ...(echeance ? { echeance } : {}),
    }
  }

  const confirmationPossible =
    (typeChoisi !== 'REVENU' && typeChoisi !== 'DEPENSE' || (categorieId !== '' && nature !== '')) &&
    (typeChoisi !== 'TRANSFERT' || contrepartieId !== '') &&
    (typeChoisi !== 'REMBOURSEMENT_DEPENSE' || depenseId !== '') &&
    (typeChoisi !== 'REMBOURSEMENT_ENGAGEMENT' || engagementId !== '') &&
    (typeChoisi !== 'ENGAGEMENT_INITIAL' || tiersId !== '')

  const engagements = [
    ...(dettePage(dettes.data)),
    ...(dettePage(creances.data)),
  ]
  function dettePage(page) {
    return (page?.elements ?? []).map((e) => ({ id: e.id, libelle: `${e.sens === 'DETTE' ? 'Dette' : 'Créance'} — ${e.tiers?.nom ?? ''}` }))
  }

  return (
    <section className="a-qualifier">
      <h1>Opérations « À qualifier »</h1>
      <p className="legende">
        Ces opérations ont bien bougé le solde de leur compte, mais elles ne sont encore ni des revenus,
        ni des dépenses, ni des transferts : elles sont exclues des budgets et des analyses tant qu’elles
        ne sont pas qualifiées. La qualification ne modifie pas le solde une seconde fois.
      </p>
      <EtatRequete requete={enAttente} chargement="Chargement des opérations en attente…" />
      {enAttente.isError && <p className="bandeau-erreur" role="alert">{messageErreur(enAttente.error)}</p>}
      {enAttente.data && lignes.length === 0 && <p>Aucune opération en attente de qualification.</p>}
      {lignes.length > 0 && (
        <ul className="a-qualifier__liste">
          {lignes.map((operation) => (
            <li className="a-qualifier__ligne" key={operation.id}>
              <div>
                <p className="a-qualifier__description">{operation.description || 'Sans description'}</p>
                <p className="legende">
                  {formaterDate(operation.date_operation)} — {nomCompte(operation.compte_id)}
                  {' '}— {libelle(SENS_A_QUALIFIER, operation.sens)}
                </p>
              </div>
              <Montant {...operation.montant} />
              <Bouton variante="secondaire" onClick={() => ouvrirQualification(operation)}>Qualifier</Bouton>
              <Link to={`/transactions/${operation.id}`}>Détail</Link>
            </li>
          ))}
        </ul>
      )}
      {enAttente.hasNextPage && (
        <Bouton
          variante="secondaire"
          disabled={enAttente.isFetchingNextPage}
          onClick={() => enAttente.fetchNextPage()}
        >
          Charger plus
        </Bouton>
      )}

      <ConfirmDialog
        ouvert={aQualifier !== null}
        titre="Qualifier cette opération"
        libelleConfirmer="Qualifier"
        enCours={qualification.isPending}
        confirmationPossible={confirmationPossible}
        onAnnuler={() => setAQualifier(null)}
        onConfirmer={() => qualification.mutate(corpsQualification())}
      >
        {aQualifier && (
          <p>
            {formaterDate(aQualifier.date_operation)} — <Montant {...aQualifier.montant} /> —{' '}
            {libelle(SENS_A_QUALIFIER, aQualifier.sens)} sur {nomCompte(aQualifier.compte_id)}.
            Le solde ne bougera pas une seconde fois.
          </p>
        )}
        <Champ libelle="Nature de l’opération" obligatoire>
          <select
            value={typeChoisi}
            onChange={(e) => {
              setTypeChoisi(e.target.value)
              setNature(e.target.value === 'DEPENSE' ? 'NECESSAIRE' : 'REGULIER')
              setCategorieId('')
            }}
          >
            <option value="REVENU">Revenu</option>
            <option value="DEPENSE">Dépense</option>
            <option value="TRANSFERT">Transfert</option>
            <option value="REMBOURSEMENT_DEPENSE">Remboursement de dépense</option>
            <option value="REMBOURSEMENT_ENGAGEMENT">Remboursement de dette ou créance</option>
            <option value="ENGAGEMENT_INITIAL">Dette ou créance initiale</option>
          </select>
        </Champ>

        {(typeChoisi === 'REVENU' || typeChoisi === 'DEPENSE') && (
          <>
            <Champ libelle="Catégorie" obligatoire>
              <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}>
                <option value="">Choisir une catégorie…</option>
                {(categories.data ?? []).map((categorie) => (
                  <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Nature" obligatoire>
              <select value={nature} onChange={(e) => setNature(e.target.value)}>
                {Object.entries(typeChoisi === 'DEPENSE' ? NATURES_DEPENSE : NATURES_REVENU).map(([code, texte]) => (
                  <option key={code} value={code}>{texte}</option>
                ))}
              </select>
            </Champ>
          </>
        )}

        {typeChoisi === 'TRANSFERT' && (
          <>
            <Champ libelle="Compte de contrepartie" obligatoire aide="Le mouvement de contrepartie sera créé à la qualification.">
              <select value={contrepartieId} onChange={(e) => setContrepartieId(e.target.value)}>
                <option value="">Choisir le compte…</option>
                {(comptes.data?.elements ?? [])
                  .filter((compte) => compte.id !== aQualifier?.compte_id)
                  .map((compte) => (
                    <option key={compte.id} value={compte.id}>{compte.nom}</option>
                  ))}
              </select>
            </Champ>
            <Champ libelle="Devise de contrepartie" aide="Défaut : devise de l’opération.">
              <select value={deviseContrepartie} onChange={(e) => setDeviseContrepartie(e.target.value)}>
                <option value="">Devise de l’opération</option>
                {Object.keys(DEVISES).map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
              <input value={taux} inputMode="decimal" onChange={(e) => setTaux(e.target.value)} />
            </Champ>
          </>
        )}

        {typeChoisi === 'REMBOURSEMENT_DEPENSE' && (
          <>
            <Champ libelle="Dépense remboursée" obligatoire>
              <select value={depenseId} onChange={(e) => setDepenseId(e.target.value)}>
                <option value="">Choisir la dépense…</option>
                {(depenses.data?.elements ?? []).map((operation) => (
                  <option key={operation.id} value={operation.id}>
                    {formaterDate(operation.date_operation)} — {operation.description || 'Sans description'} — {operation.montant.montant} {operation.montant.devise}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
              <input value={taux} inputMode="decimal" onChange={(e) => setTaux(e.target.value)} />
            </Champ>
          </>
        )}

        {typeChoisi === 'REMBOURSEMENT_ENGAGEMENT' && (
          <>
            <Champ libelle="Engagement remboursé" obligatoire>
              <select value={engagementId} onChange={(e) => setEngagementId(e.target.value)}>
                <option value="">Choisir l’engagement…</option>
                {engagements.map((engagement) => (
                  <option key={`${engagement.libelle}-${engagement.id}`} value={engagement.id}>{engagement.libelle}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Taux (si devise différente)" aide="Laisser vide pour le taux courant.">
              <input value={taux} inputMode="decimal" onChange={(e) => setTaux(e.target.value)} />
            </Champ>
          </>
        )}

        {typeChoisi === 'ENGAGEMENT_INITIAL' && (
          <>
            <Champ libelle="Tiers" obligatoire aide="Entrée d’argent = dette ; sortie d’argent = créance.">
              <select value={tiersId} onChange={(e) => setTiersId(e.target.value)}>
                <option value="">Choisir un tiers…</option>
                {(tiers.data?.elements ?? []).map((tiersElement) => (
                  <option key={tiersElement.id} value={tiersElement.id}>{tiersElement.nom}</option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Échéance">
              <input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} />
            </Champ>
          </>
        )}

        {qualification.isError && (
          <p className="bandeau-erreur" role="alert">
            {messageErreur(qualification.error)}
            {qualification.error.details?.restant_remboursable && (
              <> Restant remboursable : <Montant {...qualification.error.details.restant_remboursable} /></>
            )}
          </p>
        )}
      </ConfirmDialog>
    </section>
  )
}
