package fr.famille.gardien

import android.app.Activity
import android.app.AlertDialog
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.CheckBox
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.Toast
import fr.famille.gardien.Ui.bouton
import fr.famille.gardien.Ui.champCode
import fr.famille.gardien.Ui.dp
import fr.famille.gardien.Ui.page
import fr.famille.gardien.Ui.texte
import fr.famille.gardien.Ui.titre
import java.text.DateFormat
import java.util.Date

/**
 * Les réglages parent : derrière le code parent (créé au premier lancement). Tant que les
 * réglages sont ouverts, la tablette est entièrement débloquée (Paramètres compris), au plus
 * SESSION minutes ; « Fermer les réglages » referme tout.
 */
class ReglagesActivity : Activity() {
    private lateinit var stockage: Stockage

    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        stockage = Stockage(this)
    }

    override fun onResume() {
        super.onResume()
        when {
            !stockage.aUnCodeParent -> creerCode()
            System.currentTimeMillis() < stockage.etat.parentJusqua -> reglages()
            else -> demanderCode()
        }
    }

    private fun creerCode() {
        val p = page()
        p.addView(titre("Bienvenue dans le gardien"))
        p.addView(texte("Choisis un code parent de 4 à 8 chiffres. Il sera demandé pour tout réglage, pour ouvrir le Play Store ou les Paramètres, et pour désactiver le gardien.", 20f))
        val a = champCode("Nouveau code")
        val b = champCode("Le même code, encore une fois")
        val erreur = texte("", 20f)
        p.addView(a)
        p.addView(b)
        p.addView(erreur)
        p.addView(bouton("Enregistrer le code", Ui.VERT) {
            val code = a.text.toString()
            when {
                !CodeParent.valide(code) -> erreur.text = "Le code doit avoir de 4 à 8 chiffres."
                code != b.text.toString() -> erreur.text = "Les deux codes ne sont pas pareils."
                else -> {
                    stockage.definirCodeParent(code)
                    ouvrirSession()
                    reglages()
                }
            }
        })
    }

    private fun demanderCode() {
        val p = page()
        p.addView(titre("Réglages parent"))
        val champ = champCode()
        val erreur = texte("", 20f)
        p.addView(champ)
        p.addView(erreur)
        p.addView(bouton("Ouvrir", Ui.VERT) {
            if (stockage.codeParentJuste(champ.text.toString())) {
                ouvrirSession()
                reglages()
            } else {
                erreur.text = "Ce n’est pas le bon code."
                champ.text.clear()
            }
        })
        p.addView(bouton("Retour à l’accueil", Ui.GRIS) { fermer() })
    }

    private fun ouvrirSession() = stockage.changerEtat { it.copy(parentJusqua = System.currentTimeMillis() + SESSION * 60_000L) }

    private fun fermer() {
        stockage.changerEtat { it.copy(parentJusqua = 0) }
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finishAndRemoveTask()
    }

    private fun heure(ms: Long) = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(ms))

    private fun reglages() {
        val p = page(1100)
        val e = stockage.etat
        val maintenant = System.currentTimeMillis()
        p.addView(titre("Réglages parent"))
        p.addView(texte("Tablette entièrement ouverte jusqu’à ${heure(e.parentJusqua)} (Paramètres et Play Store compris).", 18f))
        p.addView(bouton("Fermer les réglages", Ui.VERT) { fermer() })

        // État du gardien.
        p.addView(titre("Le gardien", 26f))
        val service = Appareil.serviceActif(this)
        p.addView(texte(when {
            service -> "✓ Service d’accessibilité actif : le gardien surveille."
            Appareil.serviceActive(this) -> "✗ Le gardien a été arrêté (applis récentes vidées, ou arrêt forcé) : rien n’est bloqué. Dans les réglages d’accessibilité, désactivez puis réactivez Gardien."
            else -> "✗ Service d’accessibilité inactif : rien n’est bloqué."
        }, 20f, false))
        if (!service) p.addView(bouton("Ouvrir les réglages d’accessibilité", Ui.ORANGE, 20f) {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        })
        val utilisation = Appareil.accesUtilisation(this)
        p.addView(texte(if (utilisation) "✓ Accès aux données d’utilisation : le gardien voit toujours quelle appli est devant." else "✗ Accès aux données d’utilisation refusé : une appli peut parfois passer entre les mailles.", 20f, false))
        if (!utilisation) p.addView(bouton("Autoriser l’accès aux données d’utilisation", Ui.ORANGE, 20f) {
            startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        })
        val admin = Appareil.adminActif(this)
        p.addView(texte(if (admin) "✓ Protection contre la désinstallation active." else "✗ Protection contre la désinstallation inactive.", 20f, false))
        p.addView(bouton(if (admin) "Retirer la protection (pour désinstaller)" else "Activer la protection", if (admin) Ui.GRIS else Ui.ORANGE, 20f) {
            val composant = ComponentName(this, AdminRecepteur::class.java)
            if (admin) {
                getSystemService(DevicePolicyManager::class.java).removeActiveAdmin(composant)
                p.postDelayed({ reglages() }, 500)
            } else {
                startActivity(
                    Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                        .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, composant)
                        .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, "Empêche de désinstaller le gardien sans le code parent."),
                )
            }
        })
        if (e.suspendu) p.addView(texte("⏸ Le gardien est suspendu : rien n’est bloqué.", 20f, false))
        p.addView(bouton(if (e.suspendu) "Reprendre le gardien" else "Suspendre le gardien", Ui.GRIS, 20f) {
            stockage.changerEtat { it.copy(suspendu = !it.suspendu) }
            reglages()
        })
        if (maintenant < e.toutDebloqueJusqua) {
            p.addView(texte("Tout est débloqué jusqu’à ${heure(e.toutDebloqueJusqua)} (sauf Paramètres et Play Store).", 20f, false))
            p.addView(bouton("Arrêter le déblocage", Ui.GRIS, 20f) {
                stockage.changerEtat { it.copy(toutDebloqueJusqua = 0) }
                reglages()
            })
        } else {
            p.addView(bouton("Tout débloquer pendant 1 h", Ui.GRIS, 20f) {
                stockage.changerEtat { it.copy(toutDebloqueJusqua = System.currentTimeMillis() + 3_600_000L) }
                reglages()
            })
        }
        if (e.seanceJour != null) p.addView(texte("Dernière séance du jour finie : ${e.seanceJour}.", 18f, false))

        // Le code du jeu.
        p.addView(titre("Code pour le jeu", 26f))
        p.addView(texte("À recopier dans l’espace parent du jeu, section « Appli gardienne ». Le jeu s’en sert pour prouver que la séance du jour est finie.", 18f, false))
        p.addView(titre(Signature.lisible(stockage.cleJeu()), 40f).apply { setTextIsSelectable(true) })
        p.addView(bouton("Créer un nouveau code (l’ancien ne marchera plus)", Ui.GRIS, 18f) {
            AlertDialog.Builder(this)
                .setMessage("Créer un nouveau code ? Il faudra le recopier dans le jeu.")
                .setPositiveButton("Oui") { _, _ -> stockage.nouvelleCleJeu(); reglages() }
                .setNegativeButton("Non", null)
                .show()
        })

        // Les applis.
        p.addView(titre("Les applis", 26f))
        p.addView(texte("Cochez une ou plusieurs façons d’ouvrir chaque appli : l’appli s’ouvre dès que l’une le permet. Sans case cochée, l’appli n’est pas surveillée.", 18f, false))
        val jamais = Appareil.jamaisBloquees(this)
        val regles = stockage.regles.toMutableMap()
        for (a in Appareil.applisLancables(this)) p.addView(ligneAppli(a, jamais, regles))

        // Code parent.
        p.addView(titre("Code parent", 26f))
        p.addView(bouton("Changer le code parent", Ui.GRIS, 20f) { changerCode() })
        p.addView(texte("Pour désinstaller le gardien : retirez la protection ci-dessus, puis désinstallez-le comme une autre appli pendant que les réglages sont ouverts. Voir gardien/LISEZ-MOI.md.", 16f, false))
    }

    private fun ligneAppli(a: Appareil.Appli, jamais: Set<String>, regles: MutableMap<String, Regle>): LinearLayout {
        val bloc = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(10), 0, dp(10))
        }
        bloc.addView(texte(a.nom, 22f, false))
        when {
            a.paquet in jamais -> {
                bloc.addView(texte("Jamais bloquée (le jeu, l’accueil, le téléphone ou le système).", 16f, false))
                return bloc
            }
            a.paquet in Regles.PROTEGEES -> {
                bloc.addView(texte("Toujours fermée sans le code parent.", 16f, false))
                return bloc
            }
        }
        val resume = texte("", 16f, false)
        val cases = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val boites = mutableMapOf<Mode, CheckBox>()
        fun afficher() {
            val r = regles[a.paquet] ?: Regle()
            for ((m, b) in boites) b.isChecked = m in r.modes
            resume.text = when {
                r.modes.isEmpty() -> "Non surveillée."
                Mode.HORAIRE in r.modes -> "Horaire : " + (Horaires.ecrire(r.plages).ifEmpty { "aucune plage" })
                else -> ""
            }
        }
        for ((mode, nom) in NOMS_MODES) {
            val b = CheckBox(this).apply {
                text = nom
                textSize = 18f
                setPadding(dp(4), 0, dp(20), 0)
                setOnClickListener {
                    val r = regles[a.paquet] ?: Regle()
                    val nouvelle = r.copy(modes = Regles.basculer(r.modes, mode, isChecked))
                    regles[a.paquet] = nouvelle
                    stockage.regles = regles
                    afficher()
                    if (mode == Mode.HORAIRE && isChecked) horaire(a, regles) { afficher() }
                }
            }
            boites[mode] = b
            cases.addView(b)
        }
        bloc.addView(HorizontalScrollView(this).apply { addView(cases) })
        bloc.addView(Ui.run { ligne(resume) })
        bloc.addView(bouton("Modifier l’horaire", Ui.GRIS, 16f) { horaire(a, regles) { afficher() } }.apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        })
        afficher()
        return bloc
    }

    private fun horaire(a: Appareil.Appli, regles: MutableMap<String, Regle>, apres: () -> Unit) {
        val champ = EditText(this).apply {
            textSize = 20f
            setText(Horaires.ecrire(regles[a.paquet]?.plages ?: emptyList()))
            hint = "mer 14h-16h, sam 10h-12h"
        }
        AlertDialog.Builder(this)
            .setTitle("Horaire de ${a.nom}")
            .setMessage("Une plage par jour, séparées par des virgules. Exemple : mer 14h-16h, sam 10h-12h30")
            .setView(champ)
            .setPositiveButton("Enregistrer") { _, _ ->
                val plages = Horaires.lire(champ.text.toString())
                if (plages == null) {
                    Toast.makeText(this, "Horaire mal écrit : rien n’a changé.", Toast.LENGTH_LONG).show()
                } else {
                    val r = regles[a.paquet] ?: Regle()
                    regles[a.paquet] = r.copy(plages = plages, modes = if (plages.isEmpty()) r.modes else Regles.basculer(r.modes, Mode.HORAIRE, true))
                    stockage.regles = regles
                }
                apres()
            }
            .setNegativeButton("Annuler") { _, _ -> apres() }
            .show()
    }

    private fun changerCode() {
        val a = champCode("Nouveau code")
        val b = champCode("Encore une fois")
        val colonne = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(8), dp(24), 0)
            addView(a)
            addView(b)
        }
        AlertDialog.Builder(this)
            .setTitle("Changer le code parent")
            .setView(colonne)
            .setPositiveButton("Enregistrer") { _, _ ->
                val code = a.text.toString()
                val msg = when {
                    !CodeParent.valide(code) -> "Le code doit avoir de 4 à 8 chiffres : rien n’a changé."
                    code != b.text.toString() -> "Les deux codes ne sont pas pareils : rien n’a changé."
                    else -> { stockage.definirCodeParent(code); "Nouveau code enregistré." }
                }
                Toast.makeText(this, msg, Toast.LENGTH_LONG).show()
            }
            .setNegativeButton("Annuler", null)
            .show()
    }

    companion object {
        const val SESSION = 15
        val NOMS_MODES = listOf(
            Mode.TOUJOURS_PERMISE to "Toujours permise",
            Mode.HORAIRE to "Horaire",
            Mode.SEANCE to "Séance du jour",
            Mode.DEMANDE to "Sur demande",
            Mode.TOUJOURS_BLOQUEE to "Toujours bloquée",
        )
    }
}
