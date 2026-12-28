import { useEffect, useRef, useState } from 'react'
import Alerte from '../../components/Alerte.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import { formaterDate, messageErreur } from '../../utils/libelles.js'
import CarteBudget from './CarteBudget.jsx'
import { CreationBudget } from './FormulairesBudget.jsx'
import './Budgets.css'

export default function Budgets({
  liste, registre, categories, statut, surFiltre, suivis, historiqueId, historique,
  surHistorique, creation, modification, cloture,
}) {
  const [cible, setCible] = useState(null)
  const filtre = useRef(null)
  const [creationOuverte, setCreationOuverte] = useState(true)

  useEffect(() => {
    if (!cloture.isSuccess || cible) return undefined
    const tache = setTimeout(() => {
      if (document.activeElement === document.body) filtre.current?.focus()
    }, 0)
    return () => clearTimeout(tache)
  }, [cible, cloture.isSuccess])

  return (
    <section className="budgets">
      <header className="entete-page"><h1>Budgets</h1></header>
      <div className="budgets__grille">
        <Carte balise="details" className="budgets__creation" open={creationOuverte} onToggle={e => setCreationOuverte(e.currentTarget.open)}>
          <summary><h2>Nouveau budget</h2></summary>
          <CreationBudget categories={categories} creation={creation} />
        </Carte>

        <section className="budgets__registre" aria-labelledby="titre-suivi-budgets">
          <div className="budgets__entete-registre">
            <h2 id="titre-suivi-budgets">Suivi des budgets</h2>
            <Champ libelle="Filtrer par statut">
              <select ref={filtre} value={statut} onChange={e => surFiltre(e.target.value)}>
                <option value="">Tous les budgets</option>
                <option value="ACTIF">Actifs</option>
                <option value="CLOTURE">Clôturés</option>
              </select>
            </Champ>
          </div>
          {cloture.isSuccess && <p role="status">Budget clôturé.</p>}
          <EtatRequete requete={registre} chargement="Chargement des budgets…" />
          {registre.isRefetchError && (
            <Alerte ton="attention">L’actualisation a échoué. Les derniers budgets chargés restent affichés.</Alerte>
          )}
          {registre.data && liste.length === 0 && <EtatVide>Aucun budget pour ce filtre.</EtatVide>}
          {liste.map(budget => (
            <CarteBudget
              key={budget.id}
              budget={budget}
              suivi={suivis[budget.id]}
              historique={historique}
              historiqueOuvert={historiqueId === budget.id}
              surHistorique={surHistorique}
              surCloture={budget => {
                cloture.reset()
                setCible(budget)
              }}
              categories={categories}
              modification={modification}
              cloture={cloture}
            />
          ))}
          {registre.isFetchNextPageError && <Alerte ton="danger">{messageErreur(registre.error)}</Alerte>}
          {registre.hasNextPage && (
            <Bouton
              variante="secondaire"
              enCours={registre.isFetchingNextPage}
              disabled={registre.isFetching}
              onClick={() => registre.fetchNextPage()}
            >
              Charger plus de budgets
            </Bouton>
          )}
        </section>
      </div>
      <ConfirmDialog
        ouvert={cible !== null}
        titre={cible ? `Clôturer « ${cible.libelle} » ?` : ''}
        libelleConfirmer="Confirmer la clôture"
        libelleAnnuler="Garder le budget actif"
        enCours={cloture.isPending}
        focusSurTitre
        onAnnuler={() => setCible(null)}
        onConfirmer={() => cloture.mutate(cible.id, { onSuccess: () => setCible(null) })}
      >
        {cible && (
          <p>La clôture est possible à partir du {formaterDate(cible.periode_fin)}. Le budget ne pourra plus être modifié et son historique restera consultable.</p>
        )}
        {cloture.isError && <Alerte ton="danger">{messageErreur(cloture.error)}</Alerte>}
      </ConfirmDialog>
    </section>
  )
}
