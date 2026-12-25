import { describe, it } from "node:test";
import assert from "node:assert/strict";

process.env.SUPABASE_URL = process.env.SUPABASE_URL || "https://example.supabase.co";
process.env.SUPABASE_SERVICE_KEY =
    process.env.SUPABASE_SERVICE_KEY || "test-service-role-key-placeholder";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { SettingsController } = require("../src/modules/settings/settings.controller");

function createMockRes() {
    let statusCode = 200;
    let body: unknown = null;
    const res = {
        status(code: number) {
            statusCode = code;
            return res;
        },
        json(payload: unknown) {
            body = payload;
            return res;
        },
        getStatus: () => statusCode,
        getBody: () => body,
    };
    return res;
}

describe("SettingsController.verifyEntryCode", () => {
    it("returns 400 when entryCode is missing", async () => {
        const req = { body: {} };
        const res = createMockRes();

        await SettingsController.verifyEntryCode(req, res);

        assert.equal(res.getStatus(), 400);
        assert.deepEqual(res.getBody(), {
            success: false,
            message: "Entry code is required",
            data: undefined,
        });
    });

    it("returns 400 when entryCode is not a string", async () => {
        const req = { body: { entryCode: 1234 } };
        const res = createMockRes();

        await SettingsController.verifyEntryCode(req, res);

        assert.equal(res.getStatus(), 400);
    });
});
