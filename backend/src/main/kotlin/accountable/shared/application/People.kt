package accountable.shared.application

import accountable.shared.domain.Person
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

interface PeopleStore {
    fun remember(person: Person)
}

@Service
class People(private val store: PeopleStore) {
    @Transactional
    fun signedIn(person: Person): Person {
        store.remember(person)
        return person
    }
}
