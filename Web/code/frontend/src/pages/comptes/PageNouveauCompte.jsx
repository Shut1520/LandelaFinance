import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES, creerCompte, lireDevises } from '../../services/comptes.js'
import NouveauCompte from './NouveauCompte.jsx'

/** Nouveau compte multi-devises (CPT-02, DEV-01). */
export default function PageNouveauCompte() {
  useTitrePage('Nouveau compte')
  const client = useQueryClient()
  const naviguer = useNavigate()
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises })
  // Une clé par formulaire permet de relancer la même création après une coupure (AR-14).
  const [cle] = useState(nouvelleCleIdempotence)
  const creation = useMutation({
    mutationFn: valeurs => creerCompte(valeurs, cle),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: CLES.comptes })
      naviguer('/comptes')
    },
  })
  return <NouveauCompte devises={devises} creation={creation} />
}
