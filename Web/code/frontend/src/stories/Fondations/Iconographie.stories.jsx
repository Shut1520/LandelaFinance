import { ArrowDownLeft, ArrowUpRight, Check, Info, Moon, Plus, Search, Sun, Wallet } from 'lucide-react'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import './iconographie.css'

const icones = [
  [Sun, 'Thème clair', 'Sun'],
  [Moon, 'Thème sombre', 'Moon'],
  [Wallet, 'Comptes', 'Wallet'],
  [Plus, 'Ajouter', 'Plus'],
  [Search, 'Rechercher', 'Search'],
  [ArrowDownLeft, 'Entrée', 'ArrowDownLeft'],
  [ArrowUpRight, 'Sortie', 'ArrowUpRight'],
  [Check, 'Confirmer', 'Check'],
  [Info, 'Information', 'Info'],
]
const tailles = [16, 20, 24]

function Iconographie() {
  return (
    <main className="lf-icones">
      <h1>Iconographie Lucide</h1>
      <p>Trait de 1,75 px · Couleur héritée du texte · Aperçu à taille réelle</p>
      <table>
        <caption>Neuf icônes de référence</caption>
        <thead>
          <tr>
            <th scope="col">Usage</th>
            {tailles.map(n => <th key={n} scope="col">{n} px</th>)}
          </tr>
        </thead>
        <tbody>
          {icones.map(([Icone, usage, nom]) => (
            <tr key={nom}>
              <th scope="row">{usage}<code>{nom}</code></th>
              {tailles.map(n => (
                <td key={n}>
                  <Icone className={n === 20 ? 'lf-icon' : 'lf-icon lf-icon--' + n} aria-hidden="true" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Choisir la taille</h2>
      <p>Utilise 16 px dans un tableau, 20 px dans un champ et 24 px pour la navigation.
        Sur mobile, prévois une cible tactile de 44 px minimum autour du dessin.</p>
      <h2>Nommer l’action</h2>
      <p>Avec un libellé visible, utilise <code>aria-hidden="true"</code> sur l’icône.
        Sans texte visible, donne un nom au bouton, par exemple <code>aria-label="Rechercher"</code>.</p>
    </main>
  )
}

const meta = preview.meta({ component: Iconographie })
export const Catalogue = meta.story({
  play: async ({ canvas }) => {
    const cellules = canvas.getAllByRole('cell')
    await expect(cellules).toHaveLength(27)
    const mesures = cellules.map(cellule => {
      const svg = cellule.querySelector('svg')
      const trait = getComputedStyle(svg.firstElementChild)
      const { width, height } = svg.getBoundingClientRect()
      return [width, height, trait.strokeWidth, trait.vectorEffect, svg.getAttribute('aria-hidden')]
    })
    await expect(mesures).toEqual(icones.flatMap(() =>
      tailles.map(n => [n, n, '1.75px', 'non-scaling-stroke', 'true']),
    ))
  },
})
