import org.springframework.boot.gradle.plugin.SpringBootPlugin

plugins {
    // The Kotlin version that Spring Boot manages. Move the two together.
    kotlin("jvm") version "2.4.21"
    kotlin("plugin.spring") version "2.4.21"
    id("org.springframework.boot") version "4.2.1"
    jacoco
}

repositories { mavenCentral() }

kotlin {
    jvmToolchain(25)
    compilerOptions { allWarningsAsErrors = true }
}

jacoco { toolVersion = "0.8.16" }

val exposedVersion = "1.6.2"

dependencies {
    implementation(platform(SpringBootPlugin.BOM_COORDINATES))
    developmentOnly(platform(SpringBootPlugin.BOM_COORDINATES))

    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.jetbrains.exposed:exposed-spring-boot4-starter:$exposedVersion")
    implementation("org.jetbrains.exposed:exposed-java-time:$exposedVersion")
    implementation("org.xerial:sqlite-jdbc")
    developmentOnly("org.springframework.boot:spring-boot-devtools")

    testImplementation(kotlin("test"))
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("com.tngtech.archunit:archunit-junit6:1.5.1")
}

val repoRoot = layout.projectDirectory.dir("..").asFile

// SQLite's driver loads a native library, which Java asks to allow.
val nativeAccess = "ALL-UNNAMED"

tasks.bootRun {
    // The database's default place is relative to the repo root, where the npm commands run.
    workingDir = repoRoot
    jvmArgs("--enable-native-access=$nativeAccess")
}

tasks.bootJar {
    archiveFileName = "accountable.jar"
    manifest { attributes("Enable-Native-Access" to nativeAccess) }
}

tasks.jar { enabled = false }

tasks.test {
    useJUnitPlatform()
    jvmArgs("--enable-native-access=$nativeAccess")
}

tasks.jacocoTestCoverageVerification {
    dependsOn(tasks.test)
    violationRules {
        rule {
            limit { minimum = "0.80".toBigDecimal() }
        }
        rule {
            // At most 15 paths through a function, as ESLint asks of the frontend.
            element = "METHOD"
            limit {
                counter = "COMPLEXITY"
                value = "TOTALCOUNT"
                maximum = "15".toBigDecimal()
            }
        }
    }
}

tasks.check { dependsOn(tasks.jacocoTestCoverageVerification) }
