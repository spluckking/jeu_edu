package fr.famille.gardien

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.window.OnBackInvokedDispatcher
import fr.famille.gardien.Ui.bouton
import fr.famille.gardien.Ui.champCode
import fr.famille.gardien.Ui.page
import fr.famille.gardien.Ui.texte
import fr.famille.gardien.Ui.titre
import java.time.ZonedDateTime

/**
 * L'écran qui s'affiche quand une appli attend : il dit gentiment pourquoi, et comment l'ouvrir.
 * « Demander à papa ou maman » : le parent tape son code et choisit une durée.
 */
class BlocageActivity : Activity() {
    private lateinit var stockage: Stockage
    private var paquet = ""

    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        stockage = Stockage(this)
        // Retour : à l'accueil (avant Android 13, « retour » ferme l'écran, l'appli est déjà derrière l'accueil).
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { versLAccueil() }
        }
        lire(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        lire(intent)
    }

    private fun lire(i: Intent) {
        paquet = i.getStringExtra(PAQUET) ?: ""
        accueil()
    }

    private fun accueil() {
        val nom = Appareil.nom(this, paquet)
        val v = Regles.decider(paquet, stockage.regles[paquet], stockage.etat, ZonedDateTime.now(), emptySet())
        if (v.ouverte) {
            // Débloquée entre-temps (horaire, séance finie…) : on la rouvre.
            ouvrirLAppli()
            return
        }
        val p = page()
        if (v.pourquoi == Pourquoi.PROTEGEE) {
            p.addView(titre(T.reserveeAuxParents.format(nom)))
            p.addView(texte(T.demandePourOuvrir))
        } else {
            p.addView(titre(T.attend.format(nom)))
            if (Mode.TOUJOURS_BLOQUEE in v.modes) p.addView(texte(T.fermee))
            if (Mode.SEANCE in v.modes) p.addView(texte(T.seance))
            v.prochaine?.let { p.addView(texte(Horaires.disponible(it) + ".")) }
        }
        if (Mode.DEMANDE in v.modes || v.pourquoi == Pourquoi.PROTEGEE) p.addView(bouton(T.demander) { code() })
        p.addView(bouton(T.retour, Ui.GRIS) { versLAccueil() })
    }

    private fun code() {
        val p = page()
        p.addView(titre(T.codeTitre))
        val champ = champCode()
        val erreur = texte("", 20f)
        p.addView(champ)
        p.addView(erreur)
        p.addView(bouton(T.valider, Ui.VERT) {
            if (stockage.codeParentJuste(champ.text.toString())) duree() else {
                erreur.text = T.mauvaisCode
                champ.text.clear()
            }
        })
        p.addView(bouton(T.annuler, Ui.GRIS) { accueil() })
        champ.requestFocus()
    }

    private fun duree() {
        val p = page()
        p.addView(titre(T.combien.format(Appareil.nom(this, paquet))))
        for ((libelle, minutes) in listOf("15 min" to 15, "30 min" to 30, "1 h" to 60)) {
            p.addView(bouton(libelle, Ui.VERT) {
                val fin = System.currentTimeMillis() + minutes * 60_000L
                stockage.changerEtat { it.copy(demandes = it.demandes + (paquet to fin)) }
                ouvrirLAppli()
            })
        }
        p.addView(bouton(T.annuler, Ui.GRIS) { accueil() })
    }

    private fun ouvrirLAppli() {
        packageManager.getLaunchIntentForPackage(paquet)?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        finish()
    }

    private fun versLAccueil() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    /** Les textes que l'enfant lit (à valider par le parent, voir A_VALIDER.md). */
    object T {
        const val attend = "%s se repose pour l’instant"
        const val fermee = "Cette appli reste fermée pour le moment."
        const val seance = "Termine ta séance du jour dans la fête foraine : elle s’ouvrira jusqu’à ce soir."
        const val reserveeAuxParents = "%s, c’est pour les parents"
        const val demandePourOuvrir = "Pour l’ouvrir, demande à papa ou maman."
        const val demander = "Demander à papa ou maman"
        const val retour = "Retour à l’accueil"
        const val codeTitre = "Code de papa ou maman"
        const val valider = "Valider"
        const val annuler = "Annuler"
        const val mauvaisCode = "Ce n’est pas le bon code."
        const val combien = "Ouvrir %s pendant…"
    }

    companion object {
        const val PAQUET = "paquet"
    }
}
