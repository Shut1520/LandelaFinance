import Theme from '../styles/themes/Theme'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import base from '../styles/base.css?inline'
import Carte from '../components/Carte'
import Montant from '../components/Montant'
import PagePlus from '../pages/PagePlus'
import MiseEnPage from './MiseEnPage'
import { BARRE_MOBILE, GROUPES_NAVIGATION, GROUPES_PLUS } from './navigation'

function PageExemple() {
  const { pathname } = useLocation()
  const page = [...GROUPES_NAVIGATION.flatMap(groupe => groupe.liens), ...BARRE_MOBILE, ...GROUPES_PLUS.flatMap(groupe => groupe.liens)].find(item => item.chemin === pathname)
  return (
    <>
      <h1>{pathname === '/operations/nouvelle' ? 'Nouvelle opération' : (page?.libelle ?? 'Synthèse annuelle')}</h1>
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
  render: ({ adresse }, { globals }) => (
    <Theme persistant={false} key={globals.apparence} initial={globals.apparence}>
      <MemoryRouter initialEntries={[adresse ?? '/']}>
        <style>{base}</style>
        <Routes>
          <Route element={<MiseEnPage deconnexion={<button className="nav__deconnexion" disabled>Se déconnecter</button>} />}>
            <Route path="/plus" element={<PagePlus deconnexion={<button className="bouton bouton--secondaire" disabled>Se déconnecter</button>} />} />
            <Route path="*" element={<PageExemple />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Theme>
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

export const ActionsGlobales = meta.story({
  play: async ({ canvas, userEvent }) => {
    const theme = canvas.getByRole('combobox', { name: 'Thème' })
    await userEvent.selectOptions(theme, 'dark')
    await expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await userEvent.click(canvas.getByRole('link', { name: 'Centre des alertes' }))
    await expect(canvas.getByRole('heading', { name: 'Alertes' })).toHaveFocus()
    await expect(theme).toHaveValue('dark')
  },
})

export const NouvelleOperation = meta.story({
  name: 'Nouvelle opération',
  play: async ({ canvas, userEvent }) => {
    const action = canvas.queryByRole('link', { name: 'Nouvelle opération' }) ??
      canvas.getByRole('link', { name: /Saisir/ })
    await userEvent.click(action)
    await expect(canvas.getByRole('heading', { name: 'Nouvelle opération' })).toHaveFocus()
    await expect(canvas.queryByRole('link', { name: 'Nouvelle opération' })).not.toBeInTheDocument()
  },
})

export const EnteteApresNavigation = meta.story({
  name: 'En-tête après navigation',
  globals: { viewport: { value: 'mobile2' }, apparence: 'light' },
  decorators: [Story => (
    <>
      <style>{'.mise-en-page { min-height: calc(100vh + 16rem); }'}</style>
      <Story />
    </>
  )],
  play: async ({ canvas, userEvent }) => {
    const entete = canvas.getByRole('banner')
    const vue = entete.ownerDocument.defaultView
    const mobile = canvas.queryByRole('navigation', { name: 'Navigation mobile' })
    const destination = mobile
      ? canvas.getByRole('link', { name: 'Opérations', exact: true })
      : canvas.getByRole('link', { name: 'Transactions' })

    vue.scrollTo({ top: 160, behavior: 'instant' })
    await expect(entete.getBoundingClientRect().bottom).toBeLessThanOrEqual(0)

    await userEvent.click(destination)
    await expect(canvas.getByRole('heading', { name: 'Transactions', level: 1 })).toHaveFocus()
    await expect(vue.scrollY).toBe(0)
    await expect(entete.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
  },
})

export const MenuPlus = meta.story({
  name: 'Menu Plus',
  args: { adresse: '/plus' },
  globals: { viewport: { value: 'mobile2' }, apparence: 'dark' },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: 'Plus' })).toBeVisible()
    const navigation = canvas.getByRole('navigation', { name: 'Autres destinations' })
    await expect(navigation.querySelector('a[href="/tutoriel"]')).toBeVisible()
    const habitudes = canvas.getByRole('link', { name: 'Habitudes et comparaison' })
    await userEvent.click(habitudes)
    await expect(canvas.getByRole('heading', { name: 'Habitudes et comparaison' })).toHaveFocus()
    const mobile = canvas.queryByRole('navigation', { name: 'Navigation mobile' })
    if (mobile) await expect(mobile.querySelector('a[href="/plus"]')).toHaveAttribute('aria-current', 'location')
  },
})

export const SyntheseAnnuelle = meta.story({
  name: 'Synthèse annuelle',
  args: { adresse: '/rapports/annuel' },
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas, userEvent }) => {
    const menu = canvas.queryByRole('navigation', { name: 'Navigation principale' })
    if (menu) {
      await expect(menu.querySelector('[aria-current="location"]')).toHaveTextContent('Rapports')
    }

    const eviter = canvas.getByRole('link', { name: 'Aller au contenu' })
    await userEvent.tab()
    await expect(eviter).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('main')).toHaveFocus()
  },
})
