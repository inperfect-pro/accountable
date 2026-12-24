package accountable.shared.adapter.outbound.persistence

import accountable.shared.application.Storage
import org.jetbrains.exposed.v1.core.CustomFunction
import org.jetbrains.exposed.v1.core.LongColumnType
import org.jetbrains.exposed.v1.core.TextColumnType
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.booleanLiteral
import org.jetbrains.exposed.v1.core.longLiteral
import org.jetbrains.exposed.v1.core.stringLiteral
import org.jetbrains.exposed.v1.jdbc.deleteAll
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.springframework.stereotype.Repository

/** The tables of one module, each after the ones it links to. */
class ModuleTables(
    vararg val tables: Table,
)

@Repository
class SqlStorage(
    private val database: DatabaseAddress,
    modules: List<ModuleTables>,
) : Storage {
    private val tables = modules.flatMap { it.tables.asList() }

    override val address get() = database.display
    override fun lock() {
        select(CustomFunction<String>("pg_advisory_xact_lock", TextColumnType(), longLiteral(27102))).single()
    }

    override val isNew get() = Users.selectAll().empty()

    override fun empty() {
        tables.asReversed().forEach { it.deleteAll() }
        // Bulk samples refer to rows by their insertion order, starting at one.
        val resets = tables.map {
            CustomFunction<Long>(
                "setval", LongColumnType(), stringLiteral("${it.tableName}_id_seq"), longLiteral(1), booleanLiteral(false),
            )
        }
        select(resets).single()
    }

    override fun counts() = tables.associate { it.tableName to it.selectAll().count() }
}
