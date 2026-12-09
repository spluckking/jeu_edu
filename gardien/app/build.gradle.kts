plugins {
    id("com.android.application")
}

android {
    namespace = "fr.famille.gardien"
    compileSdk = 36

    defaultConfig {
        applicationId = "fr.famille.gardien"
        minSdk = 29
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        // Une appli en français seulement : pas de traduction.
        disable += setOf("SetTextI18n", "OldTargetApi", "GradleDependency")
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
