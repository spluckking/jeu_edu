package fr.famille.gardien

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.inputmethod.InputMethodManager
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.os.Process

/** Ce que le gardien apprend de la tablette : applis installées, accueil, jeu, état du service. */
object Appareil {
    /** L'adresse du jeu : sa PWA installée (WebAPK) n'est jamais bloquée. */
    const val PORTEE_JEU = "spluckking.github.io/jeu_edu/"
    const val CHROME = "com.android.chrome"

    data class Appli(val paquet: String, val nom: String)

    /** Les applis qu'on peut lancer depuis l'accueil, par ordre alphabétique. */
    fun applisLancables(c: Context): List<Appli> {
        val pm = c.packageManager
        val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return pm.queryIntentActivities(i, 0)
            .map { it.activityInfo.packageName }
            .distinct()
            .filter { it != c.packageName }
            .map { Appli(it, nom(c, it)) }
            .sortedBy { it.nom.lowercase() }
    }

    fun nom(c: Context, paquet: String): String = runCatching {
        val pm = c.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(paquet, 0)).toString()
    }.getOrDefault(paquet)

    /** Les PWA installées (WebAPK) dont l'adresse est celle du jeu. */
    fun paquetsDuJeu(c: Context): Set<String> {
        val pm = c.packageManager
        return pm.getInstalledApplications(PackageManager.GET_META_DATA)
            .filter { it.packageName.startsWith("org.chromium.webapk") }
            .filter { a ->
                val b = a.metaData ?: return@filter false
                listOf("org.chromium.webapk.shell_apk.scope", "org.chromium.webapk.shell_apk.startUrl").any { (b.getString(it) ?: "").contains(PORTEE_JEU) }
            }
            .map { it.packageName }
            .toSet()
    }

    /**
     * Ce qui n'est jamais bloqué : le gardien, l'accueil, la barre système, les claviers, le
     * téléphone, Family Link, les fenêtres du système, et le jeu.
     */
    fun jamaisBloquees(c: Context): Set<String> {
        val pm = c.packageManager
        val s = mutableSetOf(
            c.packageName, "android", "com.android.systemui", "com.miui.home", "com.mi.android.globallauncher",
            "com.google.android.apps.kids.familylinkhelper", "com.google.android.gms",
            "com.google.android.permissioncontroller", "com.android.permissioncontroller",
            "com.miui.securitycenter", "com.lbe.security.miui", "com.android.packageinstaller",
            "com.google.android.packageinstaller", "com.miui.packageinstaller",
            "com.android.phone", "com.android.server.telecom", "com.android.incallui",
        )
        pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0).forEach { s += it.activityInfo.packageName }
        c.getSystemService(InputMethodManager::class.java)?.enabledInputMethodList?.forEach { s += it.packageName }
        runCatching { c.getSystemService(TelecomManager::class.java)?.defaultDialerPackage }.getOrNull()?.let { s += it }
        s += paquetsDuJeu(c)
        // Sur Xiaomi, les Paramètres ont un écran d'accueil de secours : ils restent protégés.
        return s - Regles.PROTEGEES
    }

    fun estSysteme(c: Context, paquet: String): Boolean = runCatching {
        (c.packageManager.getApplicationInfo(paquet, 0).flags and ApplicationInfo.FLAG_SYSTEM) != 0
    }.getOrDefault(false)

    /** Activé dans les réglages d'accessibilité (il peut l'être sans tourner : voir enMarche). */
    fun serviceActive(c: Context): Boolean {
        val actifs = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val moi = ComponentName(c, GardienService::class.java)
        return actifs.split(':').any { ComponentName.unflattenFromString(it) == moi }
    }

    /** Activé et vraiment en marche. Après un arrêt forcé, Android le laisse activé sans le relancer. */
    fun serviceActif(c: Context): Boolean = serviceActive(c) && GardienService.enMarche

    /** Le parent a accordé « Accès aux données d'utilisation ». */
    fun accesUtilisation(c: Context): Boolean {
        val ops = c.getSystemService(AppOpsManager::class.java)
        return ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED
    }

    /** L'appli dont une activité est passée devant en dernier (5 dernières minutes), ou null. */
    fun premierPlanReel(c: Context): String? {
        if (!accesUtilisation(c)) return null
        val maintenant = System.currentTimeMillis()
        val evenements = c.getSystemService(UsageStatsManager::class.java).queryEvents(maintenant - 300_000, maintenant)
        val e = UsageEvents.Event()
        var dernier: String? = null
        while (evenements.hasNextEvent()) {
            evenements.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) dernier = e.packageName
        }
        return dernier
    }

    fun adminActif(c: Context): Boolean =
        c.getSystemService(DevicePolicyManager::class.java).isAdminActive(ComponentName(c, AdminRecepteur::class.java))
}
