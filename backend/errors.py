"""Errors a module's functions raise. The app turns them into responses."""


class Invalid(Exception):
    """A request that breaks a rule. `field` is "form" when no single field is at fault."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


class NotFound(Exception):
    def __init__(self, kind: str):
        super().__init__(f"This {kind} no longer exists.")
