/**
 * Safely extracts a human-readable error message from an unknown thrown value.
 */
export function getErrorMessage(
    error: unknown,
    fallback = "Unknown error",
): string {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    if (
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof (error as { message?: unknown }).message === "string"
    ) {
        return (error as { message: string }).message;
    }
    if (typeof error === "string" && error.length > 0) {
        return error;
    }
    return fallback;
}

/**
 * Safely extracts an error code property (e.g. Postgres / Multer error code) if present.
 */
export function getErrorCode(error: unknown): string | undefined {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof (error as { code?: unknown }).code === "string"
    ) {
        return (error as { code: string }).code;
    }
    return undefined;
}
