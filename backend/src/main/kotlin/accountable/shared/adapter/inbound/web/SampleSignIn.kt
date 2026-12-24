package accountable.shared.adapter.inbound.web

import accountable.shared.application.SampleTeammates
import accountable.shared.domain.Person
import org.springframework.context.annotation.Profile
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant

const val SAMPLE_PASSWORD = "sample teammate"

fun sampleToken(person: Person) = "local-${person.id}"

@RestController
@Profile("local")
class SampleSignIn {
    @PostMapping("/auth/v1/token")
    fun token(
        @RequestParam("grant_type") grant: String,
        @RequestBody body: Map<String, Any?>,
    ): ResponseEntity<*> {
        val person = SampleTeammates.all.find {
            when (grant) {
                "password" -> it.email.equals(body["email"] as? String, ignoreCase = true) && body["password"] == SAMPLE_PASSWORD
                "refresh_token" -> body["refresh_token"] == "refresh-${it.id}"
                else -> false
            }
        } ?: return ResponseEntity.badRequest().body(mapOf("code" to "invalid_credentials", "message" to "Invalid credentials"))
        return ResponseEntity.ok(
            mapOf(
                "access_token" to sampleToken(person),
                "token_type" to "bearer",
                "expires_in" to 3600,
                "expires_at" to Instant.now().epochSecond + 3600,
                "refresh_token" to "refresh-${person.id}",
                "user" to mapOf("id" to person.id, "email" to person.email, "aud" to "authenticated"),
            ),
        )
    }

    @PostMapping("/auth/v1/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun logout() = Unit
}
