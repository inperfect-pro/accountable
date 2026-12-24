package accountable.shared.adapter.inbound.web

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.core.env.Environment
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class HostFilter(environment: Environment) : OncePerRequestFilter() {
    private val render = environment.matchesProfiles("render")
    private val hosts =
        if (render) setOf(environment.getRequiredProperty("RENDER_EXTERNAL_HOSTNAME"))
        else setOf("localhost", "127.0.0.1")

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val host = request.getHeader("Host").orEmpty()
        val origin = request.getHeader("Origin")
        val scheme = if (render) "https" else "http"
        when {
            request.requestURI == "/health" -> chain.doFilter(request, response)
            host.substringBefore(':') !in hosts -> response.status = 400
            render && !request.isSecure -> response.status = 403
            origin != null && origin != "$scheme://$host" -> response.status = 403
            request.getHeader("Sec-Fetch-Site") == "cross-site" && request.requestURI.startsWith("/api") ->
                response.status = 403
            else -> chain.doFilter(request, response)
        }
    }
}
