import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_RAPPORTS, lireSyntheseAnnuelle, telechargerSyntheseAnnuelle } from '../../services/rapports.js'
import { messageErreur } from '../../utils/libelles.js'
import { moisCourant } from '../../utils/periodes.js'
import SyntheseAnnuelle from './SyntheseAnnuelle.jsx'

export default function PageSyntheseAnnuelle() {
  useTitrePage('Synthèse annuelle')
  const [anneeTexte, setAnneeTexte] = useState(() => moisCourant().slice(0, 4))
  const [exportation, setExportation] = useState({})
  const exportActif = useRef(false)
  const annee = Number(anneeTexte)
  const valide = Number.isInteger(annee) && annee >= 1 && annee <= 9999
  const requete = useQuery({
    queryKey: CLES_RAPPORTS.annuel(annee),
    queryFn: () => lireSyntheseAnnuelle(annee),
    enabled: valide,
  })

  async function exporter(format) {
    if (exportActif.current || !valide || requete.data?.annee !== annee) return
    exportActif.current = true
    setExportation({ format })
    try {
      await telechargerSyntheseAnnuelle(annee, format)
      setExportation({ succes: format })
    } catch (erreur) {
      setExportation({ erreur: messageErreur(erreur) })
    } finally {
      exportActif.current = false
    }
  }

  return (
    <SyntheseAnnuelle
      anneeTexte={anneeTexte}
      valide={valide}
      requete={requete}
      exportation={exportation}
      surAnnee={valeur => {
        if (exportActif.current) return
        setAnneeTexte(valeur)
        setExportation({})
      }}
      surExporter={exporter}
    />
  )
}
