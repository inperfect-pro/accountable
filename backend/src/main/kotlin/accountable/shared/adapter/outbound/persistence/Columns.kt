package accountable.shared.adapter.outbound.persistence

import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.ColumnType
import org.jetbrains.exposed.v1.core.LongColumnType
import org.jetbrains.exposed.v1.core.Table
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeFormatterBuilder
import java.time.temporal.ChronoField

private const val MICROSECOND_DIGITS = 6

private val WRITTEN: DateTimeFormatter = DateTimeFormatter.ofPattern("uuuu-MM-dd HH:mm:ss.SSSSSS").withZone(ZoneOffset.UTC)

private val READ: DateTimeFormatter =
    DateTimeFormatterBuilder()
        .appendPattern("uuuu-MM-dd HH:mm:ss")
        .appendFraction(ChronoField.NANO_OF_SECOND, 0, MICROSECOND_DIGITS, true)
        .toFormatter()

/** A moment, stored as UTC text such as "2026-06-15 12:00:00.000000", which sorts in time order. */
private class UtcInstantColumnType : ColumnType<Instant>() {
    override fun sqlType() = "DATETIME"

    override fun valueFromDB(value: Any): Instant = LocalDateTime.parse(value.toString(), READ).toInstant(ZoneOffset.UTC)

    override fun notNullValueToDB(value: Instant): Any = WRITTEN.format(value)

    override fun nonNullValueToString(value: Instant) = "'${WRITTEN.format(value)}'"
}

/** SQLite numbers the rows by itself only when the type is exactly INTEGER. */
private class RowIdColumnType : ColumnType<Long>() {
    private val long = LongColumnType()

    override fun sqlType() = "INTEGER"

    override fun valueFromDB(value: Any) = long.valueFromDB(value)
}

/** A table whose rows have an id and the times they were created and last updated. */
abstract class RecordTable(
    name: String,
) : Table(name) {
    val id: Column<Long> = registerColumn("id", RowIdColumnType()).databaseGenerated()
    val createdAt = utcInstant("created_at")
    val updatedAt = utcInstant("updated_at")
    override val primaryKey = PrimaryKey(id)

    protected fun utcInstant(name: String): Column<Instant> = registerColumn(name, UtcInstantColumnType())
}
