import Tableau from '../../components/Tableau.jsx'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import {
  CLES_CATEGORIES,
  creerCategorie,
  desactiverCategorie,
  listerCategories,
  modifierCategorie,
  reactiverCategorie,
} from '../../services/categories.js'
import { messageErreur } from '../../utils/libelles.js'
import './Categories.css'

const ETATS = { actifs: 'Actives', desactivees: 'Désactivées', toutes: 'Toutes' }

export default function PageCategories() {
  useTitrePage('Catégories')
  const client = useQueryClient()
  const [etat, setEtat] = useState('actifs')
  const [sens, setSens] = useState('DEPENSE')
  const [nom, setNom] = useState('')
  const [erreurNom, setErreurNom] = useState('')
  const [aModifier, setAModifier] = useState(null)
  const [nomModifie, setNomModifie] = useState('')
  const [aDesactiver, setADesactiver] = useState(null)

  const active = etat === 'actifs' ? true : etat === 'desactivees' ? false : undefined
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, sens, etat],
    queryFn: () => listerCategories({ sens, active }),
  })

  const rafraichir = () => client.invalidateQueries({ queryKey: CLES_CATEGORIES })
  const creation = useMutation({
    mutationFn: () => creerCategorie({ nom: nom.trim(), sens }),
    onSuccess: () => { setNom(''); setErreurNom(''); rafraichir() },
  })
  const modification = useMutation({
    mutationFn: () => modifierCategorie(aModifier.id, nomModifie.trim()),
    onSuccess: () => { setAModifier(null); rafraichir() },
  })
  const desactivation = useMutation({
    mutationFn: () => desactiverCategorie(aDesactiver.id),
    onSuccess: () => { setADesactiver(null); rafraichir() },
  })
  const reactivation = useMutation({ mutationFn: reactiverCategorie, onSuccess: rafraichir })

  function creer(e) {
    e.preventDefault()
    if (!nom.trim()) {
      setErreurNom('Saisissez un nom de catégorie.')
      return
    }
    setErreurNom('')
    creation.reset()
    creation.mutate()
  }

  return (
    <section className="categories">
      <div className="entete-page">
        <h1>Catégories</h1>
      </div>

      <nav className="onglets" aria-label="Sens des catégories">
        <button type="button" className={`onglet${sens === 'DEPENSE' ? ' onglet--actif' : ''}`} aria-pressed={sens === 'DEPENSE'} onClick={() => setSens('DEPENSE')}>Dépenses</button>
        <button type="button" className={`onglet${sens === 'REVENU' ? ' onglet--actif' : ''}`} aria-pressed={sens === 'REVENU'} onClick={() => setSens('REVENU')}>Revenus</button>
      </nav>

      <form className="formulaire-carte categorie-formulaire" onSubmit={creer}>
        <h2>Nouvelle catégorie</h2>
        <Champ libelle="Nom" erreur={erreurNom || (creation.isError ? messageErreur(creation.error) : '')} obligatoire>
          <input value={nom} maxLength={100} onChange={(e) => setNom(e.target.value)} />
        </Champ>
        {creation.isError && !erreurNom && <p className="visuellement-cache" role="alert">{messageErreur(creation.error)}</p>}
        <div className="formulaire-actions">
          <Bouton type="submit" disabled={creation.isPending || !nom.trim()}>
            {creation.isPending ? 'Création…' : 'Créer la catégorie'}
          </Bouton>
        </div>
      </form>

      <nav className="onglets categorie-etats" aria-label="État des catégories">
        {Object.entries(ETATS).map(([cle, texte]) => (
          <button key={cle} type="button" className={`onglet${cle === etat ? ' onglet--actif' : ''}`} aria-pressed={cle === etat} onClick={() => setEtat(cle)}>
            {texte}
          </button>
        ))}
      </nav>

      <EtatRequete requete={categories} chargement="Chargement des catégories…" />
      {categories.data?.length === 0 && <EtatVide>Aucune catégorie dans cette vue.</EtatVide>}
      {categories.data && categories.data.length > 0 && (
        <Tableau titre="Catégories" masquerTitre>
          <thead>
            <tr role="row">
              <th scope="col" role="columnheader">Nom</th>
              <th scope="col" role="columnheader">Origine</th>
              <th scope="col" role="columnheader">État</th>
              <th scope="col" role="columnheader"><span className="visuellement-cache">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {categories.data.map((categorie) => (
              <tr key={categorie.id} role="row" className={categorie.active ? undefined : 'categorie--inactive'}>
                <th scope="row" role="rowheader">{categorie.nom}</th>
                <td role="cell">{categorie.personnalisee ? 'Personnalisée' : 'Par défaut'}</td>
                <td role="cell">{categorie.active ? 'Active' : 'Désactivée'}</td>
                <td role="cell">
                  <div className="categorie__actions">
                    {categorie.personnalisee && (
                      <>
                        <Bouton variante="lien" onClick={() => { modification.reset(); setNomModifie(categorie.nom); setAModifier(categorie) }} aria-label={`Renommer ${categorie.nom}`}>Renommer</Bouton>
                        {categorie.active ? (
                          <Bouton variante="lien" onClick={() => { desactivation.reset(); setADesactiver(categorie) }} aria-label={`Désactiver ${categorie.nom}`}>Désactiver</Bouton>
                        ) : (
                          <Bouton variante="lien" onClick={() => reactivation.mutate(categorie.id)} disabled={reactivation.isPending} aria-label={`Réactiver ${categorie.nom}`}>Réactiver</Bouton>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Tableau>
      )}
      {reactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(reactivation.error)}</p>}

      <ConfirmDialog
        ouvert={aModifier !== null}
        titre="Renommer la catégorie"
        libelleConfirmer="Renommer"
        enCours={modification.isPending}
        onAnnuler={() => setAModifier(null)}
        onConfirmer={() => { if (!modification.isPending) modification.mutate() }}
      >
        <Champ libelle="Nouveau nom" obligatoire erreur={modification.isError ? messageErreur(modification.error) : ''}>
          <input value={nomModifie} maxLength={100} onChange={(e) => setNomModifie(e.target.value)} />
        </Champ>
      </ConfirmDialog>

      <ConfirmDialog
        ouvert={aDesactiver !== null}
        titre={`Désactiver « ${aDesactiver?.nom ?? ''} » ?`}
        libelleConfirmer="Désactiver"
        enCours={desactivation.isPending}
        onAnnuler={() => setADesactiver(null)}
        onConfirmer={() => { if (!desactivation.isPending) desactivation.mutate() }}
      >
        <p>Les opérations existantes garderont cette catégorie. Elle ne sera plus proposée aux nouvelles saisies.</p>
        {desactivation.isError && <p className="bandeau-erreur" role="alert">{messageErreur(desactivation.error)}</p>}
      </ConfirmDialog>
    </section>
  )
}
