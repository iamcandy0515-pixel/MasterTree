import { Request, Response } from "express";
import { usersService } from "../users.service";
import {
    userAuthService,
    UserAuthError,
} from "../services/user-auth.service";
import { successResponse, errorResponse } from "../../../utils/response";
import { logger } from "../../../utils/logger";
import { getErrorMessage } from "../../../utils/errorMessage";

/**
 * Auth Controller
 * Handles user authentication, token management, and profile retrieval.
 */
export class AuthController {
    /**
     * login: Entry point for authentication
     */
    static async login(req: Request, res: Response) {
        try {
            const { email, password, deviceId, deviceModel, osVersion, forceLogout } = req.body;
            if (!email || !password) return errorResponse(res, "Email and password are required", 400);

            const result = await usersService.login({ 
                email, 
                password, 
                deviceId, 
                deviceModel, 
                osVersion, 
                forceLogout: forceLogout === true || forceLogout === 'true'
            });
            
            logger.info(`User logged in: ${email}`);
            return successResponse(res, result, "Login successful");
        } catch (error: any) {
            logger.error("Login error", error.message);
            
            // Handle Single Session Conflict
            if (error.code === 'SESSION_ALREADY_EXISTS') {
                return res.status(409).json({
                    success: false,
                    message: error.message,
                    code: 'SESSION_ALREADY_EXISTS',
                    deviceModel: error.deviceModel
                });
            }
            
            return errorResponse(res, error.message, 401);
        }
    }

    /**
     * getMe: Protected route to get own profile
     */
    static async getMe(req: Request, res: Response) {
        try {
            // req.user is populated by verifyAdmin or general auth middleware
            return successResponse(
                res,
                { user: (req as any).user },
                "User profile retrieved",
            );
        } catch (error: any) {
            return errorResponse(res, getErrorMessage(error), 500);
        }
    }

    /**
     * checkUserStatus: Checks whether a user exists without exposing PII
     */
    static async checkUserStatus(req: Request, res: Response) {
        try {
            const { name, phone } = req.body;
            const exists = await userAuthService.checkUserExists(
                String(name || ""),
                String(phone || ""),
            );
            return successResponse(res, { exists });
        } catch (error: unknown) {
            return errorResponse(
                res,
                getErrorMessage(error, "Failed to check user status"),
                500,
            );
        }
    }

    /**
     * userAuth: Server-side user app authentication & registration
     */
    static async userAuth(req: Request, res: Response) {
        try {
            const {
                name,
                phone,
                email,
                entryCode,
                deviceId,
                deviceModel,
                osVersion,
                forceLogout,
            } = req.body;

            const result = await userAuthService.authenticateUser({
                name,
                phone,
                email,
                entryCode,
                deviceId,
                deviceModel,
                osVersion,
                forceLogout: forceLogout === true || forceLogout === "true",
            });

            return successResponse(res, result, "User authenticated");
        } catch (error: unknown) {
            if (error instanceof UserAuthError) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    code: error.code,
                    deviceModel: error.deviceModel,
                });
            }
            logger.error("User auth error", error);
            return errorResponse(
                res,
                getErrorMessage(error, "Authentication failed"),
                500,
            );
        }
    }

    /**
     * syncUserSession: Syncs active JWT session suffix after client setSession()
     */
    static async syncUserSession(req: Request, res: Response) {
        try {
            const user = (req as Request & { user?: { id: string } }).user;
            const authHeader = req.headers.authorization || "";
            const token = authHeader.replace("Bearer ", "");
            const { deviceId, deviceModel, osVersion } = req.body;

            if (!user?.id || !token) {
                return errorResponse(res, "Unauthorized", 401);
            }

            await userAuthService.syncUserSession(user.id, token, {
                deviceId,
                deviceModel,
                osVersion,
            });

            return successResponse(res, { synced: true });
        } catch (error: unknown) {
            return errorResponse(
                res,
                getErrorMessage(error, "Failed to sync session"),
                500,
            );
        }
    }
}
