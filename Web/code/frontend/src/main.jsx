import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import App from './App.jsx'
import { appliquerTheme, lirePreference } from './styles/themes/preference.js'

const arreterSuivi = appliquerTheme(lirePreference())
if (import.meta.hot) import.meta.hot.dispose(arreterSuivi)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
