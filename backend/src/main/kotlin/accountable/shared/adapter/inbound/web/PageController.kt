package accountable.shared.adapter.inbound.web

import org.springframework.stereotype.Controller
import org.springframework.web.bind.annotation.GetMapping

@Controller
class PageController {
    @GetMapping("/", "/{section:^(?!api$|auth$|assets$)[^.]+}", "/{section:^(?!api$|auth$|assets$)[^.]+}/**")
    fun page() = "forward:/index.html"
}
