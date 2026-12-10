package fr.famille.gardien

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.time.ZonedDateTime

/**
 * Le service d'accessibilité : il voit quelle appli passe au premier plan et, si elle est
 * verrouillée, pose aussitôt un rideau par-dessus (une fenêtre d'accessibilité, que HyperOS ne
 * peut pas refuser), renvoie à l'accueil et affiche l'écran d'attente. Tant que l'appli reste
 * devant (HyperOS refuse parfois l'écran d'attente pendant une animation d'ouverture), il
 * réessaie toutes les 1,5 seconde. Il revérifie aussi toutes les 20 secondes (une demande ou une
 * plage qui se termine, minuit) et à chaque réglage changé.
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

    /**
     * Toutes les 2 secondes, l'appli vraiment devant (données d'utilisation) : Android oublie
     * parfois de prévenir le service quand une appli revient devant. Chrome est laissé aux
     * événements, qui savent reconnaître une PWA (le jeu).
     */
    private val veille = object : Runnable {
        override fun run() {
            val reel = Appareil.premierPlanReel(this@GardienService)
            if (reel != null && reel != premierPlan && reel != packageName && reel != Appareil.CHROME && !reel.startsWith("org.chromium.webapk")) {
                Log.d(TAG, "premier plan (utilisation) : $reel")
                premierPlan = reel
                if (!verifier(reel)) cacherRideau()
            }
            main.postDelayed(this, 2_000)
        }
    }

    override fun onServiceConnected() {
        enMarche = true
        stockage = Stockage(this)
        recharger()
        stockage.prefs.registerOnSharedPreferenceChangeListener(this)
        main.postDelayed(tic, 20_000)
        main.postDelayed(veille, 2_000)
        Log.i(TAG, "service connecté ; jamais bloquées : $jamais")
    }

    override fun onDestroy() {
        enMarche = false
        cacherRideau()
        main.removeCallbacks(tic)
        main.removeCallbacks(veille)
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
        if (!estUneActivite(paquet, classe)) {
            Log.v(TAG, "ignoré : $paquet/$classe")
            return
        }
        if (paquet.startsWith("org.chromium.webapk")) derniereWebapk = paquet
        // Une PWA s'affiche dans Chrome (activité « WebApk ») : on la juge sous le nom de sa PWA.
        val effectif = if (paquet == Appareil.CHROME && classe.contains("WebApk", ignoreCase = true)) derniereWebapk ?: paquet else paquet
        if (effectif != premierPlan) Log.d(TAG, "premier plan : $effectif ($paquet/$classe)")
        premierPlan = effectif
        if (!verifier(effectif)) cacherRideau()
    }

    private fun estUneActivite(paquet: String, classe: String): Boolean = activites.getOrPut("$paquet/$classe") {
        classe.isNotEmpty() && runCatching { packageManager.getActivityInfo(ComponentName(paquet, classe), 0) }.isSuccess
    }

    /** Rend vrai si l'appli est bloquée (et lance le blocage). */
    private fun verifier(paquet: String): Boolean {
        val v = Regles.decider(paquet, regles[paquet], stockage.etat, ZonedDateTime.now(), jamais)
        if (v.ouverte) return false
        Log.i(TAG, "bloquée : $paquet (${v.pourquoi})")
        montrerRideau(paquet)
        performGlobalAction(GLOBAL_ACTION_HOME)
        // Le retour à l'accueil arrive un peu plus tard (touche simulée) : sinon l'accueil
        // passerait par-dessus l'écran d'attente.
        main.removeCallbacks(afficherAttente)
        attente = paquet
        main.postDelayed(afficherAttente, 500)
        // Toujours devant dans 1,5 s (accueil ou écran d'attente refusés) : on recommence.
        main.removeCallbacks(reessayer)
        main.postDelayed(reessayer, 1_500)
        return true
    }

    private val reessayer = Runnable {
        val p = premierPlan
        if (p != null && p == attente) {
            Log.i(TAG, "toujours devant : $p, on recommence")
            verifier(p)
        }
    }

    /** Le rideau : une fenêtre plein écran par-dessus l'appli bloquée, en attendant l'écran d'attente. */
    private var rideau: View? = null

    private fun montrerRideau(paquet: String) {
        if (rideau != null) return
        val d = resources.displayMetrics.density
        val titre = TextView(this).apply {
            text = BlocageActivity.T.attend.format(Appareil.nom(this@GardienService, paquet))
            textSize = 34f
            setTextColor(Ui.ENCRE)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, (24 * d).toInt())
        }
        val retour = Button(this).apply {
            text = BlocageActivity.T.retour
            textSize = 24f
            isAllCaps = false
            setTextColor(Ui.ENCRE)
            background = GradientDrawable().apply {
                cornerRadius = 28 * d
                setColor(Ui.GRIS)
            }
            setPadding((28 * d).toInt(), (16 * d).toInt(), (28 * d).toInt(), (16 * d).toInt())
            setOnClickListener { performGlobalAction(GLOBAL_ACTION_HOME) }
        }
        val vue = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Ui.PAPIER)
            setPadding((32 * d).toInt(), 0, (32 * d).toInt(), 0)
            addView(titre)
            addView(retour)
        }
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.OPAQUE,
        )
        runCatching { getSystemService(WindowManager::class.java).addView(vue, params) }
            .onSuccess { rideau = vue }
            .onFailure { Log.w(TAG, "rideau impossible", it) }
    }

    private fun cacherRideau() {
        val v = rideau ?: return
        rideau = null
        runCatching { getSystemService(WindowManager::class.java).removeView(v) }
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
