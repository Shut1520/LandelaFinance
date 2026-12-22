import { useLayoutEffect, useRef, useState } from 'react'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import '../../styles/tokens/index.css'
import { appliquerTheme } from '../../styles/themes/preference'
import './themes.css'

function Apercu({ theme, titre }) {
  const zone = useRef(null)
  useLayoutEffect(() => appliquerTheme(theme, zone.current), [theme])
  return (
    <section ref={zone} className="lf-apercu">
      <h2>{titre}</h2>
      <div className="lf-releve">
        <small>Solde disponible · Juin 2026</small>
        <strong>1 240,00 USD</strong>
        <dl>
          <div><dt>Virement reçu</dt><dd>+ 320,00 USD</dd></div>
          <div><dt>Transport</dt><dd>− 18,00 USD</dd></div>
        </dl>
        <div className="lf-etats">
          <span>Confirmé</span><span>En attente</span><span>Refusé</span><span>Prévu</span>
        </div>
      </div>
      <div className="lf-accents">
        <span>Action principale</span><span>Au survol</span>
      </div>
    </section>
  )
}

function Themes({ interactif }) {
  const [choix, choisir] = useState('system')
  return (
    <main className="lf-themes">
      <h1>LandelaFinance · Thèmes</h1>
      <p>Aperçu des couleurs sémantiques avec des données fictives.</p>
      {interactif ? (
        <>
          <label>Apparence
            <select value={choix} onChange={e => choisir(e.target.value)}>
              <option value="system">Système</option>
              <option value="light">Clair</option>
              <option value="dark">Sombre</option>
            </select>
          </label>
          <Apercu theme={choix} titre="Aperçu" />
        </>
      ) : (
        <div className="lf-duo">
          <Apercu theme="light" titre="Clair" />
          <Apercu theme="dark" titre="Sombre" />
        </div>
      )}
    </main>
  )
}

const meta = preview.meta({ title: 'Fondations/Thèmes', component: Themes })
export const Comparaison = meta.story({ args: { interactif: false } })
export const Preference = meta.story({
  name: 'Préférence système et choix manuel',
  args: { interactif: true },
  play: async ({ canvas, userEvent }) => {
    const menu = canvas.getByRole('combobox', { name: 'Apparence' })
    const zone = canvas.getByRole('heading', { name: 'Aperçu' }).closest('section')
    for (const choix of ['light', 'dark', 'system']) {
      await userEvent.selectOptions(menu, choix)
      const systeme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      await expect(zone).toHaveAttribute('data-theme', choix === 'system' ? systeme : choix)
    }
  },
})
