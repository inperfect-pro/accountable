package accountable.crm.adapter.outbound.persistence

import org.jetbrains.exposed.v1.core.Case
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.Expression
import org.jetbrains.exposed.v1.core.QueryBuilder
import org.jetbrains.exposed.v1.core.append
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.intLiteral
import org.jetbrains.exposed.v1.jdbc.Query

/** One number worked out by [query] for each row, and 0 when there is nothing to work with. */
internal fun figure(query: Query): Expression<Number> =
    object : Expression<Number>() {
        override fun toQueryBuilder(queryBuilder: QueryBuilder) =
            queryBuilder {
                append("COALESCE((")
                query.prepareSQL(this)
                append("), 0)")
            }
    }

/** Sorts a column of choices in the order of the enum instead of the alphabet. */
internal fun <E : Enum<E>> inOrder(
    column: Column<E>,
    entries: List<E>,
): Expression<*> =
    entries
        .drop(1)
        .fold(Case().When(column eq entries.first(), intLiteral(0))) { case, entry ->
            case.When(column eq entry, intLiteral(entry.ordinal))
        }.Else(intLiteral(entries.size))
