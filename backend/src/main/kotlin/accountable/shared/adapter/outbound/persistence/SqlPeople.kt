package accountable.shared.adapter.outbound.persistence

import accountable.shared.application.PeopleStore
import accountable.shared.domain.Person
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.upsert
import org.springframework.stereotype.Repository

@Repository
class SqlPeople : PeopleStore {
    override fun remember(person: Person) {
        val known = Users.select(Users.email).where { Users.id eq person.id }.singleOrNull()
        if (known?.get(Users.email) == person.email) return
        Users.upsert(Users.id) {
            it[id] = person.id
            it[email] = person.email
        }
    }
}
