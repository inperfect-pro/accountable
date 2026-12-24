package accountable.shared.adapter.outbound.persistence

import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.java.javaUUID
import org.jetbrains.exposed.v1.javatime.timestamp

internal object Users : Table("users") {
    val id = javaUUID("id")
    val email = text("email")
    override val primaryKey = PrimaryKey(id)
}

abstract class RecordTable(name: String) : Table(name) {
    val id = long("id").autoIncrement()
    val createdAt = timestamp("created_at")
    val updatedAt = timestamp("updated_at")
    val createdBy = reference("created_by", Users.id)
    val updatedBy = reference("updated_by", Users.id)
    val version = long("version").default(1L)
    override val primaryKey = PrimaryKey(id)

    protected fun utcInstant(name: String) = timestamp(name)
}
