import { Component } from 'react'
import Bouton from './Bouton.jsx'

/**
 * Limite d'erreur autour du contenu d'une page : une page en panne n'emporte pas
 * la navigation. Une classe reste nécessaire (React n'a pas d'équivalent en fonction).
 * Le parent lui donne une `key` liée à l'adresse : changer de page efface l'erreur.
 */
export default class LimiteErreur extends Component {
  state = { enErreur: false }

  static getDerivedStateFromError() {
    return { enErreur: true }
  }

  render() {
    if (!this.state.enErreur) return this.props.children
    return (
      <section role="alert">
        <h1>Cette page n’a pas pu s’afficher</h1>
        <p>Vos données ne sont pas touchées. Réessayez ou passez à une autre page.</p>
        <Bouton onClick={() => this.setState({ enErreur: false })}>Réessayer</Bouton>
      </section>
    )
  }
}
