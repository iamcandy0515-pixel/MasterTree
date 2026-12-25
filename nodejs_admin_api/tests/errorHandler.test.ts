import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { globalErrorHandler } from "../src/middleware/errorHandler";

function createMockRes(headersSent = false) {
    let statusCode = 200;
    let body: any = null;
    const res: any = {
        headersSent,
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

describe("globalErrorHandler", () => {
    const mockReq: any = { method: "POST", url: "/api/test" };

    it("delegates to next(err) if headers were already sent", () => {
        const res = createMockRes(true);
        let delegatedErr: any = null;
        const err = new Error("late error");

        globalErrorHandler(err, mockReq, res, (e: any) => {
            delegatedErr = e;
        });

        assert.equal(delegatedErr, err);
    });

    it("returns 403 JSON for CORS Policy Violation", () => {
        const res = createMockRes();
        globalErrorHandler(
            new Error("CORS Policy Violation: Origin not allowed"),
            mockReq,
            res,
            () => {},
        );

        assert.equal(res.getStatus(), 403);
        assert.deepEqual(res.getBody(), {
            success: false,
            message: "CORS Policy Violation: Origin not allowed",
        });
    });

    it("returns 413 JSON for Multer LIMIT_FILE_SIZE", () => {
        const res = createMockRes();
        const err: any = new Error("File too large");
        err.code = "LIMIT_FILE_SIZE";

        globalErrorHandler(err, mockReq, res, () => {});

        assert.equal(res.getStatus(), 413);
        assert.equal(res.getBody().success, false);
    });

    it("hides internal 500 error details in production", () => {
        const prevEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";
        try {
            const res = createMockRes();
            globalErrorHandler(
                new Error("Sensitive DB connection string leak"),
                mockReq,
                res,
                () => {},
            );

            assert.equal(res.getStatus(), 500);
            assert.deepEqual(res.getBody(), {
                success: false,
                message: "Internal Server Error",
            });
        } finally {
            process.env.NODE_ENV = prevEnv;
        }
    });
});
