package accountable.crm.adapter.outbound.persistence

import accountable.crm.application.Found
import accountable.crm.application.Matches
import accountable.crm.application.SearchStore
import accountable.shared.adapter.outbound.persistence.contains
import accountable.shared.adapter.outbound.persistence.startsWith
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.leftJoin
import org.jetbrains.exposed.v1.core.lowerCase
import org.jetbrains.exposed.v1.jdbc.Query
import org.jetbrains.exposed.v1.jdbc.select
import org.springframework.stereotype.Repository

@Repository
class SqlSearchStore : SearchStore {
    override fun organizations(text: String, limit: Int) =
        Organizations.select(Organizations.id, Organizations.name)
            .named(text, limit, Organizations.name, Organizations.id) {
                Found(it[Organizations.id], it[Organizations.name])
            }

    override fun contacts(text: String, limit: Int) =
        (Contacts leftJoin Organizations).select(Contacts.id, Contacts.name, Organizations.name)
            .named(text, limit, Contacts.name, Contacts.id) {
                Found(it[Contacts.id], it[Contacts.name], it.getOrNull(Organizations.name))
            }

    override fun deals(text: String, limit: Int) =
        (Deals leftJoin Organizations).select(Deals.id, Deals.name, Deals.stage, Organizations.name)
            .named(text, limit, Deals.name, Deals.id) {
                Found(it[Deals.id], it[Deals.name], it.getOrNull(Organizations.name), it[Deals.stage])
            }

    private fun Query.named(
        text: String,
        limit: Int,
        name: Column<String>,
        id: Column<Long>,
        read: (ResultRow) -> Found,
    ): Matches {
        where { name contains text }
        val total = count()
        val first = orderBy(
            name startsWith text to SortOrder.DESC,
            name.lowerCase() to SortOrder.ASC,
            id to SortOrder.ASC,
        ).limit(limit)
        return Matches(first.map(read), total)
    }
}
