import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_SAISIE_AVANCEE, deciderDoublon, listerDoublons } from '../../services/saisie.js'
import Doublons, { DialogueFusionDoublon } from './Doublons.jsx'

const CLE_DOUBLONS = CLES_SAISIE_AVANCEE.doublons()
const clePaire = paire => paire.operation_a.id + '-' + paire.operation_b.id

export default function PageDoublons() {
  useTitrePage('Doublons potentiels')
  const client = useQueryClient()
  const [aFusionner, setAFusionner] = useState(null)
  const [focusApres, setFocusApres] = useState(null)
  const liste = useRef(null)
  const titre = useRef(null)
  const doublons = useQuery({ queryKey: CLE_DOUBLONS, queryFn: listerDoublons })
  const decision = useMutation({
    mutationFn: deciderDoublon,
    onSuccess: async (resultat, corps) => {
      await client.cancelQueries({ queryKey: CLE_DOUBLONS })
      const cle = corps.operation_a_id + '-' + corps.operation_b_id
      const enAttente = client.getQueryData(CLE_DOUBLONS) ?? []
      const annulee = corps.decision === 'FUSIONNEE' ? resultat.operation_b.id : null
      const reste = enAttente.filter(paire => clePaire(paire) !== cle &&
        paire.operation_a.id !== annulee && paire.operation_b.id !== annulee)
      const index = Math.max(0, enAttente.findIndex(paire => clePaire(paire) === cle))
      const suivante = reste[Math.min(index, reste.length - 1)]
      client.setQueryData(CLE_DOUBLONS, reste)
      setAFusionner(null)
      setFocusApres(suivante ? clePaire(suivante) : '')
      client.invalidateQueries({ queryKey: CLE_DOUBLONS })
      if (annulee !== null) {
        for (const cle of ['operations', 'comptes', 'tableau-de-bord', 'analyses', 'rapports', 'budgets', 'sources']) {
          client.invalidateQueries({ queryKey: [cle] })
        }
      }
    },
  })
  useEffect(() => {
    if (focusApres === null) return
    const suivant = focusApres && liste.current?.querySelector('[data-fusion="' + focusApres + '"]')
    const destination = suivant || titre.current
    destination?.focus()
  }, [focusApres])

  function decider(paire, valeur, champs = []) {
    if (decision.isPending) return
    setFocusApres(null)
    decision.mutate({
      operation_a_id: paire.operation_a.id,
      operation_b_id: paire.operation_b.id,
      decision: valeur,
      ...(champs.length > 0 ? { champs_a_reporter: champs } : {}),
    })
  }

  function ouvrir(paire) {
    decision.reset()
    setAFusionner(paire)
    setFocusApres(null)
  }

  function fermer() {
    decision.reset()
    setAFusionner(null)
  }

  const dernier = decision.variables
  const cibleErreur = dernier?.decision === 'LEGITIME' ? dernier.operation_a_id + '-' + dernier.operation_b_id : undefined
  const succes = decision.isSuccess && (dernier.decision === 'FUSIONNEE'
    ? 'Doublon fusionné. L’opération comparée figure comme annulée dans l’historique.'
    : 'Les deux opérations sont conservées.')

  return (
    <Doublons doublons={doublons} decision={decision} cibleErreur={cibleErreur} succes={succes}
      ouvrir={ouvrir} accepter={paire => decider(paire, 'LEGITIME')} listeRef={liste} titreRef={titre}>
      {aFusionner && (
        <DialogueFusionDoublon paire={aFusionner} decision={decision} fermer={fermer}
          fusionner={champs => decider(aFusionner, 'FUSIONNEE', champs)} />
      )}
    </Doublons>
  )
}
