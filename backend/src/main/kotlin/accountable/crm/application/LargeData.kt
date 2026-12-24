package accountable.crm.application

import accountable.crm.domain.Activity
import accountable.crm.domain.ActivityType
import accountable.crm.domain.Contact
import accountable.crm.domain.ContactStatus
import accountable.crm.domain.Deal
import accountable.crm.domain.Organization
import accountable.crm.domain.POSITION_STEP
import accountable.crm.domain.RecordKind
import accountable.crm.domain.RecordLink
import accountable.crm.domain.Revision
import accountable.crm.domain.Stage
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.Random
import kotlin.random.asKotlinRandom
import kotlin.random.nextInt
import kotlin.random.nextLong

private const val ORGANIZATION_COUNT = 1_000
private const val CONTACT_COUNT = 5_000
private const val ACTIVITY_COUNT = 20_000
private const val OPEN_PER_STAGE = 200
private const val RECENTLY_CLOSED = 60
private const val CLOSED_EARLIER = 1_140
private const val FOLLOW_UPS = 300
private const val SEED = 42L

private val PREFIXES =
    listOf(
        "Amber", "Anchor", "Apex", "Aspen", "Beacon", "Birch", "Blue", "Bright", "Cedar", "Cinder", "Cobble", "Copper",
        "Crest", "Delta", "Ember", "Falcon", "Fern", "Flint", "Garnet", "Harbor", "Hazel", "Iron", "Ivory", "Juniper",
        "Keel", "Lantern", "Lark", "Maple", "Mesa", "North", "Oak", "Onyx", "Pine", "Quarry", "Raven", "Ridge", "River",
        "Sable", "Slate", "Stone",
    )

private val SUFFIXES =
    listOf(
        "Analytics", "Bakery", "Builders", "Capital", "Clinics", "Coffee", "Consulting", "Dental", "Design", "Energy",
        "Engineering", "Farms", "Foods", "Freight", "Furniture", "Gardens", "Health", "Interiors", "Labs", "Legal",
        "Logistics", "Media", "Motors", "Partners", "Pharmacy", "Print", "Realty", "Software", "Supply", "Travel",
    )

private val FIRST_NAMES =
    listOf(
        "Ada", "Alex", "Amir", "Ana", "Ben", "Bianca", "Carl", "Chen", "Clara", "Dana", "Dev", "Elena", "Eli", "Emma",
        "Farah", "Finn", "Gina", "Hana", "Hugo", "Ines", "Ivan", "Jade", "Jon", "Kai", "Kira", "Lars", "Leah", "Liam",
        "Lina", "Luca", "Maya", "Milo", "Nadia", "Nils", "Nina", "Omar", "Oscar", "Priya", "Quin", "Rafa", "Ravi",
        "Rosa", "Sam", "Sara", "Tom", "Uma", "Vera", "Wes", "Yara", "Zane",
    )

private val LAST_NAMES =
    listOf(
        "Abbott", "Alvarez", "Baker", "Banerjee", "Berg", "Brandt", "Costa", "Cruz", "Dahl", "Diaz", "Ellis", "Farrell",
        "Fischer", "Flores", "Garcia", "Gupta", "Hale", "Haas", "Ibrahim", "Ito", "Jensen", "Kapoor", "Keller", "Khan",
        "Kowalski", "Larsen", "Lee", "Lopez", "Marsh", "Meyer", "Mori", "Murphy", "Nair", "Novak", "Okafor", "Olsen",
        "Ortiz", "Park", "Patel", "Quist", "Reyes", "Rossi", "Sato", "Silva", "Stein", "Tanaka", "Vargas", "Weber",
        "Young", "Zhou",
    )

private val INDUSTRIES =
    listOf(
        "Education", "Energy", "Food", "Healthcare", "Insurance", "Legal", "Logistics", "Manufacturing", "Retail",
        "Software",
    )

private val JOB_TITLES =
    listOf(
        "Owner", "Office manager", "Operations director", "Finance manager", "Buyer", "IT lead", "Project manager",
        "Head of sales",
    )

private val PRODUCTS =
    listOf(
        "Portal", "Rollout", "Renewal", "Upgrade", "Migration", "Pilot", "Dashboard", "Mobile app", "Support plan",
        "Training",
    )

private val NOTES =
    listOf(
        "Sent the product overview.", "Walked through pricing.", "Agreed next steps.", "Asked for a reference.",
        "Reviewed the timeline.", "Shared the proposal.", "Questions about data security.", "Budget is confirmed.",
    )

/** Two deals won for each one lost. */
private val RESULTS = listOf(Stage.WON, Stage.WON, Stage.LOST)

/** Of every 20 contacts, 9 are leads, 5 are qualified and 6 are customers. */
private val STATUSES =
    List(9) { ContactStatus.LEAD } + List(5) { ContactStatus.QUALIFIED } + List(6) { ContactStatus.CUSTOMER }

/** Several thousand records for trying out speed. The same on every run of the same day. */
internal class LargeData(
    private val today: LocalDate,
    private val now: Instant,
    private val zone: ZoneId,
    private val divisor: Int = 1,
) {
    // Java's own generator, because it is specified to give the same numbers in every version.
    private val random = Random(SEED).asKotlinRandom()

    val organizations = makeOrganizations()
    val contacts = List(CONTACT_COUNT / divisor) { makeContact(id = it + 1L) }
    private val contactsOf = contacts.groupBy { it.organizationId }

    private val cardsPlaced = mutableMapOf<Stage, Int>()
    private val stageChanges = mutableListOf<Activity>()
    val deals = makeDeals()
    val activities =
        (stageChanges + List(ACTIVITY_COUNT / divisor - stageChanges.size) { makeActivity(it) })
            .mapIndexed { number, activity -> activity.copy(id = number + 1L) }

    private fun moment(daysAgo: Long): Instant {
        val time = LocalTime.of(random.nextInt(8..17), random.nextInt(0..59))
        return minOf(today.minusDays(daysAgo).atTime(time).atZone(zone).toInstant(), now)
    }

    private fun makeOrganizations(): List<Organization> {
        val names = PREFIXES.flatMap { first -> SUFFIXES.map { last -> "$first $last" } }.shuffled(random)
        return names.take(ORGANIZATION_COUNT / divisor).mapIndexed { number, name ->
            val at = moment(random.nextLong(1L..700L))
            Organization(
                revision = Revision(teammate((number + 1L).toInt())),
                id = number + 1L,
                name = name,
                industry = INDUSTRIES.random(random),
                website = "${name.replace(" ", "").lowercase()}.example",
                createdAt = at,
                updatedAt = at,
            )
        }
    }

    private fun makeContact(id: Long): Contact {
        val first = FIRST_NAMES.random(random)
        val last = LAST_NAMES.random(random)
        val at = moment(random.nextLong(1L..700L))
        return Contact(
            revision = Revision(teammate((id).toInt())),
            id = id,
            name = "$first $last",
            email = "$first.$last$id@example.com".lowercase(),
            phone = "(555) ${random.nextInt(100..999)}-${random.nextInt(1000..9999)}",
            jobTitle = JOB_TITLES.random(random),
            organizationId = organizations.random(random).id,
            status = STATUSES.random(random),
            createdAt = at,
            updatedAt = at,
        )
    }

    private fun makeDeals(): List<Deal> {
        val open = Stage.OPEN.flatMap { stage -> List(OPEN_PER_STAGE / divisor) { stage to null } }
        val recent = List(RECENTLY_CLOSED / divisor) { RESULTS.random(random) to random.nextLong(0L..29L) }
        val earlier = List(CLOSED_EARLIER / divisor) { RESULTS.random(random) to random.nextLong(31L..730L) }
        return (open + recent + earlier).mapIndexed { number, (stage, closedDaysAgo) ->
            makeDeal(number + 1L, stage, closedDaysAgo)
        }
    }

    /** A deal and the history that led to its stage. [closedDaysAgo] is null while it is open. */
    private fun makeDeal(
        id: Long,
        stage: Stage,
        closedDaysAgo: Long?,
    ): Deal {
        val organizationId = organizations.random(random).id
        val lastChange = closedDaysAgo ?: 0
        val createdDaysAgo = lastChange + random.nextLong(10L..200L)
        val at = moment(createdDaysAgo)
        val place = cardsPlaced.merge(stage, 1, Int::plus)!! - 1
        makeHistory(id, stage, createdDaysAgo, lastChange)
        return Deal(
            revision = Revision(teammate((id).toInt())),
            id = id,
            name = "${PRODUCTS.random(random)} $id",
            organizationId = organizationId,
            contactId = (contactsOf[organizationId] ?: contacts).random(random).id,
            stage = stage,
            valueCents = random.nextLong(20L..1_199L) * 100 * 100,
            probability = stage.probability,
            closeDate =
                if (closedDaysAgo == null) today.plusDays(random.nextLong(-20L..180L)) else today.minusDays(closedDaysAgo),
            position = place * POSITION_STEP,
            createdAt = at,
            updatedAt = at,
        )
    }

    /** Logs the stages a deal passed through on the way, oldest first. */
    private fun makeHistory(
        dealId: Long,
        stage: Stage,
        createdDaysAgo: Long,
        lastChange: Long,
    ) {
        val passed =
            when (stage) {
                Stage.WON -> Stage.OPEN.take(random.nextInt(1..4)) + stage
                Stage.LOST -> Stage.OPEN.take(random.nextInt(1..3)) + stage
                else -> Stage.OPEN.take(stage.ordinal + 1)
            }
        val days = List(passed.size - 1) { random.nextLong(lastChange..createdDaysAgo) }.sortedDescending().toMutableList()
        if (!stage.isOpen) days[days.lastIndex] = lastChange
        passed.zipWithNext().zip(days) { (from, to), daysAgo ->
            val at = moment(daysAgo)
            stageChanges += Activity.ofStageChange(teammate(dealId.toInt()), dealId, from, to, happenedAt = at, loggedAt = at)
        }
    }

    private fun makeActivity(number: Int): Activity {
        val onContact = random.nextDouble() < 0.6
        val at = moment(random.nextLong(0L..700L))
        return Activity(
            revision = Revision(teammate(number)),
            type = ActivityType.BY_HAND.random(random),
            record =
                if (onContact) {
                    RecordLink(RecordKind.CONTACT, contacts.random(random).id)
                } else {
                    RecordLink(RecordKind.DEAL, deals.random(random).id)
                },
            description = NOTES.random(random),
            happenedAt = at,
            followUpDate = if (number < FOLLOW_UPS / divisor) today.plusDays(random.nextLong(-10L..45L)) else null,
            createdAt = at,
            updatedAt = at,
        )
    }
}
