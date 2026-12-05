import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LimiteErreur from './components/LimiteErreur.jsx'
import MiseEnPage from './layouts/MiseEnPage.jsx'
import GardeSession from './pages/acces/GardeSession.jsx'
import PageEnConstruction from './pages/PageEnConstruction.jsx'
import PagePlus from './pages/PagePlus.jsx'
import PageParametres from './pages/parametres/PageParametres.jsx'
import { creerClientRequetes } from './services/requetes.js'

export function Routage() {
  return (
    <Routes>
      <Route element={<MiseEnPage />}>
        <Route index element={<PageEnConstruction titre="Tableau de bord" />} />
        <Route path="transactions" element={<PageEnConstruction titre="Transactions" />} />
        <Route path="operations/nouvelle" element={<PageEnConstruction titre="Nouvelle opération" />} />
        <Route path="comptes" element={<PageEnConstruction titre="Comptes" />} />
        <Route path="taux-de-change" element={<PageEnConstruction titre="Taux de change" />} />
        <Route path="categories" element={<PageEnConstruction titre="Catégories" />} />
        <Route path="parametres" element={<PageParametres />} />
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
