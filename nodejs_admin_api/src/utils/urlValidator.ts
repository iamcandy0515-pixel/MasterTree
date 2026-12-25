export interface UrlValidationResult {
    valid: boolean;
    reason?: string;
    statusCode?: number;
    parsedUrl?: URL;
}

/**
 * Validates that an external URL uses http/https and does not target
 * localhost or private/link-local IP ranges (SSRF protection).
 */
export function validateExternalHttpUrl(rawUrl: string): UrlValidationResult {
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(rawUrl);
    } catch {
        return {
            valid: false,
            reason: "유효하지 않은 URL입니다.",
            statusCode: 400,
        };
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return {
            valid: false,
            reason: "허용되지 않는 프로토콜입니다.",
            statusCode: 400,
        };
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    const isPrivateHost =
        hostname === "localhost" ||
        hostname === "::1" ||
        hostname === "[::1]" ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal") ||
        /^127\./.test(hostname) ||
        /^10\./.test(hostname) ||
        /^192\.168\./.test(hostname) ||
        /^169\.254\./.test(hostname) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
        /^0\./.test(hostname);

    if (isPrivateHost) {
        return {
            valid: false,
            reason: "허용되지 않는 호스트입니다.",
            statusCode: 403,
        };
    }

    return { valid: true, parsedUrl };
}
