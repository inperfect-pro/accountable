package accountable.shared.adapter.outbound.persistence

import accountable.shared.application.Listing
import accountable.shared.application.Page
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.Expression
import org.jetbrains.exposed.v1.core.LikeEscapeOp
import org.jetbrains.exposed.v1.core.LikePattern
import org.jetbrains.exposed.v1.core.Op
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.compoundOr
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.lowerCase
import org.jetbrains.exposed.v1.core.stringParam
import org.jetbrains.exposed.v1.core.vendors.ForUpdateOption
import org.jetbrains.exposed.v1.jdbc.Query
import org.jetbrains.exposed.v1.jdbc.andWhere
import org.jetbrains.exposed.v1.jdbc.select

/** Case never matters, and % and _ in [text] stand for themselves. */
infix fun Expression<out String?>.contains(text: String): Op<Boolean> = matches("%", text)

infix fun Expression<out String?>.startsWith(text: String): Op<Boolean> = matches("", text)

private fun Expression<out String?>.matches(before: String, text: String): Op<Boolean> {
    val literal = LikePattern.ofLiteral(text)
    // Postgres puts both sides in lower case: Kotlin does it differently for some letters, such as İ.
    val pattern = stringParam("$before${literal.pattern}%").lowerCase()
    return LikeEscapeOp(lowerCase(), pattern, true, literal.escapeChar)
}

/** One page of this query, with the rows that [listing] searches for in any of [searched]. */
fun <S, T> Query.page(
    listing: Listing<S>,
    searched: List<Expression<out String?>>,
    sortedBy: Expression<*>,
    id: Column<Long>,
    read: (ResultRow) -> T,
): Page<T> {
    val term = listing.search.trim()
    if (term.isNotEmpty()) {
        andWhere { searched.map { it contains term }.compoundOr() }
    }
    val total = count()
    val order = if (listing.descending) SortOrder.DESC_NULLS_LAST else SortOrder.ASC_NULLS_LAST
    val items =
        orderBy(sortedBy to order, id to SortOrder.ASC)
            .limit(listing.pageSize)
            .offset((listing.page - 1L) * listing.pageSize)
            .map(read)
    return Page(items, total, listing.page, listing.pageSize)
}

private fun RecordTable.row(id: Long) = select(this.id).where { this@row.id eq id }

fun RecordTable.has(id: Long): Boolean = !row(id).empty()

/** Waits for a delete that is being saved, and holds off any other. Edits can go on. */
fun RecordTable.keep(id: Long): Boolean = row(id).forUpdate(ForUpdateOption.PostgreSQL.ForKeyShare()).any()
