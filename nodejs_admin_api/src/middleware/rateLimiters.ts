import { rateLimit } from "express-rate-limit";

const createRateLimitMessage = (message: string) => ({
    success: false,
    message,
});

/**
 * Login / Auth brute-force protection (20 req / 15 min per IP)
 */
export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitMessage(
        "로그인 시도가 너무 많습니다. 15분 후 다시 시도해 주세요.",
    ),
});

/**
 * AI endpoint cost/abuse protection (60 req / 15 min per IP)
 */
export const aiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitMessage(
        "AI 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    ),
});

/**
 * General API rate protection (300 req / 15 min per IP)
 */
export const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: createRateLimitMessage(
        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    ),
});
