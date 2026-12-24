package accountable.crm

import accountable.TODAY
import accountable.crm.application.teammate
import accountable.crm.domain.Activity
import accountable.crm.domain.ActivityType
import accountable.crm.domain.Deal
import accountable.crm.domain.DropPoint
import accountable.crm.domain.POSITION_STEP
import accountable.crm.domain.RecordKind
import accountable.crm.domain.RecordLink
import accountable.crm.domain.Revision
import accountable.crm.domain.SalesFigures
import accountable.crm.domain.Stage
import accountable.crm.domain.StageChange
import accountable.crm.domain.emailProblem
import accountable.crm.domain.groupFollowUps
import accountable.crm.domain.probabilityProblem
import accountable.crm.domain.topPosition
import accountable.crm.domain.valueProblem
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The business rules on their own, without Spring or a database. */
class DomainTest {
    private fun deal(
        stage: Stage = Stage.NEW,
        valueCents: Long = 100,
        probability: Int = stage.probability,
        closeDate: LocalDate = TODAY,
        createdOn: LocalDate = TODAY,
        id: Long = 1,
    ): Deal {
        val at = createdOn.atStartOfDay().toInstant(ZoneOffset.UTC)
        return Deal(
            revision = Revision(teammate(0)),
            id = id,
            name = "Deal",
            stage = stage,
            valueCents = valueCents,
            probability = probability,
            closeDate = closeDate,
            position = 0.0,
            createdAt = at,
            updatedAt = at,
        )
    }

    private fun figures(
        vararg deals: Deal,
        changes: List<StageChange> = emptyList(),
        today: LocalDate = TODAY,
        zone: ZoneId = ZoneOffset.UTC,
    ) = SalesFigures(deals.asList(), changes, today, zone)

    @ParameterizedTest
    @CsvSource("100,5,5", "10,5,1", "9,5,0", "7200050,5,360003", "10000000000000,100,10000000000000", "500,0,0")
    fun `expected revenue is rounded half up to the cent`(
        value: Long,
        probability: Int,
        expected: Long,
    ) = assertEquals(expected, deal(valueCents = value, probability = probability).expectedCents)

    @ParameterizedTest
    @CsvSource("ann@lumen.example,true", "ann@lumen,false", "ann lumen@x.example,false", "a@b@c.example,false", "@x.example,false")
    fun `an email address has a name and a domain`(
        email: String,
        isFine: Boolean,
    ) = assertEquals(isFine, emailProblem(email) == null)

    @Test
    fun `limits include their ends`() {
        assertEquals(listOf(null, null), listOf(0, 100).map(::probabilityProblem))
        assertEquals(listOf("Must be 0 or more.", "Must be 100 or less."), listOf(-1, 101).map(::probabilityProblem))
        assertEquals(listOf(null, null), listOf(0, 10_000_000_000_000).map(::valueProblem))
        assertEquals("Enter an amount up to $100,000,000,000.", valueProblem(10_000_000_000_001))
    }

    @Test
    fun `a deal that moves takes the probability of its stage, and closes today`() {
        val deal = deal(Stage.NEW, probability = 33, closeDate = TODAY.plusDays(9))

        val won = deal.movedTo(Stage.WON, null, null, TODAY)
        assertEquals(100 to TODAY, won.probability to won.closeDate)

        val reopened = won.movedTo(Stage.PROPOSAL, null, null, TODAY.plusDays(1))
        assertEquals(40 to TODAY, reopened.probability to reopened.closeDate)

        val byHand = deal.movedTo(Stage.LOST, 7, TODAY.minusDays(3), TODAY)
        assertEquals(7 to TODAY.minusDays(3), byHand.probability to byHand.closeDate)
    }

    @Test
    fun `a dropped card goes between its neighbours`() {
        assertEquals(0.0, DropPoint(null, null).position)
        assertEquals(5.0, DropPoint(4.0, 6.0).position)
        assertEquals(4 + POSITION_STEP, DropPoint(4.0, null).position)
        assertEquals(6 - POSITION_STEP, DropPoint(null, 6.0).position)
        assertEquals(-POSITION_STEP, topPosition(0.0))
        assertEquals(0.0, topPosition(null))
    }

    @Test
    fun `a stale board and a gap without room are noticed`() {
        assertTrue(DropPoint(1.0, 1.0).isInOrder)
        assertFalse(DropPoint(2.0, 1.0).isInOrder)
        assertTrue(DropPoint(2.0, null).isInOrder)
        assertTrue(DropPoint(1.0, 1.0000001).isCrowded)
        assertFalse(DropPoint(1.0, 1.1).isCrowded)
        assertFalse(DropPoint(null, 1.0).isCrowded)
    }

    @Test
    fun `a deal counts in the funnel up to the furthest stage it reached`() {
        val lost = deal(Stage.LOST, id = 1)
        val movedBack = deal(Stage.NEW, id = 2)
        val changes =
            listOf(
                StageChange(1, Stage.PROPOSAL, Stage.LOST),
                StageChange(2, Stage.NEW, Stage.QUALIFIED),
                StageChange(2, Stage.QUALIFIED, Stage.NEW),
                StageChange(99, Stage.NEW, Stage.WON),
            )

        assertEquals(listOf(2, 2, 1, 0, 0), figures(lost, movedBack, changes = changes).funnel.map { it.count })
    }

    @Test
    fun `the funnel covers deals created in the last year, by this computer's date`() {
        // Midnight in UTC is still the day before in New York.
        val yearAgo = deal(createdOn = TODAY.minusYears(1))

        assertEquals(1, figures(yearAgo).funnel.first().count)
        assertEquals(0, figures(yearAgo, zone = ZoneId.of("America/New_York")).funnel.first().count)
    }

    @Test
    fun `a year before Feb 29 is Feb 28`() {
        val leapDay = LocalDate.of(2028, 2, 29)
        val deals = arrayOf(deal(createdOn = LocalDate.of(2027, 2, 28)), deal(createdOn = LocalDate.of(2027, 2, 27)))

        assertEquals(1, figures(*deals, today = leapDay).funnel.first().count)
    }

    @Test
    fun `the win rate counts 90 days back, and nothing still to come`() {
        val figures =
            figures(
                deal(Stage.WON, closeDate = TODAY.minusDays(90)),
                deal(Stage.WON, closeDate = TODAY.minusDays(91)),
                deal(Stage.LOST, closeDate = TODAY),
                deal(Stage.LOST, closeDate = TODAY.plusDays(1)),
            )

        assertEquals(0.5, figures.winRate)
        assertNull(figures().winRate)
    }

    @Test
    fun `follow-ups are grouped around today`() {
        val now = TODAY.atStartOfDay().toInstant(ZoneOffset.UTC)
        val activities =
            listOf(-1L, 0L, 1L, null).map { days ->
                Activity(
                    revision = Revision(teammate(0)),
                    type = ActivityType.NOTE,
                    record = RecordLink(RecordKind.DEAL, 1),
                    description = "$days",
                    happenedAt = now,
                    followUpDate = days?.let(TODAY::plusDays),
                    createdAt = now,
                    updatedAt = now,
                )
            }

        val groups = groupFollowUps(activities, TODAY)

        assertEquals(
            listOf(listOf("-1"), listOf("0"), listOf("1")),
            listOf(groups.overdue, groups.today, groups.next7Days).map { group -> group.map { it.description } },
        )
    }
}
