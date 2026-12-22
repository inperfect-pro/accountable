package accountable.shared.adapter.inbound.web

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

/**
 * The only names this computer's browser uses for the app. Any other Host header is refused,
 * so a web page that points its own domain name at this computer can't read the data.
 */
private val ALLOWED_HOSTS = setOf("localhost", "127.0.0.1")

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class HostFilter : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val host = request.getHeader(HttpHeaders.HOST)?.substringBefore(':')
        if (host in ALLOWED_HOSTS) {
            chain.doFilter(request, response)
        } else {
            response.status = HttpStatus.BAD_REQUEST.value()
            response.contentType = "text/plain"
            response.writer.write("Invalid host header")
        }
    }
}
