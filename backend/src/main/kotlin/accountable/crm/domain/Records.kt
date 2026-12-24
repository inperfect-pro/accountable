package accountable.crm.domain

import accountable.shared.domain.Person
import java.time.Instant
import java.time.LocalDate

/** The id of a record that isn't saved yet. */
const val NOT_SAVED = 0L

data class Organization(
    val id: Long = NOT_SAVED,
    val name: String,
    val website: String? = null,
    val industry: String? = null,
    val notes: String? = null,
    val revision: Revision,
    val createdAt: Instant,
    val updatedAt: Instant,
    // Worked out from the other records when it is read.
    val contactCount: Long = 0,
    val openDealCount: Long = 0,
    val openValueCents: Long = 0,
)

/** In the order a contact moves through. */
enum class ContactStatus {
    LEAD,
    QUALIFIED,
    CUSTOMER,
    ;

    val key = name.lowercase()
}

data class Contact(
    val id: Long = NOT_SAVED,
    val name: String,
    val email: String? = null,
    val phone: String? = null,
    val jobTitle: String? = null,
    val organizationId: Long? = null,
    val status: ContactStatus = ContactStatus.LEAD,
    val revision: Revision,
    val createdAt: Instant,
    val updatedAt: Instant,
    // Looked up when it is read.
    val organizationName: String? = null,
)

data class Deal(
    val id: Long = NOT_SAVED,
    val name: String,
    val organizationId: Long? = null,
    val contactId: Long? = null,
    val stage: Stage,
    val valueCents: Long,
    val probability: Int,
    val closeDate: LocalDate,
    /** Its place in its column of the pipeline: the lowest is at the top. */
    val position: Double,
    val revision: Revision,
    val createdAt: Instant,
    val updatedAt: Instant,
    // Looked up when it is read.
    val organizationName: String? = null,
    val contactName: String? = null,
) {
    /** Value times probability, rounded half up to the cent. */
    val expectedCents get() = (valueCents * probability + 50) / 100

    /**
     * The deal at another stage. It takes that stage's usual probability, and a deal that closes does so
     * [today], unless a [probability] or a [closeDate] is given.
     */
    fun movedTo(
        stage: Stage,
        probability: Int?,
        closeDate: LocalDate?,
        today: LocalDate,
    ) = copy(
        stage = stage,
        probability = probability ?: stage.probability,
        closeDate = closeDate ?: if (stage.isOpen) this.closeDate else today,
    )
}

enum class ActivityType {
    NOTE,
    CALL,
    EMAIL,

    /** Only the app adds these. They can't be edited or deleted by hand. */
    STAGE_CHANGE,
    ;

    val key = name.lowercase()

    companion object {
        val BY_HAND = entries - STAGE_CHANGE
    }
}

enum class RecordKind {
    CONTACT,
    DEAL,
    ;

    val key = name.lowercase()
}

/** The contact or deal an activity belongs to. */
data class RecordLink(
    val kind: RecordKind,
    val id: Long,
    // Looked up when it is read.
    val name: String = "",
    val organizationName: String? = null,
)

data class Activity(
    val id: Long = NOT_SAVED,
    val type: ActivityType,
    val record: RecordLink,
    val description: String,
    val happenedAt: Instant,
    val followUpDate: LocalDate? = null,
    val done: Boolean = false,
    val fromStage: Stage? = null,
    val toStage: Stage? = null,
    val revision: Revision,
    val createdAt: Instant,
    val updatedAt: Instant,
) {
    val contactId get() = record.id.takeIf { record.kind == RecordKind.CONTACT }
    val dealId get() = record.id.takeIf { record.kind == RecordKind.DEAL }

    companion object {
        /** The entry the app adds by itself when a deal changes stage. */
        fun ofStageChange(
            person: Person,
            dealId: Long,
            from: Stage,
            to: Stage,
            happenedAt: Instant,
            loggedAt: Instant,
        ) = Activity(
            revision = Revision(person),
            type = ActivityType.STAGE_CHANGE,
            record = RecordLink(RecordKind.DEAL, dealId),
            description = "Moved from ${from.label} to ${to.label}",
            happenedAt = happenedAt,
            fromStage = from,
            toStage = to,
            createdAt = loggedAt,
            updatedAt = loggedAt,
        )
    }
}
