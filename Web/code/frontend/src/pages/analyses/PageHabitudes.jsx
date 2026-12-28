import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_ANALYSES, lireAnalyseHabitudes, lireComparaison } from '../../services/analyses.js'
import { bornesDuMois, bornesDuMoisPrecedent, verifierPeriode } from '../../utils/periodes.js'
import Habitudes from './Habitudes.jsx'

export default function PageHabitudes() {
  useTitrePage('Habitudes et comparaison')
  const [filtresAppliques, setFiltresAppliques] = useState({})
  const [periodeA, setPeriodeA] = useState(() => bornesDuMoisPrecedent(''))
  const [periodeB, setPeriodeB] = useState(() => bornesDuMois(''))
  const [groupe, setGroupe] = useState('CATEGORIE')
  const habitudes = useQuery({
    queryKey: CLES_ANALYSES.habitudes(filtresAppliques),
    queryFn: () => lireAnalyseHabitudes(filtresAppliques),
  })
  const filtresComparaison = {
    debut_a: periodeA.debut, fin_a: periodeA.fin,
    debut_b: periodeB.debut, fin_b: periodeB.fin, groupe,
  }
  const comparaison = useQuery({
    queryKey: CLES_ANALYSES.comparaison(filtresComparaison),
    queryFn: () => lireComparaison(filtresComparaison),
    enabled: !verifierPeriode({ ...periodeA, periode: 'PERSONNALISEE' })
      && !verifierPeriode({ ...periodeB, periode: 'PERSONNALISEE' }),
  })

  return <Habitudes
    habitudes={{ requete: habitudes, filtresAppliques, surAppliquer: setFiltresAppliques }}
    comparaison={{
      requete: comparaison, periodeA, periodeB, groupe,
      surPeriodeA: setPeriodeA, surPeriodeB: setPeriodeB, surGroupe: setGroupe,
    }}
  />
}
