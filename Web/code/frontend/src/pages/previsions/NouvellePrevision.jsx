import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alerte from '../../components/Alerte.jsx'
import Badge from '../../components/Badge.jsx'
import Bouton from '../../components/Bouton.jsx'
import Carte from '../../components/Carte.jsx'
import Champ from '../../components/Champ.jsx'
import EtatRequete, { EtatVide } from '../../components/EtatRequete.jsx'
import Montant from '../../components/Montant.jsx'
import {
  FREQUENCES_RECURRENCE, formaterDate, messageErreur,
} from '../../utils/libelles.js'
import RegleRecurrence from './RegleRecurrence.jsx'
import { corpsRecurrence, erreurMontant, erreursRecurrence, montantSaisi } from './previsionFormulaire.js'
import './FormulairePrevision.css'

const INITIAL = {
  libelle: '', montant: '', devise: 'USD', estimation: false, categorie: '', compte: '', echeance: '',
  recurrente: false, frequence: 'MENSUELLE', jour: '', absence: 'DERNIER_JOUR', nonOuvre: 'AUCUNE', debut: '', fin: '',
}

export default function NouvellePrevision({ categories, comptes, enregistrement, surEnregistrer }) {
  const [saisie, setSaisie] = useState(INITIAL)
  const [frais, setFrais] = useState([])
  const prochainFrais = useRef(1)
  const boutonFrais = useRef(null)
  const erreurs = enregistrement.error?.champs ?? {}
  const montant = montantSaisi(saisie.montant, saisie.devise)
  const erreurPrincipal = erreurMontant(saisie.montant, montant, saisie.devise, true)
  const informationsFrais = frais.map(ligne => {
    const libelle = ligne.libelle.trim()
    const valeur = montantSaisi(ligne.montant, saisie.devise)
    const erreurLibelle = ligne.montant.trim() && !libelle ? 'Renseigne le libellé du frais.' : undefined
    const erreurValeur = libelle && !ligne.montant.trim()
      ? 'Renseigne le montant du frais.'
      : erreurMontant(ligne.montant, valeur, saisie.devise)
    return { ...ligne, libelleNettoye: libelle, valeur, erreurLibelle, erreurValeur }
  })
  const fraisComplets = informationsFrais.filter(ligne => ligne.libelleNettoye && ligne.valeur !== null)
  const date = saisie.recurrente ? saisie.debut : saisie.echeance
  const { erreurFin, erreurJour } = erreursRecurrence(saisie, saisie.recurrente)
  const categorie = categories.data?.find(ligne => String(ligne.id) === saisie.categorie)
  const compte = comptes.data?.find(ligne => String(ligne.id) === saisie.compte)
  const possible = Boolean(saisie.libelle.trim() && montant && !erreurPrincipal && categorie && date
    && (!saisie.compte || compte) && !erreurFin && !erreurJour && !enregistrement.isPending
    && informationsFrais.every(ligne => !ligne.erreurLibelle && !ligne.erreurValeur))

  function changer(champ, valeur) {
    enregistrement.reset()
    setSaisie(avant => ({
      ...avant,
      [champ]: valeur,
      ...(champ === 'recurrente' && valeur && !avant.debut ? { debut: avant.echeance } : {}),
    }))
  }

  function modifierFrais(id, champ, valeur) {
    enregistrement.reset()
    setFrais(avant => avant.map(ligne => ligne.id === id ? { ...ligne, [champ]: valeur } : ligne))
  }

  function soumettre(e) {
    e.preventDefault()
    if (!possible) return
    surEnregistrer({
      libelle: saisie.libelle.trim(),
      montant,
      estimation: saisie.estimation,
      devise: saisie.devise,
      categorie_id: categorie.id,
      ...(compte ? { compte_suggere_id: compte.id } : {}),
      date_echeance: date,
      ...(saisie.recurrente ? { recurrence: corpsRecurrence(saisie) } : {}),
      frais_prevus: fraisComplets.map(({ libelleNettoye, valeur }) => ({ libelle: libelleNettoye, montant: valeur })),
    })
  }

  return (
    <section className="formulaire-prevision">
      <header className="formulaire-prevision__entete">
        <Link className="bouton bouton--lien" to="/previsions">Retour aux prévisions</Link>
        <h1>Nouvelle prévision</h1>
      </header>
      <div className="formulaire-prevision__grille">
        <form className="formulaire-prevision__formulaire" onSubmit={soumettre}>
          <fieldset className="formulaire-prevision__sections" disabled={enregistrement.isPending}>
            <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="nouvelle-prevision-identite">
              <h2 id="nouvelle-prevision-identite">Dépense prévue</h2>
              <div className="formulaire-prevision__champs">
                <div className="formulaire-prevision__large">
                  <Champ libelle="Libellé" obligatoire erreur={erreurs.libelle}>
                    <input required maxLength={100} value={saisie.libelle} onChange={e => changer('libelle', e.target.value)} />
                  </Champ>
                </div>
                <Champ libelle="Montant prévu" obligatoire erreur={erreurPrincipal || erreurs.montant}>
                  <input required inputMode="decimal" maxLength={24} value={saisie.montant} onChange={e => changer('montant', e.target.value)} />
                </Champ>
                <Champ libelle="Devise" obligatoire erreur={erreurs.devise}>
                  <select value={saisie.devise} onChange={e => changer('devise', e.target.value)}>
                    <option value="USD">USD</option>
                    <option value="CDF">CDF</option>
                  </select>
                </Champ>
                <Champ libelle="Catégorie" obligatoire erreur={erreurs.categorie_id}>
                  <select required value={saisie.categorie} disabled={!categories.data?.length} onChange={e => changer('categorie', e.target.value)}>
                    <option value="" disabled>Choisir une catégorie</option>
                    {categories.data?.map(ligne => <option key={ligne.id} value={ligne.id}>{ligne.nom}</option>)}
                  </select>
                </Champ>
                <label className="formulaire-prevision__case">
                  <input type="checkbox" checked={saisie.estimation} onChange={e => changer('estimation', e.target.checked)} />
                  <span>Montant estimé</span>
                </label>
              </div>
              <EtatRequete requete={categories} chargement="Chargement des catégories…" />
              {categories.data?.length === 0 && <EtatVide>Aucune catégorie de dépense active.</EtatVide>}
            </Carte>

            <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="nouvelle-prevision-echeance">
              <h2 id="nouvelle-prevision-echeance">Échéance et compte</h2>
              <div className="formulaire-prevision__champs">
                <Champ libelle="Compte suggéré" aide="Facultatif. Créer une prévision ne débite aucun compte." erreur={erreurs.compte_suggere_id}>
                  <select value={saisie.compte} onChange={e => changer('compte', e.target.value)}>
                    <option value="">Aucun compte suggéré</option>
                    {comptes.data?.map(ligne => <option key={ligne.id} value={ligne.id}>{ligne.nom}</option>)}
                  </select>
                </Champ>
                {!saisie.recurrente && (
                  <Champ libelle="Date d’échéance" obligatoire erreur={erreurs.date_echeance}>
                    <input required type="date" value={saisie.echeance} onChange={e => changer('echeance', e.target.value)} />
                  </Champ>
                )}
              </div>
              <EtatRequete requete={comptes} chargement="Chargement des comptes suggérés…" />
            </Carte>

            <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="nouvelle-prevision-recurrence">
              <h2 id="nouvelle-prevision-recurrence">Récurrence</h2>
              <label className="formulaire-prevision__case">
                <input type="checkbox" checked={saisie.recurrente} onChange={e => changer('recurrente', e.target.checked)} />
                <span>Répéter la prévision</span>
              </label>
              {saisie.recurrente && <RegleRecurrence saisie={saisie} changer={changer} erreurs={erreurs} erreurFin={erreurFin} erreurJour={erreurJour} />}
            </Carte>

            <Carte balise="section" className="formulaire-prevision__groupe" aria-labelledby="nouvelle-prevision-frais">
              <h2 id="nouvelle-prevision-frais">Frais prévus</h2>
              <p className="legende">Facultatifs, exprimés en {saisie.devise} et enregistrés séparément du montant prévu.</p>
              {informationsFrais.map((ligne, index) => (
                <fieldset className="formulaire-prevision__frais" key={ligne.id}>
                  <legend>Frais {index + 1}</legend>
                  <div className="formulaire-prevision__champs">
                    <Champ libelle={`Libellé du frais ${index + 1}`} erreur={ligne.erreurLibelle}>
                      <input maxLength={100} value={ligne.libelle} onChange={e => modifierFrais(ligne.id, 'libelle', e.target.value)} />
                    </Champ>
                    <Champ libelle={`Montant du frais ${index + 1}`} erreur={ligne.erreurValeur}>
                      <input inputMode="decimal" maxLength={24} value={ligne.montant} onChange={e => modifierFrais(ligne.id, 'montant', e.target.value)} />
                    </Champ>
                  </div>
                  <Bouton variante="lien" aria-label={`Retirer le frais ${index + 1}`} onClick={() => {
                    enregistrement.reset()
                    setFrais(avant => avant.filter(frais => frais.id !== ligne.id))
                    boutonFrais.current?.focus()
                  }}>
                    Retirer
                  </Bouton>
                </fieldset>
              ))}
              <Bouton variante="secondaire" ref={boutonFrais} onClick={() => {
                enregistrement.reset()
                const id = prochainFrais.current++
                setFrais(avant => [...avant, { id, libelle: '', montant: '' }])
              }}>
                Ajouter un frais prévu
              </Bouton>
            </Carte>
          </fieldset>
          {enregistrement.isError && <Alerte ton="danger">{messageErreur(enregistrement.error)}</Alerte>}
          <Bouton type="submit" enCours={enregistrement.isPending} disabled={!possible}>Créer la prévision</Bouton>
        </form>

        <Carte balise="aside" className="formulaire-prevision__recap" aria-labelledby="nouvelle-prevision-recap">
          <h2 id="nouvelle-prevision-recap">Récapitulatif</h2>
          {saisie.libelle.trim() && <p className="formulaire-prevision__libelle">{saisie.libelle.trim()}</p>}
          <dl>
            <div>
              <dt>Montant prévu</dt>
              <dd>{montant && !erreurPrincipal ? <Montant montant={montant} devise={saisie.devise} taille="grande" /> : 'À renseigner'}</dd>
              {saisie.estimation && <dd><Badge>Estimation</Badge></dd>}
            </div>
            <div><dt>Catégorie</dt><dd>{categorie?.nom ?? 'À choisir'}</dd></div>
            <div><dt>Compte suggéré</dt><dd>{compte?.nom ?? 'Aucun'}</dd></div>
            <div>
              <dt>{saisie.recurrente ? 'Début de la récurrence' : 'Date d’échéance'}</dt>
              <dd>{date ? <time dateTime={date}>{formaterDate(date)}</time> : 'À renseigner'}</dd>
            </div>
            {saisie.recurrente && (
              <div>
                <dt>Fréquence</dt>
                <dd>{FREQUENCES_RECURRENCE[saisie.frequence]} · {saisie.fin ? `Jusqu’au ${formaterDate(saisie.fin)}` : 'Sans date de fin'}</dd>
              </div>
            )}
          </dl>
          {fraisComplets.length > 0 && (
            <div>
              <h3>Frais prévus</h3>
              <ul className="formulaire-prevision__liste-frais">
                {fraisComplets.map(ligne => (
                  <li key={ligne.id}><span>{ligne.libelleNettoye}</span><Montant montant={ligne.valeur} devise={saisie.devise} /></li>
                ))}
              </ul>
            </div>
          )}
          <p className="legende">La prévision sera visible dans le registre. Le solde évoluera uniquement lors d’un paiement enregistré.</p>
        </Carte>
      </div>
    </section>
  )
}
