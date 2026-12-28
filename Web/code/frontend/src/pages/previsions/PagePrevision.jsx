import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES as CLES_COMPTES, listerComptesPourPrevisions } from '../../services/comptes.js'
import { CLES_CATEGORIES, listerCategories } from '../../services/categories.js'
import {
  CLES_PREVISIONS, creerPrevision, lirePrevision, modifierPrevision,
} from '../../services/previsions.js'
import NouvellePrevision from './NouvellePrevision.jsx'
import ModifierPrevision from './ModifierPrevision.jsx'

/** Écran « créer ou modifier » une prévision (UC-048 / UC-049). */
export default function PagePrevision() {
  const { id } = useParams()
  useTitrePage(id ? 'Modifier la prévision' : 'Nouvelle prévision')
  const client = useQueryClient()
  const naviguer = useNavigate()
  const tentative = useRef(null)
  const comptes = useQuery({
    queryKey: CLES_COMPTES.selectionPrevisions,
    queryFn: listerComptesPourPrevisions,
  })
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, 'liste', 'DEPENSE'],
    queryFn: () => listerCategories({ sens: 'DEPENSE', active: true }),
  })
  const prevision = useQuery({
    queryKey: CLES_PREVISIONS.detail(id),
    queryFn: () => lirePrevision(id),
    enabled: Boolean(id),
  })
  const creation = useMutation({
    mutationFn: ({ corps, cle }) => creerPrevision(corps, cle),
    onSuccess: () => client.invalidateQueries({ queryKey: CLES_PREVISIONS.racine }),
  })

  const modification = useMutation({
    mutationFn: corps => modifierPrevision(id, corps),
    onSuccess: () => client.invalidateQueries({ queryKey: CLES_PREVISIONS.racine }),
  })

  function enregistrer(corps) {
    if (creation.isPending) return
    const signature = JSON.stringify(corps)
    if (signature !== tentative.current?.signature) {
      tentative.current = { signature, cle: nouvelleCleIdempotence() }
    }
    creation.mutate({ corps, cle: tentative.current.cle }, {
      onSuccess: () => {
        tentative.current = null
        naviguer('/previsions')
      },
    })
  }

  if (!id) {
    return <NouvellePrevision categories={categories} comptes={comptes} enregistrement={creation} surEnregistrer={enregistrer} />
  }

  return (
    <ModifierPrevision
      requete={prevision}
      categories={categories}
      comptes={comptes}
      enregistrement={modification}
      surEnregistrer={corps => {
        if (!modification.isPending) modification.mutate(corps, { onSuccess: () => naviguer('/previsions') })
      }}
    />
  )
}
