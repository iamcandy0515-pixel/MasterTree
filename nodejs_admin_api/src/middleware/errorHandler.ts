import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";
import { getErrorCode, getErrorMessage } from "../utils/errorMessage";

/**
 * Global Express error handling middleware.
 * Normalizes CORS, Multer file-size, and unexpected errors into consistent JSON responses.
 */
export const globalErrorHandler = (
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    if (res.headersSent) {
        return next(err);
    }

    const rawMessage = getErrorMessage(err, "Internal Server Error");
    const errCode = getErrorCode(err);

    if (rawMessage.includes("CORS Policy Violation")) {
        return res.status(403).json({
            success: false,
            message: "CORS Policy Violation: Origin not allowed",
        });
    }

    if (errCode === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
            success: false,
            message: "업로드 가능한 최대 파일 크기를 초과했습니다.",
        });
    }

    logger.error(`[ERROR] ${req.method} ${req.url}`, err);
    const statusCode =
        typeof err === "object" &&
        err !== null &&
        "status" in err &&
        typeof (err as { status?: unknown }).status === "number"
            ? (err as { status: number }).status
            : 500;
    const message =
        process.env.NODE_ENV === "production" && statusCode >= 500
            ? "Internal Server Error"
            : rawMessage;

    return res.status(statusCode).json({
        success: false,
        message,
    });
};
