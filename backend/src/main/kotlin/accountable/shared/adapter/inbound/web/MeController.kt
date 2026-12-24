package accountable.shared.adapter.inbound.web

import accountable.shared.domain.Person
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

@Target(AnnotationTarget.VALUE_PARAMETER)
@Retention(AnnotationRetention.RUNTIME)
@AuthenticationPrincipal
annotation class SignedIn

@RestController
class MeController {
    @GetMapping("/api/me")
    fun me(@SignedIn person: Person) = mapOf("email" to person.email)
}
