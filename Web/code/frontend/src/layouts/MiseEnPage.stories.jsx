import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import base from '../styles/base.css?inline'
import Carte from '../components/Carte'
import Montant from '../components/Montant'
import MiseEnPage from './MiseEnPage'
import { BARRE_MOBILE, GROUPES_NAVIGATION } from './navigation'

function PageExemple() {
  const { pathname } = useLocation()
  const page = [...GROUPES_NAVIGATION.flatMap(groupe => groupe.liens), ...BARRE_MOBILE].find(item => item.chemin === pathname)
  return (
    <>
      <h1>{page.libelle}</h1>
      {pathname === '/' && (
        <>
          <p>Juin 2026</p>
          <div className="lf-cartes">
            <Carte>
              <h2>Solde de la période</h2>
              <Montant montant="1240.00" devise="USD" taille="grande" />
            </Carte>
            <Carte>
              <h2>Épargne</h2>
              <Montant montant="320.00" devise="USD" taille="grande" />
            </Carte>
          </div>
        </>
      )}
    </>
  )
}

const meta = preview.meta({
  component: MiseEnPage,
  parameters: {
    viewport: {
      options: {
        desktop: { name: 'Ordinateur', styles: { width: '1280px', height: '900px' } },
        tablet: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
        mobile2: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
      },
    },
  },
  render: () => (
    <MemoryRouter>
      <style>{base}</style>
      <Routes>
        <Route element={<MiseEnPage deconnexion={<button className="nav__deconnexion" disabled>Se déconnecter</button>} />}>
          <Route path="*" element={<PageExemple />} />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'desktop' }, apparence: 'light' },
})
export const Tablette = meta.story({
  globals: { viewport: { value: 'tablet' }, apparence: 'dark' },
})
export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile2' }, apparence: 'light' },
})
export const MenuLateral = meta.story({
  name: 'Menu latéral',
  globals: { viewport: { value: 'desktop' }, apparence: 'dark' },
  play: async ({ canvas, userEvent }) => {
    const groupe = canvas.queryByRole('list', { name: 'Système' })
    if (!groupe) return // La barre mobile prend le relais sous 768 px.
    const lien = canvas.getByRole('link', { name: 'Paramètres' })
    lien.focus()
    await userEvent.keyboard('{Enter}')
    await expect(lien).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('heading', { name: 'Paramètres' })).toHaveFocus()
  },
})

export const Navigation = meta.story({
  play: async ({ canvas, userEvent }) => {
    const lien = canvas.getByRole('link', { name: 'Comptes' })
    await userEvent.click(lien)
    await expect(lien).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('heading', { name: 'Comptes' })).toHaveFocus()
  },
})
