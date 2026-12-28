import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES as CLES_COMPTES, listerComptes } from '../../services/comptes.js'
import {
  abandonnerObjectif, contribuerObjectif, creerObjectif, CLES_EPARGNE,
  listerObjectifs, lireSyntheseEpargne, modifierObjectif, retirerEpargne,
} from '../../services/epargne.js'
import Epargne from './Epargne.jsx'

const ECRITURES = {
  CONTRIBUTION: contribuerObjectif,
  RETRAIT: retirerEpargne,
  MODIFICATION: modifierObjectif,
  ABANDON: abandonnerObjectif,
}

async function lireComptesActifs() {
  const comptes = []
  let curseur
  do {
    const page = await listerComptes({ etat: 'actifs', curseur })
    comptes.push(...page.elements)
    curseur = page.curseur_suivant
  } while (curseur)
  return comptes
}

export default function PageEpargne() {
  useTitrePage('Épargne')
  const client = useQueryClient()
  const [statut, choisirStatut] = useState('')
  const comptes = useQuery({
    queryKey: [...CLES_COMPTES.comptes, 'selection-epargne'],
    queryFn: lireComptesActifs,
  })
  const synthese = useQuery({ queryKey: CLES_EPARGNE.synthese, queryFn: lireSyntheseEpargne })
  const objectifs = useInfiniteQuery({
    queryKey: CLES_EPARGNE.objectifs(statut),
    queryFn: ({ pageParam }) => listerObjectifs({ statut: statut || undefined, curseur: pageParam, limite: 100 }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })

  const rafraichir = () => Promise.all([
    client.invalidateQueries({ queryKey: CLES_EPARGNE.racine }),
    client.invalidateQueries({ queryKey: CLES_COMPTES.comptes }),
    client.invalidateQueries({ queryKey: ['tableau-de-bord'] }),
  ])
  const creation = useMutation({
    mutationFn: ({ corps, cle }) => creerObjectif(corps, cle),
    onSuccess: rafraichir,
  })
  const action = useMutation({
    mutationFn: ({ type, id, corps, cle }) => ECRITURES[type](id, corps, cle),
    onSuccess: rafraichir,
  })

  return <Epargne comptes={comptes} synthese={synthese} objectifs={objectifs}
    statut={statut} choisirStatut={choisirStatut} creation={creation} action={action} />
}
