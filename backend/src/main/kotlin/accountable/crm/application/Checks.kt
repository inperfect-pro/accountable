package accountable.crm.application

import accountable.shared.application.Field
import accountable.shared.application.or
import accountable.shared.domain.NotFound
import accountable.shared.domain.Problems
import accountable.shared.domain.REQUIRED

/** Lists a field that was left out, but that a new record can't do without. */
internal fun Problems.checkGiven(
    field: String,
    given: Field<*>,
) {
    if (given == Field.LeftOut) add(field, REQUIRED)
}

/** Lists a value that breaks a [rule]. */
internal fun <T : Any> Problems.checkRule(
    field: String,
    given: Field<T?>,
    rule: (T) -> String?,
) {
    given.or(null)?.let(rule)?.let { add(field, it) }
}

/** Lists a link to a record that is gone. One that is there is kept until the link to it is saved. */
internal fun Problems.checkLink(
    field: String,
    kind: String,
    id: Field<Long?>,
    keep: (Long) -> Boolean,
) {
    val given = id.or(null)
    if (given != null && !keep(given)) add(field, "That $kind no longer exists.")
}

/** The record a request is about. When it is gone, problems with the request itself come first. */
internal fun <T : Any> Problems.found(
    kind: String,
    record: T?,
): T {
    if (record == null) {
        throwIfAny()
        throw NotFound(kind)
    }
    return record
}

internal fun <T : Any> found(
    kind: String,
    record: T?,
): T = record ?: throw NotFound(kind)

internal fun mustExist(
    kind: String,
    exists: Boolean,
) {
    if (!exists) throw NotFound(kind)
}
