"""Security & JWT verification tests using real cryptographic keys (RS256 & ES256)."""

from __future__ import annotations

import json
import time
from uuid import UUID

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from app.core.config import Settings
from app.core.errors import ApiError
from app.core.security import JWKSCache, verify_supabase_token

ISSUER = "https://demo-project.supabase.co/auth/v1"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"
USER_A = "00000000-0000-4000-8000-00000000000a"


def _make_es256_pair(kid: str = "ec-key-1"):
    priv = ec.generate_private_key(ec.SECP256R1())
    pub_jwk = json.loads(ECAlgorithm.to_jwk(priv.public_key()))
    pub_jwk["kid"] = kid
    pub_jwk["use"] = "sig"
    pub_jwk["alg"] = "ES256"
    return priv, pub_jwk


def _make_rs256_pair(kid: str = "rsa-key-1"):
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pub_jwk = json.loads(RSAAlgorithm.to_jwk(priv.public_key()))
    pub_jwk["kid"] = kid
    pub_jwk["use"] = "sig"
    pub_jwk["alg"] = "RS256"
    return priv, pub_jwk


def _jwks_transport(keys: list[dict]) -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == JWKS_URL:
            return httpx.Response(200, json={"keys": keys})
        return httpx.Response(404)

    return httpx.MockTransport(handler)


def _settings(mode: str = "jwks", secret: str = "") -> Settings:
    return Settings(
        supabase_url="https://demo-project.supabase.co",
        supabase_publishable_key="sb_publishable_demo_key",
        supabase_jwt_verify_mode=mode,  # type: ignore[arg-type]
        supabase_jwt_audience="authenticated",
        supabase_jwt_secret=secret,
    )


@pytest.mark.asyncio
async def test_valid_es256_jwks_token():
    priv, jwk = _make_es256_pair()
    token = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "email": "patient.a@example.com",
            "aud": "authenticated",
            "iss": ISSUER,
            "exp": int(time.time()) + 3600,
        },
        priv,
        algorithm="ES256",
        headers={"kid": "ec-key-1"},
    )
    user = await verify_supabase_token(
        token,
        _settings("jwks"),
        jwks_cache=JWKSCache(),
        transport=_jwks_transport([jwk]),
    )
    assert user.user_id == UUID(USER_A)
    assert user.email == "patient.a@example.com"


@pytest.mark.asyncio
async def test_valid_rs256_jwks_token_and_key_rotation():
    priv1, jwk1 = _make_rs256_pair("old-key")
    priv2, jwk2 = _make_rs256_pair("new-key")
    cache = JWKSCache(ttl_seconds=300)

    # Initial fetch populates only old-key
    t1 = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": ISSUER,
            "exp": int(time.time()) + 300,
        },
        priv1,
        algorithm="RS256",
        headers={"kid": "old-key"},
    )
    await verify_supabase_token(
        t1, _settings("jwks"), jwks_cache=cache, transport=_jwks_transport([jwk1])
    )

    # Rotate key -> cache should automatically refetch new-key
    t2 = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": ISSUER,
            "exp": int(time.time()) + 300,
        },
        priv2,
        algorithm="RS256",
        headers={"kid": "new-key"},
    )
    user = await verify_supabase_token(
        t2, _settings("jwks"), jwks_cache=cache, transport=_jwks_transport([jwk1, jwk2])
    )
    assert user.user_id == UUID(USER_A)


@pytest.mark.asyncio
async def test_expired_token_rejected():
    priv, jwk = _make_es256_pair()
    token = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": ISSUER,
            "exp": int(time.time()) - 60,
        },
        priv,
        algorithm="ES256",
        headers={"kid": "ec-key-1"},
    )
    with pytest.raises(ApiError) as exc:
        await verify_supabase_token(
            token, _settings("jwks"), jwks_cache=JWKSCache(), transport=_jwks_transport([jwk])
        )
    assert exc.value.status_code == 401
    assert exc.value.code == "token_expired"


@pytest.mark.asyncio
async def test_wrong_audience_and_issuer_rejected():
    priv, jwk = _make_es256_pair()
    bad_aud = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "wrong-aud",
            "iss": ISSUER,
            "exp": int(time.time()) + 300,
        },
        priv,
        algorithm="ES256",
        headers={"kid": "ec-key-1"},
    )
    with pytest.raises(ApiError) as exc:
        await verify_supabase_token(
            bad_aud, _settings("jwks"), jwks_cache=JWKSCache(), transport=_jwks_transport([jwk])
        )
    assert exc.value.status_code == 401

    bad_iss = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": "https://evil.example.com/auth/v1",
            "exp": int(time.time()) + 300,
        },
        priv,
        algorithm="ES256",
        headers={"kid": "ec-key-1"},
    )
    with pytest.raises(ApiError) as exc2:
        await verify_supabase_token(
            bad_iss, _settings("jwks"), jwks_cache=JWKSCache(), transport=_jwks_transport([jwk])
        )
    assert exc2.value.status_code == 401


@pytest.mark.asyncio
async def test_tampered_signature_and_alg_none_rejected():
    priv1, jwk1 = _make_es256_pair("ec-key-1")
    priv2, _ = _make_es256_pair("ec-key-1")
    forged = jwt.encode(
        {
            "sub": USER_A,
            "role": "authenticated",
            "aud": "authenticated",
            "iss": ISSUER,
            "exp": int(time.time()) + 300,
        },
        priv2,
        algorithm="ES256",
        headers={"kid": "ec-key-1"},
    )
    with pytest.raises(ApiError) as exc:
        await verify_supabase_token(
            forged, _settings("jwks"), jwks_cache=JWKSCache(), transport=_jwks_transport([jwk1])
        )
    assert exc.value.status_code == 401

    # Algorithm confusion / "none" rejected
    alg_none = jwt.encode(
        {"sub": USER_A, "role": "authenticated", "aud": "authenticated", "iss": ISSUER},
        key="",
        algorithm="none",
    )
    with pytest.raises(ApiError) as exc2:
        await verify_supabase_token(
            alg_none, _settings("jwks"), jwks_cache=JWKSCache(), transport=_jwks_transport([jwk1])
        )
    assert exc2.value.status_code == 401
    assert exc2.value.code == "unsupported_algorithm"


@pytest.mark.asyncio
async def test_auth_api_verification_mode():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/v1/user":
            if request.headers.get("Authorization") == "Bearer a.b.c":
                return httpx.Response(
                    200,
                    json={"id": USER_A, "email": "patient.a@example.com", "role": "authenticated"},
                )
            return httpx.Response(401, json={"msg": "invalid"})
        return httpx.Response(404)

    user = await verify_supabase_token(
        "a.b.c", _settings("auth_api"), transport=httpx.MockTransport(handler)
    )
    assert user.user_id == UUID(USER_A)

    with pytest.raises(ApiError) as exc:
        await verify_supabase_token(
            "x.y.z", _settings("auth_api"), transport=httpx.MockTransport(handler)
        )
    assert exc.value.status_code == 401
