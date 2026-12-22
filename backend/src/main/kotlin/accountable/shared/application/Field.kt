package accountable.shared.application

/** One field of a request, which may have been left out or refused. */
sealed interface Field<out T> {
    data object LeftOut : Field<Nothing>

    /** It was there but wrong, and the problem is already on the list. */
    data object Refused : Field<Nothing>

    data class Given<T>(
        val value: T,
    ) : Field<T>
}

/** The value given, or [current] when there is none. */
fun <T> Field<T>.or(current: T): T = if (this is Field.Given) value else current

/** The value of a field that a request can't leave out. */
fun <T> Field<T>.value(): T = (this as Field.Given).value
