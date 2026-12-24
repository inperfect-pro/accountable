package accountable.shared.adapter.inbound.web

import accountable.shared.application.SampleTeammates
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2Error
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm
import org.springframework.security.oauth2.jwt.BadJwtException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.JwtIssuerValidator
import org.springframework.security.oauth2.jwt.JwtTimestampValidator
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import java.time.Duration
import java.util.UUID

fun projectDecoder(issuer: String): JwtDecoder {
    val decoder = NimbusJwtDecoder.withJwkSetUri("$issuer/.well-known/jwks.json")
        .jwsAlgorithm(SignatureAlgorithm.ES256)
        .build()
    decoder.setJwtValidator(
        DelegatingOAuth2TokenValidator(
            JwtTimestampValidator(Duration.ZERO),
            JwtIssuerValidator(issuer),
            { jwt ->
                if (signedIn(jwt)) OAuth2TokenValidatorResult.success()
                else OAuth2TokenValidatorResult.failure(OAuth2Error("invalid_token"))
            },
        ),
    )
    return decoder
}

private fun signedIn(jwt: Jwt): Boolean {
    val id = runCatching { UUID.fromString(jwt.subject) }.getOrNull() ?: return false
    return id !in SampleTeammates.ids && jwt.expiresAt != null &&
        jwt.audience.orEmpty().contains("authenticated") && jwt.claims["role"] == "authenticated" &&
        jwt.claims["is_anonymous"] == false && !(jwt.claims["email"] as? String).isNullOrBlank()
}

fun sampleDecoder() = JwtDecoder { token ->
    val person = SampleTeammates.all.find { sampleToken(it) == token } ?: throw BadJwtException("Unknown teammate")
    Jwt.withTokenValue(token).header("typ", "local").subject(person.id.toString()).claim("email", person.email).build()
}
