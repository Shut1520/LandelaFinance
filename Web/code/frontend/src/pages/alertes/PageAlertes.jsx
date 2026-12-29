import { useInfiniteQuery, useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_ALERTES, evaluerAlertes, lireEvolutionAlerte, listerAlertes } from '../../services/alertes.js'
import Alertes from './Alertes.jsx'

export default function PageAlertes() {
  useTitrePage('Alertes')
  const client = useQueryClient()
  const [filtres, setFiltres] = useState({ statut: '', niveau: '' })
  const [ouverts, setOuverts] = useState(() => new Set())
  const { statut, niveau } = filtres
  const registre = useInfiniteQuery({
    queryKey: CLES_ALERTES.liste(statut, niveau),
    queryFn: ({ pageParam }) => listerAlertes({
      statut: statut || undefined, niveau: niveau || undefined, limite: 20, curseur: pageParam,
    }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })
  const liste = registre.data?.pages.flatMap(page => page.elements) ?? []
  const alertesOuvertes = liste.filter(({ id }) => ouverts.has(id))
  const evolutions = useQueries({
    queries: alertesOuvertes.map(({ id }) => ({
      queryKey: CLES_ALERTES.evolution(id),
      queryFn: () => lireEvolutionAlerte(id),
    })),
  })
  const evaluation = useMutation({
    mutationFn: evaluerAlertes,
    onSuccess: () => client.invalidateQueries({ queryKey: CLES_ALERTES.racine }),
  })

  return <Alertes
    registre={registre} liste={liste} filtres={filtres}
    surFiltres={valeur => { setFiltres(valeur); setOuverts(new Set()) }}
    historiques={Object.fromEntries(alertesOuvertes.map(({ id }, index) => [id, evolutions[index]]))}
    surHistorique={(id, ouvert) => setOuverts(avant => {
      const suivant = new Set(avant)
      if (ouvert) suivant.add(id)
      else suivant.delete(id)
      return suivant
    })}
    evaluation={evaluation}
    surEvaluer={() => { if (!evaluation.isPending) evaluation.mutate() }}
  />
}
