import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LimiteErreur from './components/LimiteErreur.jsx'
import MiseEnPage from './layouts/MiseEnPage.jsx'
import GardeSession from './pages/acces/GardeSession.jsx'
import PageComptes from './pages/comptes/PageComptes.jsx'
import PageModifierCompte from './pages/comptes/PageModifierCompte.jsx'
import PageMouvements from './pages/comptes/PageMouvements.jsx'
import PageNouveauCompte from './pages/comptes/PageNouveauCompte.jsx'
import PagePlus from './pages/PagePlus.jsx'
import PageParametres from './pages/parametres/PageParametres.jsx'
import PageTaux from './pages/taux/PageTaux.jsx'
import PageCategories from './pages/categories/PageCategories.jsx'
import PageNouvelleOperation from './pages/operations/PageNouvelleOperation.jsx'
import PageTransactions from './pages/historique/PageTransactions.jsx'
import PageDetailOperation from './pages/historique/PageDetailOperation.jsx'
import PageTableauDeBord from './pages/tableau/PageTableauDeBord.jsx'
import PageEpargne from './pages/epargne/PageEpargne.jsx'
import PageDettes from './pages/dettes/PageDettes.jsx'
import PageBudgets from './pages/budgets/PageBudgets.jsx'
import PageAlertes from './pages/alertes/PageAlertes.jsx'
import PageAnalyses from './pages/analyses/PageAnalyses.jsx'
import PageHabitudes from './pages/analyses/PageHabitudes.jsx'
import PageRapportMensuel from './pages/rapports/PageRapportMensuel.jsx'
import PageSyntheseAnnuelle from './pages/rapports/PageSyntheseAnnuelle.jsx'
import PageSauvegardes from './pages/sauvegardes/PageSauvegardes.jsx'
import PageAQualifier from './pages/aqualifier/PageAQualifier.jsx'
import PageDoublons from './pages/doublons/PageDoublons.jsx'
import PagePrevisions from './pages/previsions/PagePrevisions.jsx'
import PagePrevision from './pages/previsions/PagePrevision.jsx'
import PageTutoriel from './pages/tutoriel/PageTutoriel.jsx'
import { creerClientRequetes } from './services/requetes.js'

export function Routage() {
  return (
    <Routes>
      <Route element={<MiseEnPage />}>
        <Route index element={<PageTableauDeBord />} />
        <Route path="transactions" element={<PageTransactions />} />
        <Route path="transactions/:id" element={<PageDetailOperation />} />
        <Route path="a-qualifier" element={<PageAQualifier />} />
        <Route path="doublons" element={<PageDoublons />} />
        <Route path="operations/nouvelle" element={<PageNouvelleOperation />} />
        <Route path="comptes" element={<PageComptes />} />
        <Route path="comptes/nouveau" element={<PageNouveauCompte />} />
        <Route path="comptes/:id/modifier" element={<PageModifierCompte />} />
        <Route path="comptes/:id/mouvements" element={<PageMouvements />} />
        <Route path="taux-de-change" element={<PageTaux />} />
        <Route path="categories" element={<PageCategories />} />
        <Route path="epargne" element={<PageEpargne />} />
        <Route path="dettes" element={<PageDettes />} />
        <Route path="budgets" element={<PageBudgets />} />
        <Route path="previsions" element={<PagePrevisions />} />
        <Route path="previsions/nouvelle" element={<PagePrevision />} />
        <Route path="previsions/:id/modifier" element={<PagePrevision />} />
        <Route path="alertes" element={<PageAlertes />} />
        <Route path="analyses" element={<PageAnalyses />} />
        <Route path="analyses/habitudes" element={<PageHabitudes />} />
        <Route path="rapports" element={<Navigate to="/rapports/mensuel" replace />} />
        <Route path="rapports/mensuel" element={<PageRapportMensuel />} />
        <Route path="rapports/annuel" element={<PageSyntheseAnnuelle />} />
        <Route path="sauvegardes" element={<PageSauvegardes />} />
        <Route path="parametres" element={<PageParametres />} />
        <Route path="tutoriel" element={<PageTutoriel />} />
        <Route path="plus" element={<PagePlus />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  const [clientRequetes] = useState(creerClientRequetes)
  return (
    <QueryClientProvider client={clientRequetes}>
      <BrowserRouter>
        <LimiteErreur>
          <GardeSession>
            <Routage />
          </GardeSession>
        </LimiteErreur>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
