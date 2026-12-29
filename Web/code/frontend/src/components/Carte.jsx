import './Carte.css'

export default function Carte({ balise: Element = 'article', className = '', ...props }) {
  return <Element className={['lf-carte', className].filter(Boolean).join(' ')} {...props} />
}
