package accountable.shared.application

import org.springframework.stereotype.Service
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/** The only place the backend reads the time, so tests can fix it. */
@Service
class TimeSource(
    private val clock: Clock,
) {
    /** This computer's time zone. */
    val zone get() = clock.zone

    /** The date on this computer. */
    fun today(): LocalDate = LocalDate.now(clock)

    /** To the microsecond, which is what the database keeps. */
    fun now(): Instant = clock.instant().truncatedTo(ChronoUnit.MICROS)
}
