import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    deriveUserPassword,
    extractSessionId,
} from "../src/utils/userAuthSecret";

describe("userAuthSecret", () => {
    it("derives deterministic, strong, unique passwords per phone number", () => {
        process.env.USER_AUTH_SECRET = "unit-test-secret-key-32-chars-min";

        const pw1a = deriveUserPassword("01012345678");
        const pw1b = deriveUserPassword("01012345678");
        const pw2 = deriveUserPassword("01098765432");

        assert.equal(pw1a, pw1b);
        assert.notEqual(pw1a, pw2);
        assert.equal(pw1a.length, 36);
        assert.notEqual(pw1a, "admin1234");
    });

    it("extracts last 32 chars as session id and handles short/empty tokens", () => {
        const fakeJwt =
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.unique_signature_1234567890abcdef";
        assert.equal(
            extractSessionId(fakeJwt),
            fakeJwt.slice(-32),
        );
        assert.equal(extractSessionId("short"), "short");
        assert.equal(extractSessionId(""), "no_token");
    });
});
