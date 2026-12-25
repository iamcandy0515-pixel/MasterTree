import { Router } from "express";
import { AuthController } from "./controllers/auth.controller";
import { UserManagementController } from "./controllers/user-management.controller";
import { verifyAdmin } from "../../middleware/verifyAdmin";
import { verifyUser } from "../../middleware/verifyUser";
import { authRateLimiter } from "../../middleware/rateLimiters";

const router = Router();

/**
 * Public Authentication Routes
 */
router.post("/login", authRateLimiter, AuthController.login);
router.post("/check-status", authRateLimiter, AuthController.checkUserStatus);
router.post("/user-auth", authRateLimiter, AuthController.userAuth);
router.post("/sync-session", verifyUser, AuthController.syncUserSession);

/**
 * Protected Personal Profile Routes
 */
router.get("/me", verifyAdmin, AuthController.getMe);

/**
 * Administrative User Management Routes
 */
router.get("/", verifyAdmin, UserManagementController.listUsers);

router.patch(
    "/:id/status",
    verifyAdmin,
    UserManagementController.updateUserStatus
);

router.patch(
    "/:id",
    verifyAdmin,
    UserManagementController.updateUser
);

router.delete(
    "/:id",
    verifyAdmin,
    UserManagementController.deleteUser
);

export default router;
