import os
from base64 import b64decode
from binascii import Error
from secrets import compare_digest

from fastapi.responses import JSONResponse, RedirectResponse


def authorized(header, expected):
    scheme, _, encoded = header.partition(" ")
    if scheme.lower() != "basic":
        return False
    try:
        supplied = b64decode(encoded, validate=True)
    except (Error, ValueError):
        return False
    return compare_digest(supplied, expected)


def configure_access(app):
    password = os.environ.get("ROOTLINE_ACCESS_PASSWORD")
    username = os.environ.get("ROOTLINE_ACCESS_USERNAME", "rootline")
    if password is None:
        if "ROOTLINE_ACCESS_USERNAME" in os.environ:
            raise RuntimeError("Set ROOTLINE_ACCESS_PASSWORD when configuring Rootline access.")
        return
    if not username.strip() or ":" in username or not password.strip():
        raise RuntimeError("Rootline access requires a username without a colon and a nonempty password.")
    expected = f"{username}:{password}".encode("utf-8")

    @app.middleware("http")
    async def require_credentials(request, call_next):
        if not authorized(request.headers.get("authorization", ""), expected):
            return JSONResponse(
                {"detail": "Sign in to access Rootline."},
                status_code=401,
                headers={
                    "WWW-Authenticate": 'Basic realm="Rootline", charset="UTF-8"',
                    "Cache-Control": "no-store",
                },
            )
        if request.method not in {"GET", "HEAD", "OPTIONS"} and request.headers.get(
            "sec-fetch-site"
        ) in {"cross-site", "same-site"}:
            return JSONResponse({"detail": "Submit changes from the Rootline site."}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response


def sign_in(next: str = "/"):
    path, _, _ = next.partition("?")
    if path not in {"/", "/history", "/failures", "/sensitivity", "/sweep", "/learn"}:
        next = "/"
    return RedirectResponse(next, status_code=303, headers={"Cache-Control": "no-store"})
