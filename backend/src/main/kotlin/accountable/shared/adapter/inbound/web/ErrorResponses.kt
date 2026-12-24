package accountable.shared.adapter.inbound.web

import accountable.shared.domain.Invalid
import accountable.shared.domain.NotFound
import accountable.shared.domain.Stale
import accountable.shared.domain.WHOLE_FORM
import org.springframework.dao.DataAccessResourceFailureException
import org.springframework.http.HttpStatus
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.security.authentication.AuthenticationServiceException
import org.springframework.transaction.CannotCreateTransactionException
import org.springframework.web.HttpMediaTypeNotSupportedException
import org.springframework.web.HttpRequestMethodNotSupportedException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.servlet.resource.NoResourceFoundException

const val NOT_AN_OBJECT = "Send the data as a JSON object."

/** Every error looks the same: a message for each field, or for the whole form. */
class ErrorResponse(
    val errors: Map<String, String>,
) {
    constructor(message: String) : this(mapOf(WHOLE_FORM to message))
}

@RestControllerAdvice
class ErrorResponses {
    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    fun stale(error: Stale) = ErrorResponse(error.message.orEmpty())

    @ExceptionHandler(DataAccessResourceFailureException::class, CannotCreateTransactionException::class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    fun unavailable() = ErrorResponse("Can't reach the database. Try again in a minute.")

    /** The project's keys, which a token is checked against, can't be read. */
    @ExceptionHandler(AuthenticationServiceException::class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    fun uncheckedSignIn() = ErrorResponse("Can't check your sign-in. Try again in a minute.")

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNPROCESSABLE_CONTENT)
    fun invalid(error: Invalid) = ErrorResponse(error.errors)

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    fun notFound(error: NotFound) = ErrorResponse(error.message.orEmpty())

    // Refusing any other content type also keeps out forms on other web sites, which can't send JSON.
    @ExceptionHandler(HttpMessageNotReadableException::class, HttpMediaTypeNotSupportedException::class)
    @ResponseStatus(HttpStatus.UNPROCESSABLE_CONTENT)
    fun unreadable() = ErrorResponse(NOT_AN_OBJECT)

    @ExceptionHandler(NoResourceFoundException::class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    fun noSuchAddress() = ErrorResponse("There is nothing at this address.")

    @ExceptionHandler(HttpRequestMethodNotSupportedException::class)
    @ResponseStatus(HttpStatus.METHOD_NOT_ALLOWED)
    fun wrongMethod() = ErrorResponse("This address doesn't support that action.")
}
