import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, listerComptes } from '../../services/comptes.js'
import {
  CLES_DETTES, creerCreance, creerDette, creerTier, listerCreances, listerDettes,
  listerTiers, rembourserCreance, rembourserDette,
} from '../../services/dettes.js'
import Dettes from './Dettes.jsx'

const API = {
  DETTE: { cle: CLES_DETTES.dettes, lister: listerDettes, creer: creerDette, rembourser: rembourserDette },
  CREANCE: { cle: CLES_DETTES.creances, lister: listerCreances, creer: creerCreance, rembourser: rembourserCreance },
}
const CLES_TIERS = [...CLES_DETTES.tiers, 'selection-engagement']

async function lireSelection(lister) {
  const elements = []
  let curseur
  do {
    const page = await lister(curseur)
    elements.push(...page.elements)
    curseur = page.curseur_suivant
  } while (curseur)
  return elements
}

export default function PageDettes() {
  useTitrePage('Dettes et créances')
  const client = useQueryClient()
  const [sens, choisirSens] = useState('DETTE')
  const [statut, choisirStatut] = useState('')
  const mode = API[sens]

  const tiers = useQuery({
    queryKey: CLES_TIERS,
    queryFn: () => lireSelection(curseur => listerTiers({ curseur })),
  })
  const comptes = useQuery({
    queryKey: [...CLES.comptes, 'selection-engagement'],
    queryFn: () => lireSelection(curseur => listerComptes({ etat: 'actifs', curseur })),
  })
  const engagements = useInfiniteQuery({
    queryKey: [...mode.cle(statut), 'registre'],
    queryFn: ({ pageParam }) => mode.lister({ statut: statut || undefined, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })

  function rafraichir(_, variables) {
    const [racine] = API[variables.sens].cle()
    return Promise.all([
      client.invalidateQueries({ queryKey: [racine] }),
      client.invalidateQueries({ queryKey: CLES.comptes }),
      client.invalidateQueries({ queryKey: ['operations'] }),
      client.invalidateQueries({ queryKey: ['tableau-de-bord'] }),
      client.invalidateQueries({ queryKey: ['epargne', 'synthese'] }),
    ])
  }

  const creationTier = useMutation({
    mutationFn: creerTier,
    onSuccess: resultat => {
      client.setQueryData(CLES_TIERS, (avant = []) => [
        ...avant.filter(tier => tier.id !== resultat.id), resultat,
      ])
      client.invalidateQueries({ queryKey: CLES_DETTES.tiers, predicate: requete => requete.queryKey.length === 1 })
    },
  })
  const creation = useMutation({
    mutationFn: ({ sens: type, corps, cle }) => API[type].creer(corps, cle),
    onSuccess: rafraichir,
  })
  const remboursement = useMutation({
    mutationFn: ({ sens: type, id, corps, cle }) => API[type].rembourser(id, corps, cle),
    onSuccess: rafraichir,
  })

  return <Dettes sens={sens} choisirSens={choisirSens} statut={statut} choisirStatut={choisirStatut}
    tiers={tiers} comptes={comptes} engagements={engagements} creationTier={creationTier}
    creation={creation} remboursement={remboursement} />
}
