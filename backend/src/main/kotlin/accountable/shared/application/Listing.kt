package accountable.shared.application

/** Which part of a table to show: search, sort and paging. [S] is the columns it can be sorted by. */
data class Listing<S>(
    val search: String,
    val sort: S,
    val descending: Boolean,
    val page: Int,
    val pageSize: Int,
)

data class Page<T>(
    val items: List<T>,
    val total: Long,
    val page: Int,
    val pageSize: Int,
)
