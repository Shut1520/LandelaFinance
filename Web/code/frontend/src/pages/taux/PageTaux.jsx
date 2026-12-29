import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { nouvelleCleIdempotence } from '../../services/api.js'
import { CLES } from '../../services/comptes.js'
import { AUTRE_DEVISE, CLES_TAUX, fixerTaux, lireHistoriqueTaux, lireTauxCourant, simulerConversion } from '../../services/taux.js'
import { parametresPeriode, verifierPeriode } from '../../utils/periodes.js'
import Taux from './Taux.jsx'

export default function PageTaux() {
  useTitrePage('Taux de change')
  const client = useQueryClient()
  const courant = useQuery({ queryKey: CLES_TAUX.courant, queryFn: lireTauxCourant })
  const [periode, choisirPeriode] = useState({ periode: 'ANNEE', debut: '', fin: '' })
  const erreurPeriode = verifierPeriode(periode)
  const filtres = erreurPeriode ? null : parametresPeriode(periode)
  const historique = useInfiniteQuery({
    queryKey: CLES_TAUX.historique(filtres),
    queryFn: ({ pageParam }) => lireHistoriqueTaux({ ...filtres, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
    enabled: filtres !== null,
  })
  const cleFixation = useRef(null)
  const fixation = useMutation({
    mutationFn: corps => {
      cleFixation.current ??= nouvelleCleIdempotence()
      return fixerTaux(corps, cleFixation.current)
    },
    onSuccess: taux => {
      cleFixation.current = null
      client.setQueryData(CLES_TAUX.courant, taux)
      client.invalidateQueries({ queryKey: CLES_TAUX.tous })
      client.invalidateQueries({ queryKey: CLES.patrimoine })
    },
  })
  const conversion = useConversion(courant.data)

  return <Taux courant={courant} fixation={fixation} conversion={conversion}
    historique={{ requete: historique, periode, choisirPeriode, erreurPeriode }} />
}

const DELAI_SAISIE_MS = 300

function useConversion(taux) {
  const [source, setSource] = useState('USD')
  const [montant, saisirMontant] = useState(null)
  const [montantPose, poserMontant] = useState(null)

  useEffect(() => {
    if (montant === null) return
    const minuterie = setTimeout(() => poserMontant(montant), DELAI_SAISIE_MS)
    return () => clearTimeout(minuterie)
  }, [montant])

  const concorde = montant !== null && montant === montantPose
  const simulation = useQuery({
    queryKey: [...CLES_TAUX.tous, 'simulation', taux?.id, montantPose, source],
    queryFn: () => simulerConversion({ montant: montantPose, devise_source: source, devise_cible: AUTRE_DEVISE[source] }),
    enabled: Boolean(taux) && concorde,
    retry: false,
  })

  function choisirSource(code) {
    if (code === source) return
    setSource(code)
    saisirMontant(null)
    poserMontant(null)
  }

  return {
    source, choisirSource, saisirMontant,
    resultat: concorde ? simulation.data : undefined,
    erreur: concorde ? simulation.error : null,
    enCalcul: Boolean(taux) && montant !== null && (!concorde || simulation.isFetching),
  }
}
