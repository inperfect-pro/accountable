from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import config, db, seed
from backend.crm import router as crm_router
from backend.errors import Invalid, NotFound

# The only names this computer's browser uses for the app. Any other Host header is refused,
# so a web page that points its own domain name at this computer can't read the data.
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    url = config.database_url()
    is_new = db.database_is_new(url)
    app.state.engine = db.make_engine(url)
    db.create_tables(app.state.engine)
    if is_new:
        # Only a new database: one that was emptied by hand stays empty.
        seed.reset(app.state.engine)
    yield
    app.state.engine.dispose()


def _plain_message(error: dict) -> str:
    kind = error["type"]
    limits = error.get("ctx", {})
    if kind in ("missing", "string_too_short") or (error.get("input") is None and kind.endswith("_type")):
        return "This field is required."
    if kind == "value_error":
        return str(limits["error"])
    if kind == "greater_than_equal":
        return f"Must be {limits['ge']} or more."
    if kind == "less_than_equal":
        return f"Must be {limits['le']} or less."
    if kind in ("literal_error", "enum"):
        return "Choose one of the options."
    if kind.startswith("datetime"):
        return "Enter a date and time."
    if kind.startswith("date"):
        return "Enter a date."
    if kind.startswith("int"):
        return "Enter a whole number."
    return error["msg"]


def _errors(status: int, errors: dict[str, str]) -> JSONResponse:
    return JSONResponse({"errors": errors}, status_code=status)


# Starlette types every handler as taking any exception; each is only called with the class it is added for.
def _validation_failed(request: Request, exception: Exception) -> JSONResponse:
    assert isinstance(exception, RequestValidationError)
    errors = {}
    for error in exception.errors():
        # The location starts with "body", "query" or "path"; a rule on the whole body has nothing after it.
        field = str(error["loc"][1]) if len(error["loc"]) > 1 else "form"
        errors.setdefault(field, _plain_message(error))
    return _errors(422, errors)


def _invalid(request: Request, exception: Exception) -> JSONResponse:
    assert isinstance(exception, Invalid)
    return _errors(422, {exception.field: exception.message})


def _not_found(request: Request, exception: Exception) -> JSONResponse:
    assert isinstance(exception, NotFound)
    return _errors(404, {"form": str(exception)})


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.add_exception_handler(RequestValidationError, _validation_failed)
    app.add_exception_handler(Invalid, _invalid)
    app.add_exception_handler(NotFound, _not_found)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(crm_router, prefix="/api")
    return app


app = create_app()
