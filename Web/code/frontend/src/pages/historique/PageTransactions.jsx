import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Transactions, { DialogueAnnulationTransaction } from './Transactions.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import {
  CLES_HISTORIQUE,
  annulerOperation,
  lireDependances,
  listerOperations,
} from '../../services/historique.js'

export default function PageTransactions() {
  useTitrePage('Transactions')
  const [parametres, changerParametres] = useSearchParams()
  const texte = parametres.get('recherche') ?? ''
  const filtre = texte.trim() || undefined
  function setTexte(valeur) {
    const suite = new URLSearchParams(parametres)
    if (valeur) suite.set('recherche', valeur)
    else suite.delete('recherche')
    changerParametres(suite, { replace: true })
  }
  const [aAnnuler, setAAnnuler] = useState(null)
  const client = useQueryClient()

  const operations = useInfiniteQuery({
    queryKey: CLES_HISTORIQUE.liste({ texte: filtre }),
    queryFn: ({ pageParam }) => listerOperations({ texte: filtre, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.curseur_suivant ?? undefined,
  })
  const dependances = useQuery({
    queryKey: ['operations', 'dependances', aAnnuler?.id],
    queryFn: () => lireDependances(aAnnuler.id),
    enabled: aAnnuler !== null,
  })
  const annulation = useMutation({
    mutationFn: (corps) => annulerOperation(aAnnuler.id, corps),
    onSuccess: () => {
      setAAnnuler(null)
      client.invalidateQueries({ queryKey: ['operations'] })
    },
  })

  function ouvrirAnnulation(operation) {
    annulation.reset()
    setAAnnuler(operation)
  }

  return (
    <Transactions texte={texte} onChange={setTexte} operations={operations} onAnnuler={ouvrirAnnulation}>
      {aAnnuler && (
        <DialogueAnnulationTransaction operation={aAnnuler} dependances={dependances}
          annulation={annulation} fermer={() => setAAnnuler(null)} />
      )}
    </Transactions>
  )
}
