import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import {
  ajouterDevise, CLES, designerEpargne, lireCompte, lireDevises, modifierCompte, reactiverCompte,
} from '../../services/comptes.js'
import ModifierCompte from './ModifierCompte.jsx'

/** Modifier un compte (CPT-04), sa qualité d’épargne (CPT-08) et lui ajouter une devise (CPT-05). */
export default function PageModifierCompte() {
  const id = Number(useParams().id)
  return <DonneesCompte key={id} id={id} />
}

function DonneesCompte({ id }) {
  useTitrePage('Modifier le compte')
  const client = useQueryClient()
  const cleAjout = useRef(null)
  const cleCompte = CLES.compte(id)
  const compte = useQuery({ queryKey: cleCompte, queryFn: () => lireCompte(id) })
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises, enabled: compte.data?.actif === true })

  function rafraichir(enregistre) {
    client.setQueryData(cleCompte, enregistre)
    client.invalidateQueries({ queryKey: CLES.comptes })
  }

  const modification = useMutation({ mutationFn: valeurs => modifierCompte(id, valeurs), onSuccess: rafraichir })
  const designation = useMutation({ mutationFn: valeur => designerEpargne(id, valeur), onSuccess: rafraichir })
  const reactivation = useMutation({ mutationFn: () => reactiverCompte(id), onSuccess: rafraichir })
  const ajout = useMutation({
    mutationFn: valeurs => {
      cleAjout.current ??= nouvelleCleIdempotence()
      return ajouterDevise(id, valeurs, cleAjout.current)
    },
    onSuccess: ligne => {
      cleAjout.current = null
      client.setQueryData(cleCompte, actuel => {
        if (!actuel || actuel.devises.some(d => d.devise === ligne.devise)) return actuel
        return { ...actuel, devises: [...actuel.devises, ligne] }
      })
      client.invalidateQueries({ queryKey: CLES.comptes })
    },
  })

  return <ModifierCompte compte={compte} devises={devises} modification={modification}
    designation={designation} ajout={ajout} reactivation={reactivation} />
}
