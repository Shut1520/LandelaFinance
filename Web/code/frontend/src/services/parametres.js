// Paramètres de l'application (contrat d'API, PAR-01 et PAR-02).
import { appelerApi } from './api.js'

export const CLE_PARAMETRES = ['parametres']

export const lireParametres = () => appelerApi('/parametres')
export const modifierParametre = (cle, valeur) =>
  appelerApi(`/parametres/${encodeURIComponent(cle)}`, { methode: 'PUT', corps: { valeur } })
