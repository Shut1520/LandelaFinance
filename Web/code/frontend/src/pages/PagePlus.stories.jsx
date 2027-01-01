import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Bouton from '../components/Bouton.jsx'
import MiseEnPage from '../layouts/MiseEnPage.jsx'
import base from '../styles/base.css?inline'
import Theme from '../styles/themes/Theme.jsx'
import PagePlus from './PagePlus.jsx'

function HabitudesExemple() {
  const naviguer = useNavigate()
  return (
    <>
      <h1>Habitudes et comparaison</h1>
      <Bouton variante="secondaire" onClick={() => naviguer(-1)}>Revenir à Plus</Bouton>
    </>
  )
}

const meta = preview.meta({
  component: PagePlus,
  args: { fermerSession: fn() },
  parameters: { viewport: { options: {
    bureau: { name: 'Ordinateur', styles: { width: '1440px', height: '900px' } },
    tablette: { name: 'Tablette', styles: { width: '768px', height: '1024px' } },
    telephone: { name: 'Téléphone', styles: { width: '390px', height: '844px' } },
    compact: { name: 'Téléphone compact', styles: { width: '320px', height: '700px' } },
  } } },
  render: ({ fermerSession }, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <MemoryRouter initialEntries={['/plus']}>
        <style>{base}</style>
        <Routes>
          <Route element={<MiseEnPage deconnexion={null} />}>
            <Route path="/plus" element={<PagePlus deconnexion={
              <Bouton variante="secondaire" onClick={fermerSession}>Se déconnecter</Bouton>
            } />} />
            <Route path="/analyses/habitudes" element={<HabitudesExemple />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Theme>
  ),
})

export const Ordinateur = meta.story({ globals: { viewport: { value: 'bureau' }, apparence: 'light' } })
export const Tablette = meta.story({ globals: { viewport: { value: 'tablette' }, apparence: 'dark' } })
export const Mobile = meta.story({
  globals: { viewport: { value: 'telephone' }, apparence: 'light' },
  play: async ({ canvas }) => {
    const navigation = canvas.getByRole('navigation', { name: 'Autres destinations' })
    await expect([...navigation.querySelectorAll('h2')].map(titre => titre.textContent)).toEqual([
      'Organiser', 'Planifier', 'Comprendre', 'Système',
    ])
    await expect([...navigation.querySelectorAll('a')].map(lien => lien.getAttribute('href'))).toEqual([
      '/a-qualifier', '/doublons', '/categories', '/taux-de-change',
      '/epargne', '/dettes', '/budgets', '/previsions',
      '/alertes', '/analyses', '/analyses/habitudes', '/rapports/mensuel',
      '/sauvegardes', '/parametres', '/tutoriel',
    ])
    await expect(navigation).not.toContainElement(canvas.getByRole('button', { name: 'Se déconnecter' }))
  },
})
export const NavigationClavier = meta.story({
  globals: { viewport: { value: 'compact' }, apparence: 'dark' },
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole('navigation', { name: 'Autres destinations' })
    const habitudes = navigation.querySelector('a[href="/analyses/habitudes"]')
    habitudes.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('heading', { name: 'Habitudes et comparaison' })).toHaveFocus()
    const mobile = canvas.queryByRole('navigation', { name: 'Navigation mobile' })
    if (mobile) await expect(mobile.querySelector('a[href="/plus"]')).toHaveAttribute('aria-current', 'location')
    await userEvent.click(canvas.getByRole('button', { name: 'Revenir à Plus' }))
    await expect(canvas.getByRole('heading', { name: 'Plus' })).toHaveFocus()
    if (mobile) await expect(mobile.querySelector('a[href="/plus"]')).toHaveAttribute('aria-current', 'page')
  },
})
export const Deconnexion = meta.story({
  globals: { viewport: { value: 'compact' }, apparence: 'light' },
  play: async ({ canvas, userEvent, args }) => {
    const bouton = canvas.getByRole('button', { name: 'Se déconnecter' })
    await expect(bouton).toHaveClass('bouton--secondaire')
    await userEvent.click(bouton)
    await expect(args.fermerSession).toHaveBeenCalledTimes(1)
  },
})
