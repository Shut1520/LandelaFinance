"""Tests du schéma SQLite FinTrack (MLD V1.0).
Usage : python3 tests_schema.py [schema.sql]
Chaque test reprend un scénario des critères d'acceptation ou une contrainte du MCD."""
import sqlite3, sys, json
from decimal import Decimal, ROUND_HALF_UP

SCHEMA = sys.argv[1] if len(sys.argv) > 1 else 'schema.sql'
results = []

def new_db():
    c = sqlite3.connect(':memory:')
    c.execute('PRAGMA foreign_keys = ON')
    c.executescript(open(SCHEMA).read())
    return c

def raises(c, sql, args=(), contains=None):
    try:
        c.execute(sql, args)
    except sqlite3.DatabaseError as e:
        return contains is None or contains in str(e)
    return False

def test(name):
    def deco(f):
        try:
            f(); results.append((name, True, ''))
        except AssertionError as e:
            results.append((name, False, str(e) or 'assertion'))
        except Exception as e:
            results.append((name, False, repr(e)))
        return f
    return deco

def convertir(montant_src, dec_src, dec_cible, src_est_base, taux_x10000):
    """Règle d'arrondi (proposition) : demi supérieur à l'unité mineure de la devise cible."""
    taux = Decimal(taux_x10000) / Decimal(10000)
    v = Decimal(montant_src) / (Decimal(10) ** dec_src)
    v = v * taux if src_est_base else v / taux
    v = v * (Decimal(10) ** dec_cible)
    return int(v.quantize(Decimal(1), rounding=ROUND_HALF_UP))

def add_compte(c, nom, typ, dev, init=0):
    cid_ = c.execute('INSERT INTO compte (nom, type_compte) VALUES (?,?)', (nom, typ)).lastrowid
    c.execute('INSERT INTO compte_devise (compte_id, devise_code, solde_initial_mineur) VALUES (?,?,?)', (cid_, dev, init))
    return cid_

def mk(c):
    """Jeu de données de référence."""
    for nom, typ, dev, init in [('Cash USD', 'ESPECES', 'USD', 0), ('Banque USD', 'BANQUE', 'USD', 0), ('Mobile USD', 'MONNAIE_MOBILE', 'USD', 0), ('Airtel Money', 'MONNAIE_MOBILE', 'CDF', 0), ('Épargne USD', 'EPARGNE', 'USD', 0)]:
        add_compte(c, nom, typ, dev, init)
    c.execute("INSERT INTO tiers (nom) VALUES ('Marie')")

def cid(c, nom): return c.execute('SELECT id FROM compte WHERE nom=?', (nom,)).fetchone()[0]
def cat(c, nom): return c.execute('SELECT id FROM categorie WHERE nom=?', (nom,)).fetchone()[0]
def solde(c, nom): return c.execute('SELECT solde_mineur FROM v_solde_compte WHERE nom=?', (nom,)).fetchone()[0]

def op(c, typ, montant, dev, date='2026-10-18', desc=None):
    return c.execute('INSERT INTO operation (type_operation, date_operation, montant_mineur, devise_code, description) VALUES (?,?,?,?,?)', (typ, date, montant, dev, desc)).lastrowid
def mv(c, o, compte, montant, dev, date='2026-10-18', alloc=None):
    return c.execute('INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur, allocation_id) VALUES (?,?,?,?,?,?)', (o, cid(c, compte), montant, dev, date, alloc)).lastrowid
def revenu(c, compte, montant, nature='REGULIER', cat_nom='Salaire', dev='USD'):
    o = op(c, 'REVENU', montant, dev)
    c.execute('INSERT INTO revenu (operation_id, categorie_id, nature) VALUES (?,?,?)', (o, cat(c, cat_nom), nature))
    mv(c, o, compte, montant, dev); return o
def init_taux(c, taux=20000000):
    c.execute("INSERT INTO taux_change (devise_base, devise_cible, taux_x10000, ancien_taux_x10000, motif) VALUES ('USD','CDF',?,NULL,NULL)", (taux,))

@test('CA-CO-01 : solde initial puis solde calculé')
def _():
    c = new_db()
    add_compte(c, 'Cash USD', 'ESPECES', 'USD', 50000)
    assert solde(c, 'Cash USD') == 50000

@test('CA-CO-02 / CI-02 : solde initial et devise non modifiables')
def _():
    c = new_db(); mk(c)
    assert raises(c, "UPDATE compte_devise SET solde_initial_mineur = 100 WHERE compte_id=?", (cid(c, 'Cash USD'),), contains='CI-02')
    assert raises(c, "UPDATE compte_devise SET devise_code = 'CDF' WHERE compte_id=?", (cid(c, 'Cash USD'),), contains='CI-02')
    c.execute("UPDATE compte SET nom = 'Cash dollars' WHERE nom='Cash USD'")

@test('CA-FX-01 / CI-05 : conversion impossible avant initialisation du taux')
def _():
    c = new_db(); mk(c)
    o = op(c, 'TRANSFERT', 10000, 'USD')
    assert raises(c, "INSERT INTO conversion (operation_id, devise_source, montant_source_mineur, devise_cible, montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux) VALUES (?,'USD',10000,'CDF',200000,'USD',20000000,'SAISI')", (o,), contains='CI-05')

@test('CA-FX-02 / CA-FX-03 / CA-FX-07 : motif obligatoire à la modification, fixations historisées, continuité, écriture seule')
def _():
    c = new_db(); mk(c)
    init_taux(c)
    assert raises(c, "INSERT INTO taux_change (devise_base, devise_cible, taux_x10000, ancien_taux_x10000) VALUES ('USD','CDF',28000000,1)", contains='ancien taux')
    c.execute("INSERT INTO taux_change (devise_base, devise_cible, taux_x10000, ancien_taux_x10000, motif) VALUES ('USD','CDF',28000000,20000000,'marché')")
    rows = c.execute('SELECT taux_x10000, ancien_taux_x10000 FROM taux_change ORDER BY id').fetchall()
    assert rows == [(20000000, None), (28000000, 20000000)], rows
    assert c.execute('SELECT taux_x10000 FROM v_taux_courant').fetchone()[0] == 28000000
    assert c.execute("SELECT COUNT(*) FROM evenement_historique WHERE type_evenement='FIXATION_TAUX'").fetchone()[0] == 2
    assert raises(c, "INSERT INTO taux_change (devise_base, devise_cible, taux_x10000, ancien_taux_x10000, motif) VALUES ('USD','CDF',29000000,28000000,NULL)")
    assert raises(c, "INSERT INTO taux_change (devise_base, devise_cible, taux_x10000, ancien_taux_x10000, motif) VALUES ('USD','CDF',29000000,28000000,'  ')")
    assert raises(c, 'UPDATE taux_change SET taux_x10000 = 1', contains='CI-17')
    assert raises(c, 'DELETE FROM taux_change', contains='CI-17')

@test('CA-FX-05 : conversion conserve taux, montants et sens ; non modifiable')
def _():
    c = new_db(); mk(c); init_taux(c)
    o = op(c, 'TRANSFERT', 10000, 'USD')
    c.execute("INSERT INTO conversion (operation_id, devise_source, montant_source_mineur, devise_cible, montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) VALUES (?,'USD',10000,'CDF',200000,'USD',20000000,'COURANT',1)", (o,))
    assert raises(c, 'UPDATE conversion SET taux_x10000 = 1', contains='CI-17')
    assert convertir(10000, 2, 0, True, 20000000) == 200000
    assert convertir(200000, 0, 2, False, 20000000) == 10000

@test('Arrondi des conversions (demi supérieur)')
def _():
    assert convertir(1, 0, 2, False, 28000000) == 0            # 1 CDF = 0,036 cent
    assert convertir(15, 0, 2, False, 28000000) == 1           # 0,536 cent arrondi à 1
    assert convertir(100, 2, 0, True, 28005000) == 2801        # 1 USD à 2 800,5 : arrondi 2 800,5 -> 2 801

@test('Exemple 1 : 500 USD reçus, 100 USD épargnés')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Cash USD', 50000)
    c.execute("INSERT INTO objectif_epargne (nom, montant_cible_mineur, devise_code, compte_epargne_id) VALUES ('Laptop',100000,'USD',?)", (cid(c, 'Épargne USD'),))
    t = op(c, 'TRANSFERT', 10000, 'USD')
    c.execute('INSERT INTO transfert (operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) VALUES (?,?,?,?,?)', (t, cid(c, 'Cash USD'), 'USD', cid(c, 'Épargne USD'), 'USD'))
    mv(c, t, 'Cash USD', -10000, 'USD'); mv(c, t, 'Épargne USD', 10000, 'USD')
    c.execute("INSERT INTO operation_epargne (operation_id, objectif_id, sens) VALUES (?,1,'CONTRIBUTION')", (t,))
    r = c.execute("SELECT disponible_mineur, epargne_mineur, patrimoine_mineur FROM v_patrimoine_devise WHERE devise_code='USD'").fetchone()
    assert r == (40000, 10000, 50000), r
    dep = c.execute("SELECT COALESCE(SUM(o.montant_mineur),0) FROM operation o JOIN depense d ON d.operation_id=o.id").fetchone()[0]
    assert dep == 0

@test('Exemple 2 : dépense 100 USD financée par 80 USD + 40 000 CDF')
def _():
    c = new_db(); mk(c); init_taux(c)
    revenu(c, 'Cash USD', 50000); revenu(c, 'Airtel Money', 100000, dev='CDF')
    d = op(c, 'DEPENSE', 10000, 'USD')
    c.execute("INSERT INTO depense (operation_id, categorie_id, nature) VALUES (?,?,'NECESSAIRE')", (d, cat(c, 'Alimentation')))
    p = c.execute('INSERT INTO paiement (depense_id, date_paiement, montant_mineur) VALUES (?,?,?)', (d, '2026-10-18', 10000)).lastrowid
    s1 = c.execute("INSERT INTO source_financement (compte_id, nature_source, devise_code) VALUES (?,'REVENU','USD')", (cid(c, 'Cash USD'),)).lastrowid
    s2 = c.execute("INSERT INTO source_financement (compte_id, nature_source, devise_code) VALUES (?,'REVENU','CDF')", (cid(c, 'Airtel Money'),)).lastrowid
    a1 = c.execute("INSERT INTO allocation (paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte) VALUES (?,?,8000,8000,'USD')", (p, s1)).lastrowid
    cv = c.execute("INSERT INTO conversion (operation_id, devise_source, montant_source_mineur, devise_cible, montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) VALUES (?,'CDF',40000,'USD',2000,'USD',20000000,'COURANT',1)", (d,)).lastrowid
    assert convertir(40000, 0, 2, False, 20000000) == 2000
    a2 = c.execute("INSERT INTO allocation (paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte, conversion_id) VALUES (?,?,2000,40000,'CDF',?)", (p, s2, cv)).lastrowid
    mv(c, d, 'Cash USD', -8000, 'USD', alloc=a1); mv(c, d, 'Airtel Money', -40000, 'CDF', alloc=a2)
    assert solde(c, 'Cash USD') == 42000 and solde(c, 'Airtel Money') == 60000
    assert raises(c, "INSERT INTO allocation (paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte) VALUES (?,?,1,1,'USD')", (p, s1), contains='CI-06')
    assert raises(c, "INSERT INTO paiement (depense_id, date_paiement, montant_mineur) VALUES (?,?,1)", (d, '2026-10-18'), contains='CI-06')

@test('CI-06/07 : devise d’allocation incohérente et plafond de source')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Cash USD', 50000)
    d = op(c, 'DEPENSE', 6000, 'USD')
    c.execute("INSERT INTO depense (operation_id, categorie_id, nature) VALUES (?,?,'UTILE')", (d, cat(c, 'Transport')))
    p = c.execute('INSERT INTO paiement (depense_id, date_paiement, montant_mineur) VALUES (?,?,6000)', (d, '2026-10-18')).lastrowid
    s0 = c.execute("INSERT INTO source_financement (compte_id, nature_source, devise_code) VALUES (?,'REVENU','USD')", (cid(c, 'Cash USD'),)).lastrowid
    s = c.execute("INSERT INTO source_financement (compte_id, nature_source, montant_total_mineur, devise_code) VALUES (?,'DETTE',5000,'USD')", (cid(c, 'Cash USD'),)).lastrowid
    assert raises(c, "INSERT INTO allocation (paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte) VALUES (?,?,6000,6000,'CDF')", (p, s0), contains='CI-06')
    assert raises(c, "INSERT INTO allocation (paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte) VALUES (?,?,6000,6000,'USD')", (p, s), contains='CI-07')

@test('Exemple 3 / CA-DE-04, 05 : créance remboursée, restant plafonné, excédent lié')
def _():
    c = new_db(); mk(c)
    e = c.execute("INSERT INTO engagement (sens, tiers_id, montant_initial_mineur, devise_code, date_engagement) VALUES ('CREANCE',1,10000,'USD','2026-10-01')").lastrowid
    o1 = op(c, 'REMBOURSEMENT_ENGAGEMENT', 4000, 'USD')
    c.execute('INSERT INTO remboursement_engagement (operation_id, engagement_id, montant_applique_mineur) VALUES (?,?,4000)', (o1, e)); mv(c, o1, 'Mobile USD', 4000, 'USD')
    assert c.execute('SELECT restant_mineur FROM v_restant_engagement WHERE engagement_id=?', (e,)).fetchone()[0] == 6000
    o2 = op(c, 'REMBOURSEMENT_ENGAGEMENT', 7000, 'USD')
    assert raises(c, 'INSERT INTO remboursement_engagement (operation_id, engagement_id, montant_applique_mineur) VALUES (?,?,7000)', (o2, e), contains='CI-08')
    c.execute('INSERT INTO remboursement_engagement (operation_id, engagement_id, montant_applique_mineur) VALUES (?,?,6000)', (o2, e))
    assert c.execute('SELECT statut FROM engagement WHERE id=?', (e,)).fetchone()[0] == 'SOLDE'
    ex = op(c, 'INCONNU', 1000, 'USD'); mv(c, ex, 'Mobile USD', 1000, 'USD')
    c.execute("INSERT INTO lien_operation (operation_origine_id, operation_liee_id, type_lien) VALUES (?,?,'EXCEDENT_DE')", (ex, o2))
    assert c.execute("SELECT COUNT(*) FROM v_a_qualifier").fetchone()[0] == 1
    o3 = op(c, 'REMBOURSEMENT_ENGAGEMENT', 100, 'USD')
    assert raises(c, 'INSERT INTO remboursement_engagement (operation_id, engagement_id, montant_applique_mineur) VALUES (?,?,100)', (o3, e), contains='CI-08')
    c.execute("UPDATE operation SET statut='ANNULEE', annule_le='2026-10-18T10:00:00Z', motif_annulation='erreur' WHERE id=?", (o2,))
    assert c.execute('SELECT statut FROM engagement WHERE id=?', (e,)).fetchone()[0] == 'EN_COURS'
    assert c.execute('SELECT restant_mineur FROM v_restant_engagement WHERE engagement_id=?', (e,)).fetchone()[0] == 6000

@test('CA-HC-01 : annulation sans suppression, solde restitué, événement')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Cash USD', 50000)
    d = op(c, 'DEPENSE', 3000, 'USD')
    c.execute("INSERT INTO depense (operation_id, categorie_id, nature) VALUES (?,?,'NECESSAIRE')", (d, cat(c, 'Alimentation')))
    mv(c, d, 'Cash USD', -3000, 'USD')
    assert solde(c, 'Cash USD') == 47000
    c.execute("UPDATE operation SET statut='ANNULEE', annule_le='2026-10-18T10:00:00Z', motif_annulation='erreur de saisie' WHERE id=?", (d,))
    assert solde(c, 'Cash USD') == 50000
    assert c.execute('SELECT COUNT(*) FROM operation WHERE id=?', (d,)).fetchone()[0] == 1
    ev = c.execute("SELECT motif, ancienne_valeur, nouvelle_valeur FROM evenement_historique WHERE type_evenement='ANNULATION' AND operation_id=?", (d,)).fetchone()
    assert ev[0] == 'erreur de saisie' and json.loads(ev[2])['statut'] == 'ANNULEE'
    assert raises(c, "UPDATE operation SET statut='ACTIVE', annule_le=NULL WHERE id=?", (d,), contains='CI-03')
    assert raises(c, 'DELETE FROM operation WHERE id=?', (d,), contains='CI-03')
    assert raises(c, 'DELETE FROM mouvement_compte', contains='CI-03')

@test('CA-HC-02 : modification journalisée avec ancienne et nouvelle valeur')
def _():
    c = new_db(); mk(c)
    d = op(c, 'DEPENSE', 3000, 'USD')
    c.execute("UPDATE operation SET montant_mineur = 3500, motif_modification = 'erreur de saisie' WHERE id=?", (d,))
    ev = c.execute("SELECT ancienne_valeur, nouvelle_valeur, motif FROM evenement_historique WHERE type_evenement='MODIFICATION' AND operation_id=?", (d,)).fetchone()
    assert json.loads(ev[0])['montant_mineur'] == 3000 and json.loads(ev[1])['montant_mineur'] == 3500 and ev[2] == 'erreur de saisie'
    assert c.execute("SELECT COUNT(*) FROM evenement_historique WHERE type_evenement='CREATION' AND operation_id=?", (d,)).fetchone()[0] == 1
    assert raises(c, 'UPDATE evenement_historique SET motif = NULL', contains='CI-17')
    assert raises(c, 'DELETE FROM evenement_historique', contains='CI-17')

@test('CA-AQ-01 / 02 : opération À qualifier modifie le solde, hors revenus, qualification sans second mouvement')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Airtel Money', 10000, dev='CDF')
    q = op(c, 'INCONNU', 50000, 'CDF'); mv(c, q, 'Airtel Money', 50000, 'CDF')
    assert solde(c, 'Airtel Money') == 60000
    rev = c.execute("SELECT COALESCE(SUM(o.montant_mineur),0) FROM operation o JOIN revenu r ON r.operation_id=o.id WHERE o.statut='ACTIVE'").fetchone()[0]
    assert rev == 10000
    assert c.execute('SELECT COUNT(*) FROM v_a_qualifier').fetchone()[0] == 1
    c.execute("UPDATE operation SET type_operation='REVENU', motif_modification='identifié' WHERE id=?", (q,))
    c.execute("INSERT INTO revenu (operation_id, categorie_id, nature) VALUES (?,?,'EXCEPTIONNEL')", (q, cat(c, 'Cadeau ou don')))
    assert solde(c, 'Airtel Money') == 60000
    assert c.execute('SELECT COUNT(*) FROM mouvement_compte WHERE operation_id=?', (q,)).fetchone()[0] == 1
    assert c.execute('SELECT COUNT(*) FROM v_a_qualifier').fetchone()[0] == 0
    assert c.execute("SELECT COUNT(*) FROM evenement_historique WHERE type_evenement='QUALIFICATION'").fetchone()[0] == 1
    assert raises(c, "UPDATE operation SET type_operation='DEPENSE' WHERE id=?", (q,), contains='D-04')

@test('D-03 : spécialisation incompatible avec le type de l’opération')
def _():
    c = new_db(); mk(c)
    o = op(c, 'DEPENSE', 100, 'USD')
    assert raises(c, "INSERT INTO revenu (operation_id, categorie_id, nature) VALUES (?,?,'REGULIER')", (o, cat(c, 'Salaire')), contains='D-03')
    assert raises(c, "INSERT INTO depense (operation_id, categorie_id, nature) VALUES (?,?,'UTILE')", (o, cat(c, 'Salaire')), contains='categorie')

@test('CI-01 : devise du mouvement (clé composite) et compte inactif')
def _():
    c = new_db(); mk(c)
    o = op(c, 'REVENU', 100, 'USD')
    assert raises(c, "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) VALUES (?,?,100,'CDF','2026-10-18')", (o, cid(c, 'Cash USD')), contains='FOREIGN KEY')
    c.execute("UPDATE compte SET actif=0, desactive_le='2026-10-18T10:00:00Z' WHERE nom='Banque USD'")
    assert raises(c, "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) VALUES (?,?,100,'USD','2026-10-18')", (o, cid(c, 'Banque USD')), contains='CI-01')

@test('CA-TR-14 / CI-16 : refus historisé sans opération')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Cash USD', 5000)
    n_op = c.execute('SELECT COUNT(*) FROM operation').fetchone()[0]; n_mv = c.execute('SELECT COUNT(*) FROM mouvement_compte').fetchone()[0]
    c.execute("INSERT INTO action_refusee (type_operation, compte_id, montant_mineur, devise_code, motif_refus) VALUES ('TRANSFERT',?,10000,'USD','fonds insuffisants')", (cid(c, 'Cash USD'),))
    assert c.execute('SELECT COUNT(*) FROM operation').fetchone()[0] == n_op and c.execute('SELECT COUNT(*) FROM mouvement_compte').fetchone()[0] == n_mv
    assert solde(c, 'Cash USD') == 5000
    assert raises(c, 'UPDATE action_refusee SET motif_refus = 1', contains='CI-17')
    assert raises(c, 'DELETE FROM action_refusee', contains='CI-17')

@test('CA-CO-05 / CI-11 : compte d’épargne non vide non désactivable ; un seul objectif en cours')
def _():
    c = new_db(); mk(c)
    revenu(c, 'Épargne USD', 5000)
    c.execute("INSERT INTO objectif_epargne (nom, montant_cible_mineur, devise_code, compte_epargne_id) VALUES ('Laptop',100000,'USD',?)", (cid(c, 'Épargne USD'),))
    assert raises(c, "UPDATE compte SET actif=0, desactive_le='2026-10-18T10:00:00Z' WHERE nom='Épargne USD'", contains='CI-11')
    assert raises(c, "INSERT INTO objectif_epargne (nom, montant_cible_mineur, devise_code, compte_epargne_id) VALUES ('Moto',100000,'USD',?)", (cid(c, 'Épargne USD'),))
    c.execute("INSERT INTO objectif_epargne (nom, montant_cible_mineur, devise_code, compte_epargne_id) VALUES ('Moto',100000,'USD',?)", (cid(c, 'Mobile USD'),))
    assert c.execute("SELECT est_epargne FROM compte WHERE nom='Mobile USD'").fetchone()[0] == 1

@test('CI-14 : versions de budget sans chevauchement')
def _():
    c = new_db()
    c.execute("INSERT INTO budget (libelle, portee, devise_code, periode_debut, periode_fin) VALUES ('Octobre','GLOBAL','USD','2026-10-01','2026-10-31')")
    c.execute("INSERT INTO budget_version (budget_id, numero, montant_global_mineur, valide_du) VALUES (1,1,50000,'2026-10-01')")
    assert raises(c, "INSERT INTO budget_version (budget_id, numero, montant_global_mineur, valide_du) VALUES (1,2,60000,'2026-10-15')", contains='CI-14')
    c.execute("UPDATE budget_version SET valide_au='2026-10-14' WHERE id=1")
    c.execute("INSERT INTO budget_version (budget_id, numero, montant_global_mineur, valide_du) VALUES (1,2,60000,'2026-10-15')")

@test('CI-15 : décision de doublon unique par paire')
def _():
    c = new_db(); mk(c)
    a = op(c, 'DEPENSE', 500, 'USD'); b = op(c, 'DEPENSE', 500, 'USD')
    c.execute("INSERT INTO decision_doublon (operation_a_id, operation_b_id, decision) VALUES (?,?,'LEGITIME')", (a, b))
    assert raises(c, "INSERT INTO decision_doublon (operation_a_id, operation_b_id, decision) VALUES (?,?,'FUSIONNEE')", (a, b))
    assert raises(c, "INSERT INTO decision_doublon (operation_a_id, operation_b_id, decision) VALUES (?,?,'LEGITIME')", (b, a))

@test('Intégrité référentielle : RESTRICT, utilisateur unique, montants positifs')
def _():
    c = new_db(); mk(c)
    assert raises(c, "DELETE FROM devise WHERE code='USD'")
    revenu(c, 'Cash USD', 100)
    assert raises(c, "DELETE FROM categorie WHERE nom='Salaire'")
    assert raises(c, "INSERT INTO operation (type_operation, date_operation, montant_mineur, devise_code) VALUES ('REVENU','2026-10-18',0,'USD')")
    assert raises(c, "INSERT INTO operation (type_operation, date_operation, montant_mineur, devise_code) VALUES ('REVENU','2026-10-18',-5,'USD')")
    c.execute("INSERT INTO utilisateur (id, nom_utilisateur, mot_de_passe_hash, code_recuperation_hash) VALUES (1,'gil','h','h')")
    assert raises(c, "INSERT INTO utilisateur (id, nom_utilisateur, mot_de_passe_hash, code_recuperation_hash) VALUES (2,'x','h','h')")

@test('Données initiales : devises, catégories, paramètres')
def _():
    c = new_db()
    assert c.execute('SELECT code, decimales FROM devise ORDER BY code').fetchall() == [('CDF', 0), ('USD', 2)]
    assert c.execute('SELECT COUNT(*) FROM categorie').fetchone()[0] == 12
    assert c.execute("SELECT valeur FROM parametre WHERE cle='tolerance_doublon_jours'").fetchone()[0] == '1'

@test('V-07 : compte multi-devises (USD + CDF), devise non tenue refusée, conversion interne')
def _():
    c = new_db(); mk(c); init_taux(c)
    cp = add_compte(c, 'Compte mixte', 'BANQUE', 'USD', 10000)
    c.execute("INSERT INTO compte_devise (compte_id, devise_code, solde_initial_mineur) VALUES (?,'CDF',0)", (cp,))
    assert raises(c, "INSERT INTO compte_devise (compte_id, devise_code) VALUES (?,'CDF')", (cp,))
    revenu(c, 'Compte mixte', 4000000, dev='CDF')
    rows = dict(c.execute("SELECT devise_code, solde_mineur FROM v_solde_compte WHERE nom='Compte mixte'").fetchall())
    assert rows == {'USD': 10000, 'CDF': 4000000}
    # un compte USD seul refuse un mouvement CDF
    assert raises(c, "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) VALUES (?,?,?,?,?)",
                  (op(c, 'REVENU', 100, 'CDF'), cid(c, 'Cash USD'), 100, 'CDF', '2026-10-18'))
    # transfert interne USD -> CDF dans le même compte
    t = op(c, 'TRANSFERT', 5000, 'USD')
    c.execute('INSERT INTO transfert (operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) VALUES (?,?,?,?,?)', (t, cp, 'USD', cp, 'CDF'))
    assert raises(c, 'INSERT INTO transfert (operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) VALUES (?,?,?,?,?)', (op(c, 'TRANSFERT', 1, 'USD'), cp, 'USD', cp, 'USD'))
    pat = dict(c.execute('SELECT devise_code, patrimoine_mineur FROM v_patrimoine_devise').fetchall())
    assert pat['CDF'] == 4000000

ok = sum(1 for r in results if r[1])
for name, good, msg in results:
    print(('OK   ' if good else 'ECHEC'), name, ('— ' + msg) if msg else '')
print(f'\n{ok}/{len(results)} tests réussis (SQLite {sqlite3.sqlite_version})')
sys.exit(0 if ok == len(results) else 1)
