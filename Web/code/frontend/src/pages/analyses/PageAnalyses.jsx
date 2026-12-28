import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_ANALYSES, lireAnalyseDepenses } from '../../services/analyses.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes.js'
import Analyses from './Analyses.jsx'

export default function PageAnalyses() {
  useTitrePage('Analyses')
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [groupe, setGroupe] = useState('CATEGORIE')
  const [net, setNet] = useState(true)
  const filtres = { ...parametresPeriode(periode), groupe, net }
  const analyse = useQuery({
    queryKey: CLES_ANALYSES.depenses(filtres),
    queryFn: () => lireAnalyseDepenses(filtres),
    enabled: !verifierPeriode(periode),
  })

  return <Analyses
    analyse={analyse} periode={periode} groupe={groupe} net={net}
    surPeriode={setPeriode} surGroupe={setGroupe} surNet={setNet}
  />
}
