package accountable.crm.application

import accountable.crm.domain.Stage
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

/** The most records of one kind that a search shows. */
private const val SHOWN = 5

/** A record found by its name, with what tells it apart from others with the same name. */
data class Found(
    val id: Long,
    val name: String,
    val organizationName: String? = null,
    val stage: Stage? = null,
)

/** The first records found, and how many there are in all. */
data class Matches(
    val items: List<Found> = emptyList(),
    val total: Long = 0,
)

data class SearchResults(
    val organizations: Matches = Matches(),
    val contacts: Matches = Matches(),
    val deals: Matches = Matches(),
)

/** Finds records whose name contains a text: those that start with it first, then the others, by name. */
interface SearchStore {
    fun organizations(text: String, limit: Int): Matches

    fun contacts(text: String, limit: Int): Matches

    fun deals(text: String, limit: Int): Matches
}

@Service
@Transactional
class Search(
    private val store: SearchStore,
) {
    fun find(text: String): SearchResults {
        val term = text.trim()
        if (term.isEmpty()) return SearchResults()
        return SearchResults(
            store.organizations(term, SHOWN),
            store.contacts(term, SHOWN),
            store.deals(term, SHOWN),
        )
    }
}
