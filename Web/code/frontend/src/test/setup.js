import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { extraireRoutesInconnues } from './outils.jsx'

afterEach(() => {
  const inconnues = extraireRoutesInconnues()
  if (inconnues.length > 0) throw new Error(`Appels d'API non simulés : ${inconnues.join(', ')}`)
})
