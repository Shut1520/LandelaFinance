import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Bouton from '../../components/Bouton.jsx'
import Champ from '../../components/Champ.jsx'
import ChoixPeriode from '../../components/ChoixPeriode.jsx'
import EtatRequete from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import { useTitrePage } from '../../hooks/useTitrePage.js'
import { CLES_ANALYSES, lireAnalyseDepenses } from '../../services/analyses.js'
import { formaterPourcentageServeur, libelle, NATURES_DEPENSE } from '../../utils/libelles.js'
import { parametresPeriode, PERIODE_PAR_DEFAUT } from '../../utils/periodes.js'
import './Analyses.css'

const GROUPES = {
  CATEGORIE: 'Catégorie',
  NATURE: 'Nature',
  COMPTE: 'Compte',
  MOIS: 'Mois',
}

function libelleGroupe(ligne, groupe) {
  if (groupe === 'NATURE') return libelle(NATURES_DEPENSE, ligne.categorie)
  if (groupe === 'MOIS') return ligne.periode
  return ligne.categorie
}

function cleLigne(ligne, groupe) {
  if (groupe === 'CATEGORIE') return `categorie-${ligne.categorie_id}`
  if (groupe === 'MOIS') return `mois-${ligne.periode}`
  return `${groupe.toLowerCase()}-${ligne.categorie}`
}

/**
 * Part de la ligne dans le total (EF-AN-001). Simple ratio d'affichage : les deux
 * montants viennent du serveur, dans la même devise de référence ; aucun montant
 * financier n'est calculé côté interface.
 */
function pourcentageDe(ligne, total) {
  if (!ligne.montant || !total || ligne.montant.devise !== total.devise) return null
  const valeur = Number(ligne.montant.montant)
  const somme = Number(total.montant)
  if (!Number.isFinite(valeur) || !Number.isFinite(somme) || somme <= 0) return null
  return Math.min(100, Math.max(0, Math.round((valeur / somme) * 1000) / 10))
}

function formaterPourcentage(valeur) {
  return `${valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

export default function PageAnalyses() {
  useTitrePage('Analyses')
  const naviguer = useNavigate()
  const [periode, setPeriode] = useState(PERIODE_PAR_DEFAUT)
  const [groupe, setGroupe] = useState('CATEGORIE')
  const [net, setNet] = useState(true)
  const filtres = parametresPeriode(periode)
  const pret = filtres !== null
  const filtresComplets = filtres || undefined

  const analyse = useQuery({
    queryKey: CLES_ANALYSES.depenses({ ...filtresComplets, groupe, net }),
    queryFn: () => lireAnalyseDepenses({ ...(filtresComplets || {}), groupe, net }),
    enabled: pret,
  })

  return (
    <section className="analyses">
      <div className="entete-page">
        <h1>Analyses</h1>
        <Bouton variante="secondaire" onClick={() => naviguer('/analyses/habitudes')}>
          Habitudes et comparaison
        </Bouton>
      </div>

      <div className="analyses__filtres">
        <div className="analyses__periode">
          <ChoixPeriode valeur={periode} onChange={setPeriode} />
        </div>
        <div className="analyses__options">
          <Champ libelle="Grouper par">
            <select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
              {Object.entries(GROUPES).map(([code, texte]) => (
                <option key={code} value={code}>{texte}</option>
              ))}
            </select>
          </Champ>
          <label className="analyses__case">
            <input type="checkbox" checked={net} onChange={(e) => setNet(e.target.checked)} />
            Déduire les remboursements
          </label>
        </div>
      </div>
      {periode.periode === 'PERSONNALISEE' && (!periode.debut || !periode.fin) && (
        <p className="legende">Choisissez les deux dates de la période.</p>
      )}

      <EtatRequete requete={analyse} chargement={pret ? 'Chargement de l’analyse…' : ''} />
      {analyse.data && (
        <>
          {analyse.data.total === null && (
            <p className="legende" role="status">
              Certaines dépenses ne sont pas converties : un taux de change USD/CDF est requis.
            </p>
          )}
          <div className="analyses__entete">
            <div className="analyses__total">
              <span className="legende">Total des dépenses</span>
              {analyse.data.total
                ? <Montant {...analyse.data.total} taille="grande" />
                : <span className="legende">Taux manquant</span>}
            </div>
            {analyse.data.lignes.length > 0 && analyse.data.lignes[0].montant && (
              <p className="analyses__constat">
                Poste le plus élevé : <strong>{libelleGroupe(analyse.data.lignes[0], groupe)}</strong>
                {' — '}
                <Montant {...analyse.data.lignes[0].montant} />
              </p>
            )}
          </div>

          {analyse.data.lignes.length === 0 ? (
            <p className="legende">Aucune dépense sur cette période.</p>
          ) : (
            <ol className="analyses__liste">
              {analyse.data.lignes.map((ligne, index) => {
                // Pourcentage du serveur (contrat 1.4.0) ; repli local pour d'anciennes réponses.
                const partServeur = ligne.pourcentage != null ? Number(ligne.pourcentage) : null
                const part = partServeur !== null && Number.isFinite(partServeur)
                  ? Math.min(100, Math.max(0, partServeur))
                  : pourcentageDe(ligne, analyse.data.total)
                const texte = libelleGroupe(ligne, groupe)
                return (
                  <li className="analyses__ligne" key={`${cleLigne(ligne, groupe)}-${index}`}>
                    <div className="analyses__ligne-entete">
                      <span className="analyses__libelle">{texte}</span>
                      {ligne.montant
                        ? <Montant {...ligne.montant} />
                        : <span className="legende">Taux manquant</span>}
                    </div>
                    <div className="analyses__jauge" aria-hidden="true">
                      <span className="analyses__jauge-remplie" style={{ width: `${part ?? 0}%` }} />
                    </div>
                    {part !== null && (
                      <span className="legende">
                        {ligne.pourcentage != null
                          ? `${formaterPourcentageServeur(ligne.pourcentage)} du total`
                          : `${formaterPourcentage(part)} du total`}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
