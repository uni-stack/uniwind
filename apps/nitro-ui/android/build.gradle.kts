plugins {
  id("com.android.application") version "8.13.2" apply false
  id("com.android.library") version "8.13.2" apply false
  id("org.jetbrains.kotlin.android") version "2.2.0" apply false
}

// NitroUI's JavaScript bundle task only tracks the app and NitroUI packages,
// so Uniwind changes in this workspace would otherwise leave a stale bundle.
project(":runtime") {
  tasks.matching { it.name.startsWith("bundle") && it.name.endsWith("JavaScript") }.configureEach {
    inputs.files(rootProject.fileTree("../../../packages/uniwind") {
      include("src/**", "dist/nitro-ui/**", "package.json")
    })
  }
}
