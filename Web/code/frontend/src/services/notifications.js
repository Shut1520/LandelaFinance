// Notifications externes (ALE-04, ALE-05).
import { appelerApi } from './api.js'

export const CLE_NOTIFICATIONS = ['notifications-externes']

export const lireNotifications = () => appelerApi('/notifications-externes')

export const configurerNotifications = (corps) =>
  appelerApi('/notifications-externes', { methode: 'PUT', corps })
