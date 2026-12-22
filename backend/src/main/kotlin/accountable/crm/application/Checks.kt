package accountable.crm.application

import accountable.shared.application.Field
import accountable.shared.application.or
import accountable.shared.domain.NotFound
import accountable.shared.domain.Problems

/** Lists a link to a record that is gone. */
internal fun Problems.checkLink(
    field: String,
    kind: String,
    id: Field<Long?>,
    exists: (Long) -> Boolean,
) {
    val given = id.or(null)
    if (given != null && !exists(given)) add(field, "That $kind no longer exists.")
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
