import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, desactiverCompte, lireDevises, lirePatrimoine, listerComptes, reactiverCompte } from '../../services/comptes.js'
import Comptes, { DialogueDesactivationCompte } from './Comptes.jsx'

export default function PageComptes() {
  useTitrePage('Comptes')
  const [parametres, setParametres] = useSearchParams()
  const filtre = parametres.get('etat')
  const etat = filtre === 'desactives' || filtre === 'tous' ? filtre : 'actifs'
  const client = useQueryClient()
  const filtresRef = useRef(null)
  const [aDesactiver, setADesactiver] = useState(null)
  const comptes = useInfiniteQuery({
    queryKey: CLES.listePaginee(etat),
    queryFn: ({ pageParam }) => listerComptes({ etat, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })
  const patrimoine = useQuery({ queryKey: CLES.patrimoine, queryFn: lirePatrimoine })
  const devises = useQuery({ queryKey: CLES.devises, queryFn: lireDevises })

  async function rafraichir() {
    await client.invalidateQueries({ queryKey: CLES.comptes })
    if (document.activeElement === document.body) {
      filtresRef.current?.querySelector('[aria-pressed="true"]')?.focus()
    }
  }

  const desactivation = useMutation({
    mutationFn: motif => desactiverCompte(aDesactiver.id, motif),
    onSuccess: () => {
      setADesactiver(null)
      return rafraichir()
    },
  })
  const reactivation = useMutation({ mutationFn: reactiverCompte, onSuccess: rafraichir })
  const actions = {
    ouvrirDesactivation: compte => {
      desactivation.reset()
      setADesactiver(compte)
    },
    reactiver: reactivation.mutate,
    etatEnCours: desactivation.isPending || reactivation.isPending,
  }

  function choisirEtat(cle) {
    if (!reactivation.isPending) reactivation.reset()
    const suivants = new URLSearchParams(parametres)
    if (cle === 'actifs') suivants.delete('etat')
    else suivants.set('etat', cle)
    setParametres(suivants, { replace: true })
  }

  return (
    <Comptes comptes={comptes} patrimoine={patrimoine} devises={devises} etat={etat}
      choisirEtat={choisirEtat} filtresRef={filtresRef} actions={actions} reactivation={reactivation}>
      {aDesactiver && <DialogueDesactivationCompte compte={aDesactiver} mutation={desactivation}
        fermer={() => setADesactiver(null)} />}
    </Comptes>
  )
}
