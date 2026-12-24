package accountable.crm.domain

import accountable.shared.domain.Person
import accountable.shared.domain.Stale

data class Revision(
    val createdBy: Person,
    val updatedBy: Person = createdBy,
    val version: Long = 1,
) {
    fun changed(person: Person, expected: Long): Revision {
        if (version != expected) throw Stale()
        return copy(updatedBy = person, version = version + 1)
    }
}
