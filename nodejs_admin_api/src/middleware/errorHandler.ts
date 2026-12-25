import { Request, Response, NextFunction } from "express";

/**
 * Global Express error handling middleware.
 * Normalizes CORS, Multer file-size, and unexpected errors into consistent JSON responses.
 */
export const globalErrorHandler = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err?.message?.includes("CORS Policy Violation")) {
        return res.status(403).json({
            success: false,
            message: "CORS Policy Violation: Origin not allowed",
        });
    }

    if (err?.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
            success: false,
            message: "업로드 가능한 최대 파일 크기를 초과했습니다.",
        });
    }

    console.error(`[ERROR] ${req.method} ${req.url}:`, err);
    const statusCode = typeof err?.status === "number" ? err.status : 500;
    const message =
        process.env.NODE_ENV === "production" && statusCode >= 500
            ? "Internal Server Error"
            : err?.message || "Internal Server Error";

    return res.status(statusCode).json({
        success: false,
        message,
    });
};
