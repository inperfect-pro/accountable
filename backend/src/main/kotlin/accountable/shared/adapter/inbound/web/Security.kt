package accountable.shared.adapter.inbound.web

import accountable.shared.application.People
import accountable.shared.domain.Person
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.SecurityFilterChain
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.servlet.HandlerExceptionResolver
import java.util.UUID

/** Gives a failure while checking who is signed in the same answer as one in a controller. */
private class SignInFailures(private val errors: HandlerExceptionResolver) : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        try {
            chain.doFilter(request, response)
        } catch (error: RuntimeException) {
            errors.resolveException(request, response, null, error) ?: throw error
        }
    }
}

@Configuration
@ConditionalOnWebApplication
class Security {
    @Bean
    fun decoder(settings: SignInSettings): JwtDecoder =
        if (settings.local) sampleDecoder() else projectDecoder("${settings.url}/auth/v1")

    @Bean
    fun filterChain(
        http: HttpSecurity,
        settings: SignInSettings,
        people: People,
        @Qualifier("handlerExceptionResolver") errors: HandlerExceptionResolver,
    ): SecurityFilterChain {
        val refused = AuthenticationEntryPoint { _, response, _ ->
            response.status = 401
            response.contentType = "application/json"
            response.writer.write("""{"errors":{"form":"Sign in to continue."}}""")
        }
        val connect = if (settings.local) "'self'" else "'self' ${settings.url}"
        val policy = "default-src 'self'; connect-src $connect; style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"
        http.addFilterBefore(SignInFailures(errors), BearerTokenAuthenticationFilter::class.java)
            .csrf { it.disable() }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .headers { it.contentSecurityPolicy { csp -> csp.policyDirectives(policy) } }
            .authorizeHttpRequests { it.requestMatchers("/api", "/api/**").authenticated().anyRequest().permitAll() }
            .exceptionHandling { it.authenticationEntryPoint(refused) }
            .oauth2ResourceServer { server ->
                server.authenticationEntryPoint(refused)
                server.jwt { jwt ->
                    jwt.jwtAuthenticationConverter { token ->
                        val person = Person(UUID.fromString(token.subject), requireNotNull(token.getClaimAsString("email")))
                        UsernamePasswordAuthenticationToken.authenticated(people.signedIn(person), null, emptyList())
                    }
                }
            }
        return http.build()
    }
}
