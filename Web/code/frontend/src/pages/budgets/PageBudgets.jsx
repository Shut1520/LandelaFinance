import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_BUDGETS, cloturerBudget, creerBudget, listerBudgets, lireBudget,
  lireSuiviBudget, modifierBudget,
} from '../../services/budgets.js'
import Budgets from './Budgets.jsx'

export default function PageBudgets() {
  useTitrePage('Budgets')
  const client = useQueryClient()
  const [statut, setStatut] = useState('')
  const [historiqueId, setHistoriqueId] = useState(null)
  const registre = useInfiniteQuery({
    queryKey: CLES_BUDGETS.liste(statut),
    queryFn: ({ pageParam }) => listerBudgets({ statut: statut || undefined, limite: 20, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })
  const liste = registre.data?.pages.flatMap(page => page.elements) ?? []
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'actives', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const suivis = useQueries({
    queries: liste.map(({ id }) => ({
      queryKey: CLES_BUDGETS.suivi(id),
      queryFn: () => lireSuiviBudget(id),
    })),
  })
  const historique = useQuery({
    queryKey: CLES_BUDGETS.detail(historiqueId),
    queryFn: () => lireBudget(historiqueId),
    enabled: historiqueId !== null,
  })
  const rafraichir = () => client.invalidateQueries({ queryKey: CLES_BUDGETS.racine })
  const creation = useMutation({
    mutationFn: ({ corps, cle }) => creerBudget(corps, cle),
    onSuccess: rafraichir,
  })
  const cloture = useMutation({
    mutationFn: cloturerBudget,
    onSuccess: rafraichir,
  })
  const modification = useMutation({
    mutationFn: ({ id, corps }) => modifierBudget(id, corps),
    onSuccess: rafraichir,
  })

  return (
    <Budgets
      liste={liste}
      registre={registre}
      categories={categories}
      statut={statut}
      surFiltre={valeur => {
        setStatut(valeur)
        setHistoriqueId(null)
      }}
      suivis={Object.fromEntries(liste.map(({ id }, index) => [id, suivis[index]]))}
      historiqueId={historiqueId}
      historique={historique}
      surHistorique={(id, ouvert) => setHistoriqueId(actuel => ouvert ? id : actuel === id ? null : actuel)}
      creation={creation}
      modification={modification}
      cloture={cloture}
    />
  )
}
