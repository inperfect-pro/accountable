package accountable.crm.application

import accountable.shared.application.SampleCleanup
import accountable.shared.application.SampleSelection
import accountable.shared.application.SampleTeammates
import org.springframework.stereotype.Service
import java.util.UUID

data class SampleKey(val table: String, val id: Long)

data class SampleRow(
    val key: SampleKey,
    val version: Long,
    val creator: UUID,
    val editor: UUID,
    val parents: List<SampleKey>,
)

interface SampleStore {
    fun rows(lock: Boolean): Map<String, List<SampleRow>>
    fun remove(selection: SampleSelection)
}

@Service
class ClearSamples(private val store: SampleStore) : SampleCleanup {
    override fun selection(lock: Boolean): List<SampleSelection> {
        val tables = store.rows(lock)
        val rows = tables.values.flatten()
        val keep = rows.filter { it.creator !in SampleTeammates.ids || it.editor !in SampleTeammates.ids }
            .mapTo(mutableSetOf()) { it.key }
        // Keep ancestors, and every activity on a kept contact or deal.
        do {
            val previous = keep.size
            for (row in rows) {
                if (row.key in keep) keep.addAll(row.parents)
                if (row.key.table == "activities" && row.parents.any { it in keep }) keep.add(row.key)
            }
        } while (keep.size != previous)
        return tables.map { (table, records) ->
            val remove = records.filter { it.key !in keep }.associate { it.key.id to it.version }
            SampleSelection(table, remove, records.size - remove.size)
        }
    }

    override fun clear(selection: List<SampleSelection>) = selection.asReversed().forEach(store::remove)
}
