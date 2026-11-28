plugins {
  id("com.android.application")
}

android {
  namespace = "tr.bel.ilgin.tasocagi"
  compileSdk = 35

  defaultConfig {
    applicationId = "tr.bel.ilgin.tasocagi"
    minSdk = 24
    targetSdk = 35
    versionCode = 251
    versionName = "2.5.1"
  }

  signingConfigs {
    create("release") {
      val ksPath = System.getenv("TASOCAGI_KEYSTORE_PATH")
      if (!ksPath.isNullOrBlank()) {
        storeFile = file(ksPath)
        storePassword = System.getenv("TASOCAGI_KEYSTORE_PASS")
        keyAlias = System.getenv("TASOCAGI_KEY_ALIAS")
        keyPassword = System.getenv("TASOCAGI_KEY_PASS")
      }
    }
  }

  buildTypes {
    release {
      isMinifyEnabled = false
      if (!System.getenv("TASOCAGI_KEYSTORE_PATH").isNullOrBlank()) {
        signingConfig = signingConfigs.getByName("release")
      } else {
        signingConfig = signingConfigs.getByName("debug")
      }
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  buildFeatures {
    buildConfig = true
  }
}

kotlin {
  jvmToolchain(17)
}

dependencies {
  implementation("androidx.core:core-ktx:1.15.0")
  implementation("androidx.appcompat:appcompat:1.7.0")
  implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
  testImplementation("junit:junit:4.13.2")
}
