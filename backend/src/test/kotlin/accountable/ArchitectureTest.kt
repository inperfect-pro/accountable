package accountable

import com.tngtech.archunit.base.DescribedPredicate.not
import com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage
import com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage
import com.tngtech.archunit.core.domain.JavaClass.Predicates.type
import com.tngtech.archunit.core.importer.ClassFileImporter
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import com.tngtech.archunit.library.Architectures.layeredArchitecture
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestInstance
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional

private const val DOMAIN = "accountable.*.domain.."
private const val APPLICATION = "accountable.*.application.."
private const val INBOUND = "accountable.*.adapter.inbound.."
private const val OUTBOUND = "accountable.*.adapter.outbound.."
private const val WEB = "accountable.*.adapter.inbound.web.."
private const val CLI = "accountable.*.adapter.inbound.cli.."
private const val PERSISTENCE = "accountable.*.adapter.outbound.persistence.."

/** What any Kotlin code may use: the two standard libraries, and the annotations the compiler adds. */
private val PLAIN_KOTLIN = arrayOf("java.lang..", "java.time..", "java.util..", "java.math..", "kotlin..", "org.jetbrains.annotations..")

/**
 * The guardrails described in docs/STANDARDS.md. They are sacred: never change, weaken, skip or
 * work around them without asking the owner first.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ArchitectureTest {
    // Import once as suite setup. Every rule sees the same complete production class graph.
    private val production = ClassFileImporter()
        .withImportOption(ImportOption.DoNotIncludeTests())
        .importPackages("accountable")

    @Test
    fun `dependencies point inward, and inbound and outbound adapters are kept apart`() {
        layeredArchitecture()
            .consideringOnlyDependenciesInLayers()
            .layer("domain").definedBy(DOMAIN)
            .layer("application").definedBy(APPLICATION)
            .layer("inbound adapters").definedBy(INBOUND)
            .layer("outbound adapters").definedBy(OUTBOUND)
            .whereLayer("domain").mayOnlyBeAccessedByLayers("application", "inbound adapters", "outbound adapters")
            .whereLayer("application").mayOnlyBeAccessedByLayers("inbound adapters", "outbound adapters")
            .whereLayer("inbound adapters").mayNotBeAccessedByAnyLayer()
            .whereLayer("outbound adapters").mayNotBeAccessedByAnyLayer()
            .check(production)
    }

    @Test
    fun `every class belongs to a layer, apart from the one that starts the app`() {
        classes()
            .should().resideInAnyPackage("accountable", DOMAIN, APPLICATION, WEB, CLI, PERSISTENCE)
            .check(production)
    }

    @Test
    fun `only the start of the app sits outside the layers`() {
        classes()
            .that().resideInAPackage("accountable")
            .should().haveNameMatching("accountable\\.App(Kt)?")
            .check(production)
    }

    @Test
    fun `the domain is plain Kotlin`() {
        classes()
            .that().resideInAPackage(DOMAIN)
            .should().onlyDependOnClassesThat().resideInAnyPackage(DOMAIN, *PLAIN_KOTLIN)
            .check(production)
    }

    @Test
    fun `the application layer uses only the domain and two Spring annotations`() {
        classes()
            .that().resideInAPackage(APPLICATION)
            .should().onlyDependOnClassesThat(
                resideInAnyPackage(DOMAIN, APPLICATION, *PLAIN_KOTLIN)
                    .or(type(Service::class.java))
                    .or(type(Transactional::class.java))
                    // The settings of @Transactional, which every use of it carries.
                    .or(type(Propagation::class.java))
                    .or(type(Isolation::class.java)),
            )
            .check(production)
    }

    @Test
    fun `only persistence knows the database`() {
        noClasses()
            .that().resideOutsideOfPackage(PERSISTENCE)
            .should().dependOnClassesThat()
            .resideInAnyPackage(
                "org.jetbrains.exposed..",
                "org.springframework.jdbc..",
                "java.sql..",
                "javax.sql..",
                "org.sqlite..",
                "org.postgresql..", "org.flywaydb..",
                "com.zaxxer..",
            )
            .check(production)
    }

    @Test
    fun `only web knows HTTP and JSON`() {
        noClasses()
            .that().resideOutsideOfPackage(WEB)
            .should().dependOnClassesThat()
            .resideInAnyPackage(
                "org.springframework.web..",
                "org.springframework.http..",
                "jakarta.servlet..",
                "tools.jackson..",
                "com.fasterxml.jackson..",
            )
            .check(production)
    }

    @Test
    fun `shared code never uses a module`() {
        noClasses()
            .that().resideInAPackage("accountable.shared..")
            .should().dependOnClassesThat(
                resideInAPackage("accountable..").and(not(resideInAPackage("accountable.shared.."))),
            )
            .check(production)
    }
}
