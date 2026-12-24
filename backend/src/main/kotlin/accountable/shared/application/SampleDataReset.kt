package accountable.shared.application

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

/** The database as a whole. */
interface Storage {
    /** Where the data is, to show to a person. */
    val address: String

    /** Makes others that ask for this wait until the transaction ends, even in another instance of the app. */
    fun lock()

    /** True when no users have been saved yet. */
    val isNew: Boolean

    fun empty()

    /** The number of rows in each table. */
    fun counts(): Map<String, Long>
}

/** The sample data of one module. */
interface SampleData {
    fun load()

    /** Several thousand records, for trying out speed. */
    fun loadLarge()
}

@Service
class SampleDataReset(
    private val storage: Storage,
    private val people: PeopleStore,
    private val modules: List<SampleData>,
    private val cleanup: List<SampleCleanup>,
) {
    @Transactional(readOnly = true)
    fun preview() = cleanup.flatMap { it.selection(lock = false) }

    @Transactional
    fun clear(expected: List<SampleSelection>): Boolean {
        val current = cleanup.associateWith { it.selection(lock = true) }
        if (current.values.flatten() != expected) return false
        current.forEach { (module, selection) -> module.clear(selection) }
        return true
    }

    val address get() = storage.address

    /** Only a new database gets the sample data: one that was emptied by hand stays empty. */
    @Transactional
    fun prepare() {
        // Of two first starts at once, the second must see what the first has loaded.
        storage.lock()
        if (storage.isNew) {
            SampleTeammates.all.forEach(people::remember)
            modules.forEach { it.load() }
        }
    }

    /** Replaces everything with the sample data, and returns the number of rows in each table. */
    @Transactional
    fun reset(large: Boolean): Map<String, Long> {
        storage.empty()
        SampleTeammates.all.forEach(people::remember)
        modules.forEach { if (large) it.loadLarge() else it.load() }
        return storage.counts()
    }
}

data class SampleSelection(val table: String, val remove: Map<Long, Long>, val keep: Int)

interface SampleCleanup {
    fun selection(lock: Boolean): List<SampleSelection>
    fun clear(selection: List<SampleSelection>)
}
