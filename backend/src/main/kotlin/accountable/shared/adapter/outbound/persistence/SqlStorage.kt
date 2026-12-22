package accountable.shared.adapter.outbound.persistence

import accountable.shared.application.Storage
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.jdbc.SchemaUtils
import org.jetbrains.exposed.v1.jdbc.deleteAll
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

    override val address get() = database.url
    override val isNew get() = database.isNew

    override fun createTables() = SchemaUtils.create(*tables.toTypedArray())

    override fun empty() = tables.asReversed().forEach { it.deleteAll() }

    override fun counts() = tables.associate { it.tableName to it.selectAll().count() }
}
