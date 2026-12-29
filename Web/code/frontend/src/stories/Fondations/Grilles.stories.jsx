import { useLayoutEffect, useState } from 'react'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import '../../styles/tokens/index.css'
import './grilles.css'

const formats = [
  ['Mobile', 390, 4, 16, 16],
  ['Tablette', 768, 8, 24, 16],
  ['Ordinateur', 1440, 12, 32, 24],
]

function Grilles({ theme }) {
  const [largeur, mesurer] = useState(window.innerWidth)
  useLayoutEffect(() => {
    const actualiser = () => mesurer(window.innerWidth)
    window.addEventListener('resize', actualiser)
    return () => window.removeEventListener('resize', actualiser)
  }, [])
  const actif = largeur >= 1024 ? 12 : largeur >= 768 ? 8 : 4
  return (
    <main className="lf-grilles" data-theme={theme}>
      <header>
        <h1>Grilles responsives</h1>
        <p>Redimensionne l’aperçu pour franchir les seuils de 768 et 1 024 px.</p>
        <strong>{largeur} px · {actif} colonnes</strong>
      </header>
      <div className="lf-grid" data-testid="grille" aria-hidden="true">
        {Array.from({ length: actif }, (_, i) => <span key={i}>{i + 1}</span>)}
      </div>
      <section>
        <h2>Formats de référence</h2>
        {formats.map(([nom, taille, nombre, marge, gouttiere]) => (
          <article key={nom} aria-current={nombre === actif ? 'true' : undefined}>
            <h3>{nom} · {taille} px {nombre === actif && <small>Format actif</small>}</h3>
            <p>{nombre} colonnes · Marges de {marge} px · Gouttières de {gouttiere} px</p>
            <div aria-hidden="true" style={{
              gridTemplateColumns: 'repeat(' + nombre + ', 1fr)',
              marginInline: (100 * marge / taille) + '%',
              columnGap: (100 * gouttiere / (taille - 2 * marge)) + '%',
            }}>
              {Array.from({ length: nombre }, (_, i) => <i key={i} />)}
            </div>
          </article>
        ))}
      </section>
    </main>
  )
}

const meta = preview.meta({ title: 'Fondations/Grilles', component: Grilles, parameters: { layout: 'fullscreen' } })
async function verifier({ canvas }) {
  const grille = canvas.getByTestId('grille')
  const css = getComputedStyle(grille)
  const [, , nombre, marge, gouttiere] = formats[innerWidth >= 1024 ? 2 : innerWidth >= 768 ? 1 : 0]
  await expect(css.gridTemplateColumns.split(' ')).toHaveLength(nombre)
  await expect(css.paddingLeft).toBe(marge + 'px')
  await expect(css.paddingRight).toBe(marge + 'px')
  await expect(css.columnGap).toBe(gouttiere + 'px')
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth)
}

export const Apercu = meta.story({ name: 'Aperçu adaptatif', play: verifier })
export const Clair = meta.story({ args: { theme: 'light' }, play: verifier })
export const Sombre = meta.story({ args: { theme: 'dark' }, play: verifier })
