import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_PREVISIONS, annulerPrevision, listerPrevisions, occurrencesPrevisions,
  realiserPrevision, reprendrePrevision, reporterPrevision, suspendrePrevision,
} from '../../services/previsions.js'
import Previsions from './Previsions.jsx'

const ACTIONS = {
  paiement: realiserPrevision,
  report: reporterPrevision,
  annulation: annulerPrevision,
  suspension: suspendrePrevision,
  reprise: reprendrePrevision,
}

async function listerComptesDisponibles() {
  const comptes = []
  let curseur
  do {
    const page = await listerComptes({ etat: 'actifs', curseur })
    comptes.push(...page.elements)
    curseur = page.curseur_suivant
  } while (curseur)
  return comptes
}

export default function PagePrevisions() {
  useTitrePage('Prévisions')
  const client = useQueryClient()
  const [filtres, setFiltres] = useState({ etat: '', du: '', au: '' })
  const [fenetre, setFenetre] = useState(null)
  const { etat, du, au } = filtres
  const plageInvalide = Boolean(du && au && au < du)
  const registre = useInfiniteQuery({
    queryKey: CLES_PREVISIONS.liste(etat, du, au),
    queryFn: ({ pageParam }) => listerPrevisions({
      etat: etat || undefined, du: du || undefined, au: au || undefined, limite: 20, curseur: pageParam,
    }),
    enabled: !plageInvalide,
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })
  const comptes = useQuery({
    queryKey: [...CLES_COMPTES.comptes, 'selection-previsions'],
    queryFn: listerComptesDisponibles,
  })
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const occurrences = useQuery({
    queryKey: CLES_PREVISIONS.occurrences(fenetre?.du, fenetre?.au),
    queryFn: async () => {
      const echeances = await occurrencesPrevisions(fenetre.du, fenetre.au)
      void client.invalidateQueries({ queryKey: CLES_PREVISIONS.listes })
      return echeances
    },
    enabled: fenetre !== null,
    refetchOnWindowFocus: false,
  })
  const action = useMutation({
    mutationFn: ({ type, id, corps, cle }) => ACTIONS[type](id, corps, cle),
    onSuccess: (_, { type }) => {
      const cles = [CLES_PREVISIONS.racine]
      if (type === 'paiement') {
        cles.push(CLES_COMPTES.comptes, ['operations'], ['sources'], ['tableau-de-bord'], ['budgets'])
      }
      return Promise.all(cles.map(queryKey => client.invalidateQueries({ queryKey })))
    },
  })

  return (
    <Previsions
      registre={registre}
      filtres={filtres}
      surFiltres={setFiltres}
      plageInvalide={plageInvalide}
      comptes={comptes}
      categories={categories.data ?? []}
      occurrences={occurrences}
      fenetre={fenetre}
      surFenetre={nouvelle => {
        if (nouvelle.du === fenetre?.du && nouvelle.au === fenetre.au) {
          void occurrences.refetch()
        } else {
          setFenetre(nouvelle)
        }
      }}
      action={action}
    />
  )
}
