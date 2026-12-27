import { useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import Tableau from '../../components/Tableau.jsx'
import { libelle, messageErreur, TYPES_COMPTE } from '../../utils/libelles.js'
import Patrimoine from './Patrimoine.jsx'
import './ComptesListe.css'

const FILTRES = { actifs: 'Actifs', desactives: 'Désactivés', tous: 'Tous' }
const PETIT_ECRAN = '(width < 768px)'

function suivreLargeur(actualiser) {
  const media = window.matchMedia?.(PETIT_ECRAN)
  media?.addEventListener('change', actualiser)
  return () => media?.removeEventListener('change', actualiser)
}

function lireLargeur() {
  return window.matchMedia?.(PETIT_ECRAN).matches ?? false
}

function IdentiteCompte({ compte }) {
  return (
    <div className="comptes__identite">
      <strong>{compte.nom}</strong>
      <span className="legende">{libelle(TYPES_COMPTE, compte.type_compte)}</span>
      <span className="comptes__badges">
        <Badge ton={compte.actif ? 'succes' : 'neutre'}>{compte.actif ? 'Actif' : 'Désactivé'}</Badge>
        {compte.est_epargne && <Badge ton="info">Épargne</Badge>}
      </span>
    </div>
  )
}

function SoldeCompte({ compte, code }) {
  const montant = compte.devises.find(ligne => ligne.devise === code)?.solde
  if (montant) return <Montant {...montant} />
  return <><span aria-hidden="true">—</span><span className="visuellement-cache">Pas de {code}</span></>
}

function ActionsCompte({ compte, ouvrirDesactivation, reactiver, etatEnCours }) {
  return (
    <div className="comptes__actions">
      <Link to={`/comptes/${compte.id}/mouvements`} aria-label={`Mouvements de ${compte.nom}`}>Mouvements</Link>
      <Link to={`/comptes/${compte.id}/modifier`} aria-label={`Modifier ${compte.nom}`}>Modifier</Link>
      {compte.actif ? (
        <Bouton variante="lien" aria-disabled={etatEnCours || undefined} onClick={() => { if (!etatEnCours) ouvrirDesactivation(compte) }}
          aria-label={`Désactiver ${compte.nom}`}>Désactiver</Bouton>
      ) : (
        <Bouton variante="lien" aria-disabled={etatEnCours || undefined} onClick={() => { if (!etatEnCours) reactiver(compte.id) }}
          aria-label={`Réactiver ${compte.nom}`}>Réactiver</Bouton>
      )}
    </div>
  )
}

function RegistreComptes({ liste, codes, actions }) {
  const mobile = useSyncExternalStore(suivreLargeur, lireLargeur, () => false)
  if (mobile) {
    const ordreMobile = ['USD', 'CDF', ...codes.filter(code => code !== 'USD' && code !== 'CDF')]
      .filter(code => codes.includes(code))
    return (
      <ul className="comptes__cartes" role="list" aria-label="Soldes des comptes">
        {liste.map(compte => (
          <li key={compte.id}>
            <Carte>
              <IdentiteCompte compte={compte} />
              <dl className="comptes__soldes">
                {ordreMobile.map(code => (
                  <div key={code}><dt>{code}</dt><dd><SoldeCompte compte={compte} code={code} /></dd></div>
                ))}
              </dl>
              <ActionsCompte compte={compte} {...actions} />
            </Carte>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <Tableau titre="Soldes des comptes" masquerTitre>
      <thead>
        <tr>
          <th scope="col">Compte</th>
          {codes.map(code => <th scope="col" className="montant-cellule" key={code}>{code}</th>)}
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        {liste.map(compte => (
          <tr key={compte.id}>
            <th scope="row"><IdentiteCompte compte={compte} /></th>
            {codes.map(code => (
              <td key={code} data-devise={code} className="montant-cellule"><SoldeCompte compte={compte} code={code} /></td>
            ))}
            <td><ActionsCompte compte={compte} {...actions} /></td>
          </tr>
        ))}
      </tbody>
    </Tableau>
  )
}

export function DialogueDesactivationCompte({ compte, mutation, fermer }) {
  const [motif, saisirMotif] = useState('')
  return (
    <ConfirmDialog ouvert focusSurTitre titre={`Désactiver « ${compte.nom} » ?`}
      libelleConfirmer="Désactiver" enCours={mutation.isPending}
      onAnnuler={fermer} onConfirmer={() => { if (!mutation.isPending) mutation.mutate(motif.trim()) }}>
      <p>Le compte et son historique sont conservés. Il n’accepte plus de mouvements. Vous pourrez le réactiver.</p>
      <Champ libelle="Motif (facultatif)">
        <input value={motif} disabled={mutation.isPending} maxLength={500} onChange={e => saisirMotif(e.target.value)} />
      </Champ>
      {mutation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(mutation.error)}</p>}
    </ConfirmDialog>
  )
}

export default function Comptes({ comptes, patrimoine, devises, etat, choisirEtat, filtresRef, actions, reactivation, children }) {
  const liste = comptes.data?.pages.flatMap(page => page.elements) ?? []
  const codes = [...new Set([
    ...(devises.data ?? []).filter(d => d.active).map(d => d.code),
    ...liste.flatMap(compte => compte.devises.map(d => d.devise)),
  ])].sort()
  const pagination = comptes.hasNextPage || (comptes.data?.pages.length ?? 0) > 1

  return (
    <section className="comptes" aria-labelledby="titre-comptes">
      <header className="comptes__entete">
        <h1 id="titre-comptes">Comptes</h1>
        <Link className="bouton bouton--primaire" to="/comptes/nouveau">Nouveau compte</Link>
      </header>
      <Patrimoine patrimoine={patrimoine} />
      <section className="comptes__registre" aria-labelledby="titre-registre-comptes">
        <h2 id="titre-registre-comptes">Soldes par compte</h2>
        <div ref={filtresRef} className="comptes__filtres" role="group" aria-label="État des comptes">
          {Object.entries(FILTRES).map(([cle, texte]) => (
            <Bouton key={cle} variante="secondaire" aria-pressed={etat === cle} onClick={() => choisirEtat(cle)}>
              {texte}
            </Bouton>
          ))}
        </div>
        <EtatRequete requete={comptes} chargement="Chargement des comptes…" />
        <EtatRequete requete={devises} chargement="" />
        {reactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(reactivation.error)}</p>}
        {comptes.isError && comptes.data && !comptes.isFetchNextPageError && (
          <p className="legende" role="status">Derniers comptes chargés. L’actualisation a échoué.</p>
        )}
        {comptes.data && !liste.length && (
          <EtatVide>{etat === 'desactives' ? 'Aucun compte désactivé.' : 'Aucun compte pour l’instant.'}</EtatVide>
        )}
        {liste.length > 0 && <RegistreComptes liste={liste} codes={codes} actions={actions} />}
        {comptes.isFetchNextPageError && <p className="bandeau-erreur" role="alert">La page suivante n’a pas pu être chargée.</p>}
        {pagination && (
          <div className="comptes__pagination">
            <Bouton variante="secondaire" aria-disabled={comptes.isFetching || !comptes.hasNextPage || undefined}
              onClick={() => { if (comptes.hasNextPage && !comptes.isFetching) comptes.fetchNextPage() }}>
              {comptes.hasNextPage ? 'Afficher plus de comptes' : 'Fin des résultats'}
            </Bouton>
            {comptes.isFetchingNextPage && <p className="legende" role="status">Chargement des comptes suivants…</p>}
          </div>
        )}
        <p className="legende comptes__historique">Un compte désactivé garde son historique. Il n’accepte plus de mouvements.</p>
      </section>
      {children}
    </section>
  )
}
