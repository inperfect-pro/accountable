package accountable.shared.adapter.inbound.web

import org.springframework.core.io.Resource
import org.springframework.http.CacheControl
import org.springframework.stereotype.Component
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer
import org.springframework.web.servlet.resource.PathResourceResolver
import java.time.Duration

private const val BUILT = "classpath:/static/"

/** Addresses that belong to the API, the sign-in or a built file, so they are missing when there is nothing at them. */
private val NOT_A_PAGE = Regex("api(/.*)?|auth/.*|assets/.*")

/** Serves the built frontend. */
@Component
class BuiltFiles : WebMvcConfigurer {
    override fun addResourceHandlers(registry: ResourceHandlerRegistry) {
        // Browsers can keep these: their names change whenever they do.
        registry.addResourceHandler("/assets/*")
            .addResourceLocations("${BUILT}assets/")
            .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
        registry.addResourceHandler("/**")
            .addResourceLocations(BUILT)
            .resourceChain(false)
            .addResolver(PageResolver())
    }
}

/** Gives the app for every address without a file of its own, so that the app can say what is there. */
private class PageResolver : PathResourceResolver() {
    override fun getResource(
        resourcePath: String,
        location: Resource,
    ): Resource? =
        super.getResource(resourcePath, location)
            ?: if (NOT_A_PAGE.matches(resourcePath)) null else super.getResource("index.html", location)
}
