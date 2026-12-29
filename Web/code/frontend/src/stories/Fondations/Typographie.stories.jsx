import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import '../../styles/tokens/index.css'
import './typographie.css'

const styles = [
  ['display', 'Display', '1 240,00 USD', 40, 48, 600],
  ['heading-1', 'Titre 1', 'Tableau de bord', 32, 40, 600],
  ['heading-2', 'Titre 2', 'Épargne du mois', 24, 32, 500],
  ['heading-3', 'Titre 3', 'Derniers mouvements', 18, 26, 500],
  ['body', 'Corps', 'Votre virement a été enregistré.', 14, 22, 400],
  ['caption', 'Légende', 'Mis à jour le 18 juin 2026 à 09 h 15', 12, 18, 400],
]

function Typographie() {
  return (
    <main className="lf-specimen">
      <h1>Geist · Typographie</h1>
      <p>Corps et interligne en pixels à la taille par défaut du navigateur · Données fictives</p>
      <div className="lf-specimen-duo">
        {['light', 'dark'].map(theme => (
          <section key={theme} data-theme={theme}>
            <h2>{theme === 'light' ? 'Clair' : 'Sombre'}</h2>
            {styles.map(([id, nom, exemple, taille, ligne, graisse]) => (
              <div key={id}>
                <small>{nom} · {taille}/{ligne} px · {graisse}</small>
                <p style={{ font: 'var(--lf-font-' + id + ')', fontVariantNumeric: 'var(--lf-numeric)' }}>
                  {exemple}
                </p>
              </div>
            ))}
            <div>
              <small>Chiffres tabulaires · CDF</small>
              <dl>
                <dt>11/06/2026</dt><dd>11 111 CDF</dd>
                <dt>18/06/2026</dt><dd>88 888 CDF</dd>
              </dl>
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}

const meta = preview.meta({ title: 'Fondations/Typographie', component: Typographie })
export const Comparaison = meta.story({
  play: async ({ canvas }) => {
    const faces = await document.fonts.load('400 14px "Geist Variable"', '0123456789')
    await expect(faces.length).toBeGreaterThan(0)
    for (const [, , exemple, taille, ligne, graisse] of styles) {
      const lignes = canvas.getAllByText(exemple)
      await expect(lignes).toHaveLength(2)
      for (const element of lignes) {
        const css = getComputedStyle(element)
        await expect(css.fontFamily).toContain('Geist Variable')
        await expect(css.fontWeight).toBe(String(graisse))
        await expect(css.fontSize).toBe(taille + 'px')
        await expect(parseFloat(css.lineHeight)).toBeCloseTo(ligne, 2)
      }
    }
    const largeur = texte => canvas.getAllByText(texte)[0].getBoundingClientRect().width
    await expect(largeur('11 111 CDF')).toBeCloseTo(largeur('88 888 CDF'), 1)
  },
})
