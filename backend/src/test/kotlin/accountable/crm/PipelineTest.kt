package accountable.crm

import accountable.ApiTest
import accountable.Reply
import accountable.crm.application.teammate
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class PipelineTest : ApiTest() {
    /** Drops a deal between [before], the card above, and [after], the card below. */
    private fun move(
        deal: Reply,
        stage: String,
        before: Reply? = null,
        after: Reply? = null,
    ) = post("deals/${deal.id}/move", "stage" to stage, "before_id" to before?.id, "after_id" to after?.id)

    private fun allDeals() = get("deals", "page_size" to 100)["items"].sortedBy { it["position"].doubleValue() }

    private fun positions() = allDeals().map { it["position"].doubleValue() }

    /** Deal names in a stage, top card first. */
    private fun column(stage: String) =
        allDeals().filter { it["stage"].stringValue() == stage }.map { it["name"].stringValue() }

    /** Three cards in New, a above b above c, and x in Proposal. */
    private inner class Board {
        // Each new deal goes on top, so create bottom first.
        val c = createDeal("name" to "c")
        val b = createDeal("name" to "b")
        val a = createDeal("name" to "a")
        val x = createDeal("name" to "x", "stage" to "proposal")
    }

    private fun fetchBoard(): Map<String, List<String>> {
        val reply = get("pipeline")
        assertEquals(200, reply.status, reply.text)
        return reply["columns"].associate { column ->
            column["stage"].stringValue() to column["deals"].values().map { it["name"].stringValue() }
        }
    }

    private fun logged(deal: Reply) = get("deals/${deal.id}/timeline").json.values().map { it["description"].stringValue() }

    @Test
    fun `moves keep their order when read back`() {
        val board = Board()

        assertEquals(200, move(board.c, "new", before = board.a, after = board.b).status)
        assertEquals(listOf("a", "c", "b"), column("new"))

        move(board.b, "new", after = board.a) // to the top
        assertEquals(listOf("b", "a", "c"), column("new"))

        move(board.b, "new", before = board.c) // to the bottom
        assertEquals(listOf("a", "c", "b"), column("new"))

        move(board.x, "new", before = board.a, after = board.c)
        assertEquals(listOf("a", "x", "c", "b"), column("new"))

        move(board.a, "negotiation") // an empty column
        assertEquals(listOf("a"), column("negotiation"))
        assertEquals(listOf("x", "c", "b"), column("new"))
    }

    @Test
    fun `40 drops into the same gap keep the order`() {
        val bottom = createDeal("name" to "bottom")
        val top = createDeal("name" to "top")
        val expected = mutableListOf("top", "bottom")
        var previous = bottom
        person = teammate(1)
        repeat(40) { number ->
            val card = createDeal("name" to "card $number", "stage" to "proposal")
            // Always just below the top card, above the one dropped last time.
            assertEquals(200, move(card, "new", before = top, after = previous).status)
            previous = card
            expected.add(1, "card $number")
        }

        assertEquals(expected, column("new"))
        val untouched = get("deals/${bottom.id}")
        assertEquals(bottom["updated_by"], untouched["updated_by"])
        assertEquals(bottom["version"], untouched["version"])
        assertTrue(positions().zipWithNext { first, second -> second - first }.min() >= 0.000001)
    }

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `a neighbour from another stage is refused`(above: Boolean) {
        val board = Board()

        val reply = if (above) move(board.a, "new", before = board.x) else move(board.a, "new", after = board.x)

        assertErrors(reply, "form" to "The board has changed. Refresh the page and move the card again.")
        assertEquals(listOf("a", "b", "c"), column("new"))
    }

    @Test
    fun `neighbours in the wrong order, missing or the card itself are refused`() {
        val board = Board()
        val before = positions()
        val refused = "form" to "The board has changed. Refresh the page and move the card again."

        // The card above is really the bottom one, and the card below the top one: a stale board.
        assertErrors(move(board.x, "new", before = board.c, after = board.a), refused)
        assertErrors(move(board.a, "new", before = board.a), refused)
        assertErrors(post("deals/${board.a.id}/move", "stage" to "new", "before_id" to 999), refused)

        assertEquals(listOf("a", "b", "c"), column("new"))
        assertEquals(before, positions())
    }

    @Test
    fun `of two drops into one place from the same board, the second is refused`() {
        val board = Board()
        val y = createDeal("name" to "y", "stage" to "proposal")
        val z = createDeal("name" to "z", "stage" to "proposal")
        val refused = "form" to "The board has changed. Refresh the page and move the card again."

        assertEquals(200, move(board.x, "new", before = board.a, after = board.b).status)
        assertErrors(move(y, "new", before = board.a, after = board.b), refused)
        assertEquals(200, move(y, "new", after = board.a).status)
        assertErrors(move(z, "new", after = board.a), refused) // no longer the top
        assertEquals(200, move(z, "new", before = board.c).status)
        assertErrors(move(y, "new", before = board.c), refused) // no longer the bottom
        assertErrors(move(y, "new"), refused) // not an empty column

        assertEquals(listOf("y", "a", "x", "b", "c", "z"), column("new"))
    }

    @Test
    fun `a closed deal that the board leaves out is no reason to refuse a drop beside it`() {
        val bottom = createDeal("name" to "bottom", "stage" to "won", "close_date" to "2026-06-01")
        createDeal("name" to "long ago", "stage" to "won", "close_date" to "2026-01-01")
        val top = createDeal("name" to "top", "stage" to "won", "close_date" to "2026-06-01")

        assertEquals(200, move(createDeal("name" to "x"), "won", before = top, after = bottom).status)

        assertEquals(listOf("top", "x", "bottom"), fetchBoard()["won"])
    }

    @Test
    fun `everything wrong with a move is listed at once`() {
        assertErrors(
            post("deals/x/move", "stage" to "maybe", "before_id" to "a", "after_id" to 1.5),
            "deal_id" to "Enter a whole number.",
            "stage" to "Choose one of the options.",
            "before_id" to "Enter a whole number.",
            "after_id" to "Enter a whole number.",
        )
        assertEquals(404, post("deals/999/move", "stage" to "new").status)
    }

    @Test
    fun `moving to another column changes the probability and logs it`() {
        val board = Board()

        val moved = move(board.a, "proposal", after = board.x)

        assertEquals("proposal", moved["stage"].stringValue())
        assertEquals(40, moved["probability"].intValue())
        assertEquals(listOf("Moved from New to Proposal"), logged(board.a))
    }

    @Test
    fun `moving to Won closes the deal today`() {
        assertEquals("2026-06-15", move(Board().a, "won")["close_date"].stringValue())
    }

    @Test
    fun `moving within a column changes neither`() {
        val board = Board()
        patch("deals/${board.a.id}", "probability" to 33)

        val moved = move(board.a, "new", before = board.c)

        assertEquals(33, moved["probability"].intValue())
        assertEquals(emptyList(), logged(board.a))
    }

    @Test
    fun `the board has the six stages, with deals in position order`() {
        val board = Board()
        move(board.c, "new", after = board.a)

        val columns = fetchBoard()

        assertEquals(listOf("new", "qualified", "proposal", "negotiation", "won", "lost"), columns.keys.toList())
        assertEquals(listOf("c", "a", "b"), columns["new"])
        assertEquals(listOf("x"), columns["proposal"])
    }

    @ParameterizedTest
    @ValueSource(strings = ["won", "lost"])
    fun `Won and Lost show only the last 30 days`(stage: String) {
        createDeal("name" to "day 0", "stage" to stage, "close_date" to "2026-06-15")
        createDeal("name" to "day 30", "stage" to stage, "close_date" to "2026-05-16")
        createDeal("name" to "day 31", "stage" to stage, "close_date" to "2026-05-15")
        createDeal("name" to "tomorrow", "stage" to stage, "close_date" to "2026-06-16")
        createDeal("name" to "old but open", "close_date" to "2025-01-01")

        val columns = fetchBoard()

        assertEquals(setOf("day 0", "day 30"), columns[stage]?.toSet())
        assertContains(columns["new"].orEmpty(), "old but open")
    }
}
