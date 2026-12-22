- Keep aplication layers clean.
- Do not use abstractions until they are needed (at least two usages, the more the better)

## Backend: clean architecture

Dependencies point inward: adapters → application → domain. Each business module (`crm`) and the `shared` code has these layers:

- **`domain`**: records and business rules (stages, probabilities, card positions, dashboard figures, and what each field may hold). Plain Kotlin: no Spring, SQL or JSON.
- **`application`**: the use cases, and the ports (interfaces) for what they need from outside. Knows only the domain, plus Spring's `@Service` and `@Transactional`.
- **`adapter.inbound`**: what calls the app: `web` (controllers, request and response classes) and `cli` (the seed command). Calls use cases and holds no business rules: it only checks that a value is of the right type and one of the listed options.
- **`adapter.outbound`**: what the app calls: `persistence` (Exposed tables and queries). Implements the ports.

Inbound and outbound adapters never use each other. `shared` never uses a module. A port is the one abstraction allowed with a single usage.

Kotlin code follows the official Kotlin coding conventions.

**The ArchUnit tests are sacred: never change, weaken, skip or work around them without asking the user first. They are the guardrails that keep the code clean and maintainable.**
