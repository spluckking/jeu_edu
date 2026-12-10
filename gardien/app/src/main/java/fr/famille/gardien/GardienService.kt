package fr.famille.gardien

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Intent
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import java.time.ZonedDateTime

/**
 * Le service d'accessibilité : il voit quelle appli passe au premier plan et, si elle est
 * verrouillée, renvoie à l'accueil et affiche l'écran de blocage. Il revérifie toutes les
 * 20 secondes (une demande ou une plage qui se termine, minuit) et à chaque réglage changé.
 */
class GardienService : AccessibilityService(), SharedPreferences.OnSharedPreferenceChangeListener {
    private lateinit var stockage: Stockage
    private val main = Handler(Looper.getMainLooper())
    private var jamais: Set<String> = emptySet()
    private var regles: Map<String, Regle> = emptyMap()
    private var premierPlan: String? = null
    private var derniereWebapk: String? = null
    private val activites = HashMap<String, Boolean>()

    private var tours = 0
    private val tic = object : Runnable {
        override fun run() {
            // Toutes les 5 minutes, on refait la liste de ce qui n'est jamais bloqué (le jeu a pu être réinstallé).
            if (++tours % 15 == 0) recharger()
            premierPlan?.let { verifier(it) }
            main.postDelayed(this, 20_000)
        }
    }

    override fun onServiceConnected() {
        enMarche = true
        stockage = Stockage(this)
        recharger()
        stockage.prefs.registerOnSharedPreferenceChangeListener(this)
        main.postDelayed(tic, 20_000)
        Log.i(TAG, "service connecté ; jamais bloquées : $jamais")
    }

    override fun onDestroy() {
        enMarche = false
        main.removeCallbacks(tic)
        if (::stockage.isInitialized) stockage.prefs.unregisterOnSharedPreferenceChangeListener(this)
        super.onDestroy()
    }

    override fun onSharedPreferenceChanged(p: SharedPreferences?, cle: String?) {
        if (cle == "regles") regles = stockage.regles
        premierPlan?.let { main.post { verifier(it) } }
    }

    private fun recharger() {
        jamais = Appareil.jamaisBloquees(this)
        regles = stockage.regles
    }

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        if (e.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val paquet = e.packageName?.toString() ?: return
        val classe = e.className?.toString() ?: ""
        // Seules les vraies activités comptent (pas les menus, toasts ni claviers).
        if (!estUneActivite(paquet, classe)) return
        if (paquet.startsWith("org.chromium.webapk")) derniereWebapk = paquet
        // Une PWA s'affiche dans Chrome (activité « WebApk ») : on la juge sous le nom de sa PWA.
        val effectif = if (paquet == Appareil.CHROME && classe.contains("WebApk", ignoreCase = true)) derniereWebapk ?: paquet else paquet
        if (effectif != premierPlan) Log.d(TAG, "premier plan : $effectif ($paquet/$classe)")
        premierPlan = effectif
        verifier(effectif)
    }

    private fun estUneActivite(paquet: String, classe: String): Boolean = activites.getOrPut("$paquet/$classe") {
        classe.isNotEmpty() && runCatching { packageManager.getActivityInfo(ComponentName(paquet, classe), 0) }.isSuccess
    }

    private fun verifier(paquet: String) {
        val v = Regles.decider(paquet, regles[paquet], stockage.etat, ZonedDateTime.now(), jamais)
        if (v.ouverte) return
        Log.i(TAG, "bloquée : $paquet (${v.pourquoi})")
        premierPlan = packageName
        performGlobalAction(GLOBAL_ACTION_HOME)
        // Le retour à l'accueil arrive un peu plus tard (touche simulée) : sinon l'accueil
        // passerait par-dessus l'écran d'attente.
        main.removeCallbacks(afficherAttente)
        attente = paquet
        main.postDelayed(afficherAttente, 500)
    }

    private var attente = ""
    private val afficherAttente = Runnable {
        startActivity(
            Intent(this, BlocageActivity::class.java)
                .putExtra(BlocageActivity.PAQUET, attente)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        )
    }

    override fun onInterrupt() {}

    companion object {
        const val TAG = "Gardien"

        /** Vrai seulement si le service tourne vraiment dans ce processus (pas seulement activé). */
        @Volatile var enMarche = false
    }
}
