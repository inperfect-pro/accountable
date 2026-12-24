package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.SampleKey
import accountable.crm.application.SampleRow
import accountable.crm.application.SampleStore
import accountable.shared.adapter.outbound.persistence.RecordTable
import accountable.shared.application.SampleSelection
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.springframework.stereotype.Repository

@Repository
class SqlSampleStore : SampleStore {
    private val tables = listOf(Organizations, Contacts, Deals, Activities)

    override fun rows(lock: Boolean) = tables.associate { table ->
        val query = table.selectAll().orderBy(table.id)
        if (lock) query.forUpdate()
        table.tableName to query.map {
            SampleRow(
                SampleKey(table.tableName, it[table.id]),
                it[table.version],
                it[table.createdBy],
                it[table.updatedBy],
                parents(table, it),
            )
        }
    }

    private fun parents(table: RecordTable, row: ResultRow) = buildList {
        when (table) {
            Contacts -> row[Contacts.organizationId]?.let { add(SampleKey(Organizations.tableName, it)) }
            Deals -> {
                row[Deals.organizationId]?.let { add(SampleKey(Organizations.tableName, it)) }
                row[Deals.contactId]?.let { add(SampleKey(Contacts.tableName, it)) }
            }
            Activities -> {
                row[Activities.contactId]?.let { add(SampleKey(Contacts.tableName, it)) }
                row[Activities.dealId]?.let { add(SampleKey(Deals.tableName, it)) }
            }
        }
    }

    override fun remove(selection: SampleSelection) {
        val table = tables.single { it.tableName == selection.table }
        selection.remove.forEach { (id, version) ->
            checkSaved(table.deleteWhere { table.matches(id, version) })
        }
    }
}
