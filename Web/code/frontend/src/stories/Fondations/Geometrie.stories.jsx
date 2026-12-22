import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import '../../styles/tokens/index.css'
import './geometrie.css'

const espaces = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64]
const rayons = [
  ['control', 'Champ', 6], ['container', 'Conteneur', 8],
  ['modal', 'Fenêtre modale', 12], ['full', 'Pilule', 999],
]
const tailles = [16, 20, 24]

function Geometrie({ theme }) {
  return (
    <main className="lf-geo" data-theme={theme}>
      <h1>Espacements et géométrie</h1>
      <div className="lf-geo-grille">
        <section>
          <h2>Espacements</h2>
          <p>Largeurs réelles · base de 4 px</p>
          {espaces.map(n => (
            <div className="lf-geo-ligne" key={n}>
              <code>--lf-space-{n}</code>
              <i aria-hidden="true" style={{ width: 'var(--lf-space-' + n + ')' }} />
              <span>{n} px</span>
            </div>
          ))}
        </section>
        <section>
          <h2>Rayons</h2>
          {rayons.map(([id, nom, n]) => (
            <div className="lf-geo-ligne" key={id}>
              <span>{nom}</span>
              <b aria-hidden="true" style={{ borderRadius: 'var(--lf-radius-' + id + ')' }} />
              <span>{n} px</span>
            </div>
          ))}
          <h2>Icônes</h2>
          <p>Épaisseur du trait · 1,75 px</p>
          <div className="lf-geo-icones">
            {tailles.map(n => (
              <div key={n}>
                <svg aria-hidden="true" style={{ width: 'var(--lf-icon-size-' + n + ')' }}>
                  <circle cx="43%" cy="43%" r="31%" />
                  <path d={`M${n * 0.65} ${n * 0.65} L${n * 0.9} ${n * 0.9}`} />
                </svg>
                {n} px
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

const meta = preview.meta({ title: 'Fondations/Géométrie', component: Geometrie })
async function verifier({ canvasElement }) {
  const mesures = (selecteur, propriete) => Array.from(
    canvasElement.querySelectorAll('.lf-geo ' + selecteur),
    el => parseFloat(getComputedStyle(el)[propriete]),
  )
  await expect(mesures('i', 'width')).toEqual(espaces)
  await expect(mesures('b', 'borderRadius')).toEqual(rayons.map(r => r[2]))
  await expect(mesures('svg', 'width')).toEqual(tailles)
  await expect(mesures('svg', 'strokeWidth')).toEqual([1.75, 1.75, 1.75])
}

export const Apercu = meta.story({ name: 'Aperçu adaptatif', play: verifier })
export const Clair = meta.story({ args: { theme: 'light' }, play: verifier })
export const Sombre = meta.story({ args: { theme: 'dark' }, play: verifier })
