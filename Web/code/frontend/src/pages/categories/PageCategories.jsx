import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import {
  CLES_CATEGORIES, creerCategorie, desactiverCategorie, listerCategories, modifierCategorie, reactiverCategorie,
} from '../../services/categories.js'
import Categories from './Categories.jsx'

export default function PageCategories() {
  useTitrePage('Catégories')
  const client = useQueryClient()
  const [etat, choisirEtat] = useState('actifs')
  const [sens, choisirSens] = useState('DEPENSE')
  const active = etat === 'actifs' ? true : etat === 'desactivees' ? false : undefined
  const categories = useQuery({
    queryKey: [...CLES_CATEGORIES, sens, etat],
    queryFn: () => listerCategories({ sens, active }),
  })

  const rafraichir = () => client.invalidateQueries({ queryKey: CLES_CATEGORIES })
  const creation = useMutation({ mutationFn: creerCategorie, onSuccess: rafraichir })
  const modification = useMutation({
    mutationFn: ({ id, nom }) => modifierCategorie(id, nom),
    onSuccess: rafraichir,
  })
  const desactivation = useMutation({ mutationFn: desactiverCategorie, onSuccess: rafraichir })
  const reactivation = useMutation({ mutationFn: reactiverCategorie, onSuccess: rafraichir })

  return (
    <Categories categories={categories} sens={sens} etat={etat}
      choisirSens={choisirSens} choisirEtat={choisirEtat} creation={creation}
      modification={modification} desactivation={desactivation} reactivation={reactivation} />
  )
}
