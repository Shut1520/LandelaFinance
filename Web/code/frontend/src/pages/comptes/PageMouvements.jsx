import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES, lireCompte, lireMouvements } from '../../services/comptes.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT, verifierPeriode } from '../../utils/periodes.js'
import MouvementsCompte from './MouvementsCompte.jsx'

/** Relevé d’un compte (CPT-09). */
export default function PageMouvements() {
  const id = Number(useParams().id)
  return <Releve key={id} id={id} />
}

function Releve({ id }) {
  const compte = useQuery({ queryKey: CLES.compte(id), queryFn: () => lireCompte(id) })
  useTitrePage(compte.data ? `Mouvements · ${compte.data.nom}` : 'Mouvements')

  const [devise, choisirDevise] = useState('')
  const [periode, choisirPeriode] = useState(PERIODE_PAR_DEFAUT)
  const erreurPeriode = verifierPeriode(periode)
  const filtres = erreurPeriode ? null : { ...parametresPeriode(periode), devise: devise || undefined }
  const mouvements = useInfiniteQuery({
    queryKey: CLES.mouvements(id, filtres),
    queryFn: ({ pageParam }) => lireMouvements(id, { ...filtres, curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
    enabled: Boolean(compte.data) && filtres !== null,
  })

  return <MouvementsCompte compte={compte} mouvements={mouvements} devise={devise} periode={periode}
    choisirDevise={choisirDevise} choisirPeriode={choisirPeriode} erreurPeriode={erreurPeriode} />
}
