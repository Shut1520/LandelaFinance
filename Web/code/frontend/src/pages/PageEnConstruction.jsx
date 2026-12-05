import { useTitrePage } from '../hooks/useTitrePage.js'

/** Emplacement d'une page du lot 1 dont le module n'est pas encore développé. */
export default function PageEnConstruction({ titre }) {
  useTitrePage(titre)
  return (
    <section>
      <h1>{titre}</h1>
      <p className="legende">Cette page arrive avec son module du lot 1.</p>
    </section>
  )
}
