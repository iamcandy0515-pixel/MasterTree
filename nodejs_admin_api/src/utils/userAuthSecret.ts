import crypto from "crypto";

/**
 * Derives a unique, server-only password per phone number using HMAC-SHA256.
 * Never exposed to client bundles.
 */
export function deriveUserPassword(cleanPhone: string): string {
    const secret =
        process.env.USER_AUTH_SECRET || process.env.SUPABASE_SERVICE_KEY;

    if (!secret) {
        throw new Error(
            "USER_AUTH_SECRET or SUPABASE_SERVICE_KEY must be configured.",
        );
    }

    const digest = crypto
        .createHmac("sha256", secret)
        .update(`mastertree-user:${cleanPhone}`)
        .digest("hex")
        .slice(0, 32);

    return `${digest}Aa1!`;
}

/**
 * Extracts the unique JWT signature suffix (last 32 chars) for session conflict detection.
 * Matches Flutter client's SupabaseService.extractSessionId().
 */
export function extractSessionId(accessToken: string): string {
    if (!accessToken) return "no_token";
    return accessToken.length > 32
        ? accessToken.slice(-32)
        : accessToken;
}
