import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { listerCategories } from '../../services/categories.js'
import { listerComptes } from '../../services/comptes.js'
import { CLES_DETTES, listerCreances, listerDettes, listerTiers } from '../../services/dettes.js'
import { listerOperations } from '../../services/historique.js'
import { CLES_SAISIE_AVANCEE, listerAQualifier, qualifierOperation } from '../../services/saisie.js'
import AQualifier from './AQualifier.jsx'
import DialogueQualification from './DialogueQualification.jsx'

const CLE_ATTENTE = CLES_SAISIE_AVANCEE.aQualifier()

export default function PageAQualifier() {
  useTitrePage('À qualifier')
  const client = useQueryClient()
  const [operation, choisirOperation] = useState(null)
  const [type, choisirType] = useState('REVENU')
  const [focusApres, setFocusApres] = useState(null)
  const titre = useRef(null)
  const liste = useRef(null)

  const comptes = useQuery({
    queryKey: ['comptes', 'liste', 'actifs'],
    queryFn: () => listerComptes({ etat: 'actifs' }),
  })
  const categories = useQuery({
    queryKey: ['categories', type, 'actives'],
    queryFn: () => listerCategories({ sens: type, active: true }),
    enabled: Boolean(operation) && (type === 'REVENU' || type === 'DEPENSE'),
  })
  const tiers = useQuery({
    queryKey: CLES_DETTES.tiers,
    queryFn: () => listerTiers({ limite: 200 }),
    enabled: Boolean(operation) && type === 'ENGAGEMENT_INITIAL',
  })
  const creance = operation?.sens === 'ENTREE'
  const engagements = useQuery({
    queryKey: creance ? CLES_DETTES.creances('EN_COURS') : CLES_DETTES.dettes('EN_COURS'),
    queryFn: () => (creance ? listerCreances : listerDettes)({ statut: 'EN_COURS', limite: 200 }),
    enabled: Boolean(operation) && type === 'REMBOURSEMENT_ENGAGEMENT',
  })
  const depenses = useQuery({
    queryKey: ['operations', 'qualification-depenses'],
    queryFn: () => listerOperations({ type_operation: 'DEPENSE', statut: 'ACTIVE', limite: 200 }),
    enabled: Boolean(operation) && type === 'REMBOURSEMENT_DEPENSE',
  })
  const enAttente = useInfiniteQuery({
    queryKey: CLE_ATTENTE,
    queryFn: ({ pageParam }) => listerAQualifier({ curseur: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: page => page.curseur_suivant ?? undefined,
  })
  const nomCompte = id => comptes.data?.elements.find(compte => compte.id === id)?.nom ?? 'Compte n° ' + id

  const qualification = useMutation({
    mutationFn: corps => qualifierOperation(operation.id, corps),
    onSuccess: async () => {
      await client.cancelQueries({ queryKey: CLE_ATTENTE })
      const lignes = client.getQueryData(CLE_ATTENTE)?.pages.flatMap(page => page.elements) ?? []
      const index = lignes.findIndex(ligne => ligne.id === operation.id)
      const suivante = lignes[index + 1] ?? lignes[index - 1]
      client.setQueryData(CLE_ATTENTE, ancien => ancien && ({
        ...ancien,
        pages: ancien.pages.map(page => ({
          ...page,
          elements: page.elements.filter(ligne => ligne.id !== operation.id),
        })),
      }))
      choisirOperation(null)
      setFocusApres(suivante?.id ?? 0)
      for (const cle of ['operations', 'comptes', 'tableau-de-bord', 'rapports', 'analyses', 'dettes', 'creances', 'budgets', 'sources']) {
        client.invalidateQueries({ queryKey: [cle] })
      }
    },
  })

  useEffect(() => {
    if (focusApres === null) return
    const cible = focusApres && liste.current?.querySelector('[data-qualifier="' + focusApres + '"]')
    const destination = cible || titre.current
    destination?.focus()
  }, [focusApres])

  function ouvrir(ligne) {
    qualification.reset()
    setFocusApres(null)
    choisirType(ligne.sens === 'SORTIE' ? 'DEPENSE' : 'REVENU')
    choisirOperation(ligne)
  }

  return (
    <AQualifier enAttente={enAttente} nomCompte={nomCompte} ouvrir={ouvrir}
      listeRef={liste} titreRef={titre} succes={qualification.isSuccess}>
      {operation && (
        <DialogueQualification operation={operation} type={type} nomCompte={nomCompte}
          ressources={{ comptes, categories, tiers, engagements, depenses }} mutation={qualification}
          changerType={suivant => { qualification.reset(); choisirType(suivant) }}
          fermer={() => choisirOperation(null)} />
      )}
    </AQualifier>
  )
}
