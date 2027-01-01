import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import MiseEnPage from '../../layouts/MiseEnPage.jsx'
import base from '../../styles/base.css?inline'
import Theme from '../../styles/themes/Theme.jsx'
import PagePlus from '../PagePlus.jsx'
import PageTutoriel from './PageTutoriel.jsx'

const meta = preview.meta({
  component: PageTutoriel,
  args: { entree: '/tutoriel' },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    mobile: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
  } } },
  render: ({ entree }, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <MemoryRouter initialEntries={[entree]}>
        <style>{base}</style>
        <Routes>
          <Route element={<MiseEnPage deconnexion={null} />}>
            <Route path="/plus" element={<PagePlus deconnexion={null} />} />
            <Route path="/tutoriel" element={<PageTutoriel />} />
            <Route path="/budgets" element={<h1>Mes budgets</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Theme>
  ),
})

export const Ordinateur = meta.story({
  globals: { viewport: { value: 'bureau' }, apparence: 'light' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('navigation', { name: 'Navigation principale' })
      .querySelector('a[href="/tutoriel"]')).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('navigation', { name: 'Sommaire' })).toBeVisible()
    const chapitre = canvas.getByRole('link', { name: 'Créer et suivre un budget' })
    await expect(chapitre).toHaveAttribute('href', '#budgets')
    await expect(canvas.getByRole('heading', { name: 'Créer et suivre un budget' })).toHaveAttribute('id', 'budgets')
  },
})

export const Mobile = meta.story({
  args: { entree: '/plus' },
  globals: { viewport: { value: 'mobile' }, apparence: 'dark' },
  play: async ({ canvas, userEvent }) => {
    const menu = canvas.getByRole('navigation', { name: 'Autres destinations' })
    await userEvent.click(menu.querySelector('a[href="/tutoriel"]'))
    await expect(canvas.getByRole('heading', { name: 'Tutoriel', level: 1 })).toHaveFocus()
    await userEvent.click(canvas.getByRole('link', { name: 'Ouvrir les budgets' }))
    await expect(canvas.getByRole('heading', { name: 'Mes budgets' })).toHaveFocus()
  },
})
