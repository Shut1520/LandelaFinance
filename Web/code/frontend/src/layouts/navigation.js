import {
  LayoutDashboard, ArrowLeftRight, ListFilter, Copy, Wallet, RefreshCw, Tags, PiggyBank,
  House, Plus, Ellipsis, SlidersHorizontal, HandCoins, ChartPie, CalendarDays, Bell, ChartColumn, FileText, HardDrive, Settings, BookOpen,
} from 'lucide-react'

export const GROUPES_NAVIGATION = [
  {
    titre: 'Vue générale',
    liens: [
      { chemin: '/', libelle: 'Tableau de bord', fin: true, icone: LayoutDashboard },
    ],
  },
  {
    titre: 'Opérations',
    liens: [
      { chemin: '/transactions', libelle: 'Transactions', icone: ArrowLeftRight },
      { chemin: '/a-qualifier', libelle: 'À qualifier', icone: ListFilter },
      { chemin: '/doublons', libelle: 'Doublons', icone: Copy },
    ],
  },
  {
    titre: 'Ressources',
    liens: [
      { chemin: '/comptes', libelle: 'Comptes', icone: Wallet },
      { chemin: '/taux-de-change', libelle: 'Taux de change', icone: RefreshCw },
      { chemin: '/categories', libelle: 'Catégories', icone: Tags },
    ],
  },
  {
    titre: 'Planification',
    liens: [
      { chemin: '/budgets', libelle: 'Budgets', icone: ChartPie },
      { chemin: '/epargne', libelle: 'Épargne', icone: PiggyBank },
      { chemin: '/dettes', libelle: 'Dettes', icone: HandCoins },
      { chemin: '/previsions', libelle: 'Prévisions', icone: CalendarDays },
    ],
  },
  {
    titre: 'Pilotage',
    liens: [
      { chemin: '/analyses', libelle: 'Analyses', icone: ChartColumn },
      { chemin: '/rapports/mensuel', libelle: 'Rapports', icone: FileText },
      { chemin: '/alertes', libelle: 'Alertes', icone: Bell },
    ],
  },
  {
    titre: 'Système',
    liens: [
      { chemin: '/sauvegardes', libelle: 'Sauvegardes', icone: HardDrive },
      { chemin: '/parametres', libelle: 'Paramètres', icone: Settings },
      { chemin: '/tutoriel', libelle: 'Tutoriel', icone: BookOpen },
    ],
  },
]

export const BARRE_MOBILE = [
  { chemin: '/', libelle: 'Accueil', fin: true, icone: House },
  { chemin: '/transactions', libelle: 'Opérations', icone: ArrowLeftRight },
  { chemin: '/operations/nouvelle', libelle: 'Saisir', accent: true, icone: Plus },
  { chemin: '/comptes', libelle: 'Comptes', icone: Wallet },
  { chemin: '/plus', libelle: 'Plus', icone: Ellipsis },
]

const destinationsDirectes = new Set(BARRE_MOBILE.map(lien => lien.chemin))
const liensComplementaires = new Map([
  ...GROUPES_NAVIGATION.flatMap(groupe => groupe.liens),
  { chemin: '/analyses/habitudes', libelle: 'Habitudes et comparaison', icone: SlidersHorizontal },
].filter(lien => !destinationsDirectes.has(lien.chemin))
  .map(lien => [lien.chemin, lien.chemin === '/dettes' ? { ...lien, libelle: 'Dettes et créances' } : lien]))

export const GROUPES_PLUS = [
  { titre: 'Organiser', chemins: ['/a-qualifier', '/doublons', '/categories', '/taux-de-change'] },
  { titre: 'Planifier', chemins: ['/epargne', '/dettes', '/budgets', '/previsions'] },
  { titre: 'Comprendre', chemins: ['/alertes', '/analyses', '/analyses/habitudes', '/rapports/mensuel'] },
  { titre: 'Système', chemins: ['/sauvegardes', '/parametres', '/tutoriel'] },
].map(({ titre, chemins }) => ({
  titre,
  liens: chemins.map(chemin => liensComplementaires.get(chemin)).filter(Boolean),
}))
