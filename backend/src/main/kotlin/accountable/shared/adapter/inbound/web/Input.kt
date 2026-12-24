package accountable.shared.adapter.inbound.web

import accountable.shared.application.Field
import accountable.shared.application.Listing
import accountable.shared.application.or
import accountable.shared.domain.Invalid
import accountable.shared.domain.Problems
import accountable.shared.domain.REQUIRED
import accountable.shared.domain.WHOLE_FORM
import tools.jackson.databind.JsonNode
import tools.jackson.databind.node.JsonNodeFactory
import tools.jackson.databind.node.ObjectNode

private const val MAX_PAGE = 1_000_000L
private const val MAX_PAGE_SIZE = 100L
private const val PAGE_SIZE = 25L

/** An id that no record has. */
private const val NO_ID = 0L

/**
 * Reads a request one field at a time. A wrong value goes on the list of [problems] and reading goes on,
 * so that one response can name everything that is wrong.
 */
class Input private constructor(
    private val node: (String) -> JsonNode?,
) {
    val problems = Problems()

    /** A field that can be null. */
    fun <T : Any> optional(
        name: String,
        parse: Parser<T>,
    ): Field<T?> {
        val given = node(name) ?: return Field.LeftOut
        if (given.isNull) return Field.Given(null)
        return try {
            Field.Given(parse.read(given))
        } catch (refusal: Refusal) {
            refuse(name, refusal.reason)
        }
    }

    /** A field that can't be null. A [required] one can't be left out either. */
    fun <T : Any> value(
        name: String,
        parse: Parser<T>,
        required: Boolean = false,
    ): Field<T> =
        when (val field = optional(name, parse)) {
            is Field.Given -> field.value?.let { Field.Given(it) } ?: refuse(name, parse.ifNull ?: REQUIRED)
            Field.LeftOut -> if (required) refuse(name, REQUIRED) else Field.LeftOut
            Field.Refused -> Field.Refused
        }

    /**
     * The id in the address. A wrong one is put on the list and read as an id that no record has,
     * so that the rest of the request is still checked.
     */
    fun pathId(
        name: String,
        written: String,
    ): Long =
        try {
            anyId.read(JsonNodeFactory.instance.stringNode(written)) ?: NO_ID
        } catch (refusal: Refusal) {
            problems.add(name, refusal.reason)
            NO_ID
        }

    /** The text to search for. */
    fun search() = optional("q", anyText).or("").orEmpty()

    /** Search, sort and paging, which are the same for every table. */
    fun <S : Any> listing(
        sorts: Map<String, S>,
        default: S,
    ): Listing<S> =
        Listing(
            search = search(),
            sort = optional("sort", oneOf(sorts + ("" to default), "You can't sort by that column.")).or(default) ?: default,
            descending = value("order", oneOf(mapOf("asc" to false, "desc" to true))).or(false),
            page = value("page", whole(1, MAX_PAGE)).or(1).toInt(),
            pageSize = value("page_size", whole(1, MAX_PAGE_SIZE)).or(PAGE_SIZE).toInt(),
        )

    private fun refuse(
        name: String,
        reason: String,
    ): Field.Refused {
        problems.add(name, reason)
        return Field.Refused
    }

    companion object {
        fun ofBody(body: JsonNode): Input {
            if (body !is ObjectNode) throw Invalid(WHOLE_FORM, NOT_AN_OBJECT)
            return Input(body::get)
        }

        fun ofQuery(parameters: Map<String, String>) =
            Input { name -> parameters[name]?.let { JsonNodeFactory.instance.stringNode(it) } }

        /** The id in the address of a request that sends nothing else. */
        fun onlyId(
            name: String,
            written: String,
        ): Long {
            val input = ofQuery(emptyMap())
            return input.pathId(name, written).also { input.problems.throwIfAny() }
        }
    }
}
