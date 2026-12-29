import Alerte from './Alerte'
import EtatRequete from './EtatRequete'
import base from '../styles/base.css?inline'
import budgets from '../pages/budgets/Budgets.css?inline'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import Carte from './Carte'
import Badge from './Badge'
import Bouton from './Bouton'
import Montant from './Montant'

const meta = preview.meta({ component: Carte })

export const Comparaison = meta.story({
  render: () => (
    <main className="lf-cartes">
      {['light', 'dark'].map(theme => (
        <Carte key={theme} data-theme={theme}>
          <header>
            <div>
              <h2>Fonds de sécurité</h2>
              <Badge ton="info">En cours</Badge>
            </div>
            <p>62 %</p>
          </header>
          <Montant montant="1240.00" devise="USD" /> sur <Montant montant="2000.00" devise="USD" />
          <progress aria-label="Épargne constituée" value={62} max={100} />
        </Carte>
      ))}
    </main>
  ),
})

export const Synthese = meta.story({
  name: 'Synthèse',
  args: { balise: 'section', 'aria-labelledby': 'titre-solde' },
  render: args => (
    <Carte {...args}>
      <h2 id="titre-solde">Épargne disponible</h2>
      <Montant montant="1240.00" devise="USD" taille="grande" />
    </Carte>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Épargne disponible' })).toBeVisible()
  },
})

export const AvecAction = meta.story({
  args: { onClick: fn() },
  render: ({ onClick, ...args }) => (
    <Carte {...args}>
      <header>
        <h2>Entretien du logement et remplacement des équipements électroménagers</h2>
        <Badge ton="attention">Reportée</Badge>
      </header>
      <Bouton variante="secondaire" onClick={onClick}>Modifier la prévision</Bouton>
    </Carte>
  ),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Modifier la prévision' }))
    await expect(args.onClick).toHaveBeenCalledTimes(1)
  },
})

// Ces styles restent limités à la durée de vie de la story.
function ExempleBudget({ theme }) {
  return (
    <section data-theme={theme} style={{ background: 'var(--papier)', padding: 'var(--lf-space-16)' }}>
      <style>{base + budgets}</style>
      <EtatRequete requete={{ isPending: true }} chargement="Chargement des budgets…" />
      <Carte>
        <h2>Budget de juin</h2>
        <EtatRequete requete={{ isPending: true }} chargement="Calcul du suivi…" />
        <div className="budgets__suivi">
          <p className="legende">87,50 % consommé</p>
        </div>
        <div className="budgets__actions">
          <Alerte ton="danger">Clôture impossible.</Alerte>
        </div>
      </Carte>
    </section>
  )
}

function luminance(rgb) {
  const [r, g, b] = rgb.match(/[0-9.]+/g).map(n => {
    const v = Number(n) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(element) {
  let fond = element
  while (fond && getComputedStyle(fond).backgroundColor === 'rgba(0, 0, 0, 0)') {
    fond = fond.parentElement
  }
  const texte = luminance(getComputedStyle(element).color)
  const surface = luminance(getComputedStyle(fond).backgroundColor)
  return (Math.max(texte, surface) + 0.05) / (Math.min(texte, surface) + 0.05)
}

async function verifierContrastes({ canvas }) {
  const carte = canvas.getByRole('article')
  const surface = getComputedStyle(carte).backgroundColor
  // Vérifier que le thème est chargé, même si le catalogue utilise l'autre thème.
  const theme = carte.closest('[data-theme]').dataset.theme
  await expect(luminance(surface) < 0.5).toBe(theme === 'dark')
  await expect(canvas.getByRole('alert')).toHaveTextContent('Clôture impossible.')
  for (const texte of ['Chargement des budgets…', 'Calcul du suivi…', '87,50 % consommé', 'Clôture impossible.']) {
    await expect(contraste(canvas.getByText(texte)), texte).toBeGreaterThanOrEqual(4.5)
  }
}

export const BudgetClair = meta.story({
  render: () => <ExempleBudget theme="light" />,
  play: verifierContrastes,
})

export const BudgetSombre = meta.story({
  render: () => <ExempleBudget theme="dark" />,
  play: verifierContrastes,
})
