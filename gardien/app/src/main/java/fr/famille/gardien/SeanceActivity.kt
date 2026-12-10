package fr.famille.gardien

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import fr.famille.gardien.Ui.bouton
import fr.famille.gardien.Ui.page
import fr.famille.gardien.Ui.texte
import fr.famille.gardien.Ui.titre
import java.time.LocalDate

/**
 * Ouverte par le jeu (« Ouvrir mes applis ») avec l'adresse
 * jeu-edu-gardien://seance?jour=AAAA-MM-JJ&sig=… : si la signature est juste et la date est
 * aujourd'hui, les applis du groupe « séance du jour » s'ouvrent jusqu'à minuit.
 */
class SeanceActivity : Activity() {
    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        traiter(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        traiter(intent)
    }

    private fun traiter(i: Intent) {
        val stockage = Stockage(this)
        val adresse = i.data
        val jour = adresse?.getQueryParameter("jour")
        val r = Signature.examiner(stockage.cleJeuSiPresente(), jour, adresse?.getQueryParameter("sig"), LocalDate.now())
        Log.i(GardienService.TAG, "lien du jeu : $jour → $r")
        if (r == Signature.Resultat.ACCEPTEE) stockage.changerEtat { Seance.accepter(it, jour!!, LocalDate.now()) ?: it }
        val p = page()
        when (r) {
            Signature.Resultat.ACCEPTEE -> {
                p.addView(titre(T.bravo))
                p.addView(texte(T.ouvertes))
            }
            Signature.Resultat.PAS_AUJOURDHUI -> p.addView(texte(T.autreJour))
            Signature.Resultat.FAUSSE -> p.addView(texte(T.fausse))
            Signature.Resultat.PAS_DE_CLE -> p.addView(texte(T.pasReglee))
        }
        p.addView(bouton(T.ok, Ui.VERT) {
            startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            finishAndRemoveTask()
        })
    }

    /** Les textes que l'enfant lit (à valider par le parent, voir A_VALIDER.md). */
    object T {
        const val bravo = "Bravo !"
        const val ouvertes = "Ta séance du jour est finie. Tes applis sont ouvertes jusqu’à ce soir."
        const val autreJour = "Ce bouton date d’un autre jour. Finis la séance d’aujourd’hui dans la fête foraine."
        const val fausse = "Ce bouton ne marche pas. Demande à papa ou maman."
        const val pasReglee = "L’appli gardienne n’est pas encore réglée. Demande à papa ou maman."
        const val ok = "Super !"
    }
}
