import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Ensure Supabase client env fallback is set before loading supabaseClient
process.env.SUPABASE_URL = process.env.SUPABASE_URL || "https://example.supabase.co";
process.env.SUPABASE_SERVICE_KEY =
    process.env.SUPABASE_SERVICE_KEY || "test-service-role-key-placeholder";
process.env.SUPABASE_SERVICE_ROLE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY || "test-service-role-key-placeholder";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { verifyAdmin } = require("../src/middleware/verifyAdmin");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { verifyUser } = require("../src/middleware/verifyUser");

function createMockRes() {
    let statusCode = 200;
    let body: any = null;
    const res: any = {
        status(code: number) {
            statusCode = code;
            return res;
        },
        json(payload: any) {
            body = payload;
            return res;
        },
        getStatus: () => statusCode,
        getBody: () => body,
    };
    return res;
}

describe("Auth Middlewares (verifyAdmin / verifyUser)", () => {
    it("verifyAdmin returns 401 when Authorization header is missing", async () => {
        const req: any = { headers: {} };
        const res = createMockRes();
        let nextCalled = false;

        await verifyAdmin(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, false);
        assert.equal(res.getStatus(), 401);
        assert.deepEqual(res.getBody(), { error: "No token provided" });
    });

    it("verifyUser returns 401 when Authorization header is missing", async () => {
        const req: any = { headers: {} };
        const res = createMockRes();
        let nextCalled = false;

        await verifyUser(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, false);
        assert.equal(res.getStatus(), 401);
        assert.deepEqual(res.getBody(), { error: "No token provided" });
    });
});
