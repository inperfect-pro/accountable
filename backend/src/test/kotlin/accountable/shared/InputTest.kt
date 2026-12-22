package accountable.shared

import accountable.shared.adapter.inbound.web.Input
import accountable.shared.adapter.inbound.web.date
import accountable.shared.adapter.inbound.web.moment
import accountable.shared.adapter.inbound.web.oneOf
import accountable.shared.adapter.inbound.web.text
import accountable.shared.adapter.inbound.web.whole
import accountable.shared.adapter.inbound.web.yesNo
import accountable.shared.application.Field
import accountable.shared.domain.Invalid
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import tools.jackson.databind.json.JsonMapper
import java.time.Instant
import java.time.LocalDate
import kotlin.test.assertEquals

class InputTest {
    private val json = JsonMapper.builder().build()

    private fun body(text: String) = Input.ofBody(json.readTree(text))

    private fun problemsOf(input: Input) = assertThrows<Invalid> { input.problems.throwIfAny() }.errors

    @Test
    fun `every wrong value is listed at once, whatever its shape`() {
        val input =
            body(
                """{"name": ["a"], "count": 99999999999999999999999, "size": {"a": 1}, "day": "soon",
                    "at": 7, "done": "maybe", "kind": "other"}""",
            )

        input.value("name", text)
        input.value("count", whole(0, 100))
        input.value("size", whole(0, 100))
        input.value("day", date)
        input.value("at", moment)
        input.value("done", yesNo)
        input.value("kind", oneOf(mapOf("a" to 1)))
        input.value("missing", text, required = true)

        assertEquals(
            mapOf(
                "name" to "Enter text.",
                "count" to "Must be 100 or less.",
                "size" to "Enter a whole number.",
                "day" to "Enter a date.",
                "at" to "Enter a date and time.",
                "done" to "Choose yes or no.",
                "kind" to "Choose one of the options.",
                "missing" to "This field is required.",
            ),
            problemsOf(input),
        )
    }

    @Test
    fun `left out, null and given are told apart`() {
        val input = body("""{"empty": null, "blank": "  ", "name": " Ann "}""")

        assertEquals(Field.LeftOut, input.optional("other", text))
        assertEquals(Field.Given(null), input.optional("empty", text))
        assertEquals(Field.Given(null), input.optional("blank", text))
        assertEquals(Field.Given("Ann"), input.optional("name", text))
        input.problems.throwIfAny()
    }

    @Test
    fun `a value that can't be null is refused when it is null or blank`() {
        val input = body("""{"empty": null, "blank": "  "}""")

        assertEquals(Field.Refused, input.value("empty", text))
        assertEquals(Field.Refused, input.value("blank", text))
        assertEquals(setOf("empty", "blank"), problemsOf(input).keys)
    }

    @ParameterizedTest
    @CsvSource("5,5", "5.0,5", "'\"5\"',5", "-1,", "1.5,", "'\"\"',", "true,", "1e999,", "'\"1e999999999\"',", "101,")
    fun `whole numbers`(
        written: String,
        expected: Long?,
    ) {
        val read = body("""{"n": $written}""").value("n", whole(0, 100))

        assertEquals(expected?.let { Field.Given(it) } ?: Field.Refused, read)
    }

    @ParameterizedTest
    @ValueSource(strings = ["100e2147483647", "-100e2147483647", "1e-2147483647", "10e2147483647", "1e999999999"])
    fun `a number too long to write out is refused like any other`(written: String) {
        assertEquals(Field.Refused, body("""{"n": "$written"}""").value("n", whole(0, 100)))
    }

    @ParameterizedTest
    @ValueSource(
        strings = ["2026-06-14T09:30:00+02:00", "2026-06-14T07:30:00Z", "2026-06-14T07:30", "2026-06-14 07:30:00.000"],
    )
    fun `a time without a zone is in UTC`(written: String) {
        val read = body("""{"at": "$written"}""").value("at", moment)

        assertEquals(Field.Given(Instant.parse("2026-06-14T07:30:00Z")), read)
    }

    @ParameterizedTest
    @ValueSource(strings = ["+12026-01-01", "-0005-01-01", "2026-02-30", "2026-6-1"])
    fun `dates the database can't sort are refused`(written: String) {
        assertEquals(Field.Refused, body("""{"day": "$written"}""").value("day", date))
    }

    @Test
    fun `a leap day is a date`() {
        assertEquals(Field.Given(LocalDate.of(2028, 2, 29)), body("""{"day": "2028-02-29"}""").value("day", date))
    }

    @Test
    fun `a body that isn't an object is refused as a whole`() {
        assertEquals(setOf("form"), assertThrows<Invalid> { body("[1]") }.errors.keys)
    }
}
