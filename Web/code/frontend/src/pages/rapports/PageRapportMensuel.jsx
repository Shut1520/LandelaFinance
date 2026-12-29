import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_RAPPORTS, lireRapportMensuel, telechargerRapportMensuel } from '../../services/rapports.js'
import { messageErreur } from '../../utils/libelles.js'
import { moisCourant } from '../../utils/periodes.js'
import BilanMensuel from './BilanMensuel.jsx'

export default function PageRapportMensuel() {
  useTitrePage('Bilan mensuel')
  const [mois, setMois] = useState(moisCourant)
  const [exportation, setExportation] = useState({})
  const exportActif = useRef(false)
  const valide = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/.test(mois)
  const requete = useQuery({
    queryKey: CLES_RAPPORTS.mensuel(mois),
    queryFn: () => lireRapportMensuel(mois),
    enabled: valide,
  })

  async function exporter(format) {
    if (exportActif.current || !valide || requete.data?.mois !== mois) return
    exportActif.current = true
    setExportation({ format })
    try {
      await telechargerRapportMensuel(mois, format)
      setExportation({ succes: format })
    } catch (erreur) {
      setExportation({ erreur: messageErreur(erreur) })
    } finally {
      exportActif.current = false
    }
  }

  return <BilanMensuel mois={mois} valide={valide} requete={requete} exportation={exportation}
    surMois={valeur => {
      if (exportActif.current) return
      setMois(valeur)
      setExportation({})
    }}
    surExporter={exporter} />
}
