import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateExternalHttpUrl } from "../src/utils/urlValidator";

describe("validateExternalHttpUrl", () => {
    it("allows valid public https and http URLs", () => {
        const httpsRes = validateExternalHttpUrl("https://drive.google.com/uc?id=12345");
        assert.equal(httpsRes.valid, true);
        assert.equal(httpsRes.parsedUrl?.hostname, "drive.google.com");

        const httpRes = validateExternalHttpUrl("http://example.com/tree.jpg");
        assert.equal(httpRes.valid, true);
    });

    it("rejects malformed URLs with 400", () => {
        const res = validateExternalHttpUrl("not-a-valid-url");
        assert.equal(res.valid, false);
        assert.equal(res.statusCode, 400);
    });

    it("rejects non-http(s) protocols with 400", () => {
        for (const url of [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "ftp://example.com/a.jpg",
            "data:image/png;base64,AAAA",
        ]) {
            const res = validateExternalHttpUrl(url);
            assert.equal(res.valid, false, `Expected ${url} to be rejected`);
            assert.equal(res.statusCode, 400);
        }
    });

    it("blocks localhost and private/link-local IP ranges (SSRF) with 403", () => {
        for (const url of [
            "http://localhost:3000/api/system/logs",
            "http://127.0.0.1:8080/secret",
            "http://[::1]:3000/",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/internal",
            "http://172.16.0.5/admin",
            "http://172.31.255.254/admin",
            "http://192.168.1.1/router",
            "http://service.internal/health",
            "http://printer.local/status",
        ]) {
            const res = validateExternalHttpUrl(url);
            assert.equal(res.valid, false, `Expected ${url} to be blocked`);
            assert.equal(res.statusCode, 403);
        }
    });

    it("allows public 172.x addresses outside 172.16-31 private range", () => {
        const res = validateExternalHttpUrl("https://172.32.0.1/image.png");
        assert.equal(res.valid, true);
    });
});
