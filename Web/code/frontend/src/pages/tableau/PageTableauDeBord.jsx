import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import TableauDeBord from './TableauDeBord.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_TABLEAU, lireEvolution, lireRepartition, lireTableau } from '../../services/tableau.js'
import { parametresPeriode, verifierPeriode } from '../../utils/periodes.js'

export default function PageTableauDeBord() {
  useTitrePage('Tableau de bord')
  const [periode, setPeriode] = useState({ periode: '', debut: '', fin: '' })
  const filtres = parametresPeriode(periode)
  const actif = !verifierPeriode(periode)
  const filtresComplets = actif ? filtres : null

  const synthese = useQuery({
    queryKey: CLES_TABLEAU.synthese(filtresComplets),
    queryFn: () => lireTableau(filtresComplets || {}),
    enabled: actif,
  })
  const repartition = useQuery({
    queryKey: CLES_TABLEAU.repartition(filtresComplets),
    queryFn: () => lireRepartition(filtresComplets || {}),
    enabled: actif,
  })
  const evolution = useQuery({
    queryKey: CLES_TABLEAU.evolution(filtresComplets),
    queryFn: () => lireEvolution({ ...(filtresComplets || {}), pas: 'MOIS' }),
    enabled: actif,
  })

  return (
    <TableauDeBord periode={periode} onChange={setPeriode}
      synthese={synthese} repartition={repartition} evolution={evolution} />
  )
}
