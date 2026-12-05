// Accès à l'application (contrat d'API, AUT-01 à AUT-06).
import { appelerApi } from './api.js'

export const CLE_SESSION = ['session']

export const lireSession = () => appelerApi('/auth/session')
export const creerAcces = (corps) => appelerApi('/auth/acces', { methode: 'POST', corps })
export const connecter = (corps) => appelerApi('/auth/connexion', { methode: 'POST', corps })
export const deconnecter = () => appelerApi('/auth/deconnexion', { methode: 'POST' })
export const changerMotDePasse = (corps) => appelerApi('/auth/mot-de-passe', { methode: 'POST', corps })
export const recupererAcces = (corps) => appelerApi('/auth/recuperation', { methode: 'POST', corps })
