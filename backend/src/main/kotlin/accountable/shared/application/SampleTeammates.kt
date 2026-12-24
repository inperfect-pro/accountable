package accountable.shared.application

import accountable.shared.domain.Person
import java.util.UUID

object SampleTeammates {
    val all = listOf("maya.collins", "tom.becker", "aisha.khan").mapIndexed { index, name ->
        Person(UUID.fromString("00000000-0000-4000-8000-00000000000${index + 1}"), "$name@accountable.example")
    }
    val ids = all.map { it.id }.toSet()
}
