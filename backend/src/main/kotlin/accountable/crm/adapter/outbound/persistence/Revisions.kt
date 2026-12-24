package accountable.crm.adapter.outbound.persistence

import accountable.crm.domain.Revision
import accountable.shared.adapter.outbound.persistence.RecordTable
import accountable.shared.adapter.outbound.persistence.Users
import accountable.shared.domain.Person
import accountable.shared.domain.Stale
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.ColumnSet
import org.jetbrains.exposed.v1.core.JoinType
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.alias
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.plus
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.update

private val creator = Users.alias("creator")
private val editor = Users.alias("editor")

internal fun ColumnSet.withPeople(table: RecordTable) =
    join(creator, JoinType.INNER, table.createdBy, creator[Users.id])
        .join(editor, JoinType.INNER, table.updatedBy, editor[Users.id])

internal val RecordTable.recordColumns get() = columns + creator[Users.email] + editor[Users.email]

internal fun RecordTable.revision(row: ResultRow) =
    Revision(
        Person(row[createdBy], row[creator[Users.email]]),
        Person(row[updatedBy], row[editor[Users.email]]),
        row[version],
    )

internal fun RecordTable.matches(recordId: Long, expected: Long) = (id eq recordId) and (version eq expected)

internal fun checkSaved(count: Int) {
    if (count != 1) throw Stale()
}

private fun RecordTable.unlink(link: Column<Long?>, parent: Long) {
    update({ link eq parent }) {
        it[link] = null
        it[version] = version + 1L
    }
}

internal fun RecordTable.remove(recordId: Long, expected: Long) {
    // Lock the parent so no new reference can slip in before the delete.
    val row = select(version).where { id eq recordId }.forUpdate().singleOrNull() ?: throw Stale()
    if (row[version] != expected) throw Stale()
    when (this) {
        Organizations -> {
            Contacts.unlink(Contacts.organizationId, recordId)
            Deals.unlink(Deals.organizationId, recordId)
        }
        Contacts -> Deals.unlink(Deals.contactId, recordId)
    }
    checkSaved(deleteWhere { matches(recordId, expected) })
}
