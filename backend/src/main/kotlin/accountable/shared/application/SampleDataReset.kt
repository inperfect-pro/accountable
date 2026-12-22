package accountable.shared.application

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

/** The database as a whole. */
interface Storage {
    /** Where the data is, to show to a person. */
    val address: String

    /** True when there was no database before the app started. */
    val isNew: Boolean

    fun createTables()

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
    private val modules: List<SampleData>,
) {
    val address get() = storage.address

    /** Creates the tables. Only a new database gets the sample data: one that was emptied by hand stays empty. */
    @Transactional
    fun prepare() {
        storage.createTables()
        if (storage.isNew) modules.forEach { it.load() }
    }

    /** Replaces everything with the sample data, and returns the number of rows in each table. */
    @Transactional
    fun reset(large: Boolean): Map<String, Long> {
        storage.createTables()
        storage.empty()
        modules.forEach { if (large) it.loadLarge() else it.load() }
        return storage.counts()
    }
}
