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
    implementation("org.springframework.boot:spring-boot-starter-security-oauth2-resource-server")
    implementation("org.jetbrains.exposed:exposed-spring-boot4-starter:$exposedVersion")
    implementation("org.jetbrains.exposed:exposed-java-time:$exposedVersion")
    implementation("org.postgresql:postgresql")
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    implementation("org.flywaydb:flyway-database-postgresql")
    developmentOnly("org.springframework.boot:spring-boot-devtools")

    testImplementation(kotlin("test"))
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("com.tngtech.archunit:archunit-junit6:1.5.1")
}

tasks.bootRun { args("--spring.profiles.active=local") }

tasks.bootJar {
    archiveFileName = "accountable.jar"
    from("../frontend/dist") { into("BOOT-INF/classes/static") }
}

tasks.jar { enabled = false }

tasks.test { useJUnitPlatform() }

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
