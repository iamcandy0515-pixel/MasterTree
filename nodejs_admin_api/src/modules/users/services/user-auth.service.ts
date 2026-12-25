import { supabase } from "../../../config/supabaseClient";
import { TablesUpdate } from "../../../types/database.types";
import { settingsService } from "../../settings/settings.service";
import { logger } from "../../../utils/logger";
import { getErrorCode } from "../../../utils/errorMessage";
import {
    deriveUserPassword,
    extractSessionId,
} from "../../../utils/userAuthSecret";

export interface UserAuthRequest {
    name: string;
    phone: string;
    email?: string;
    entryCode: string;
    deviceId?: string;
    deviceModel?: string;
    osVersion?: string;
    forceLogout?: boolean;
}

export interface UserAuthResult {
    isExistingUser: boolean;
    remainingDays: number | null;
    refreshToken: string;
    accessToken: string;
}

export class UserAuthError extends Error {
    public readonly statusCode: number;
    public readonly code: string;
    public readonly deviceModel?: string;

    constructor(
        message: string,
        statusCode: number,
        code: string,
        deviceModel?: string,
    ) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.deviceModel = deviceModel;
    }
}

function normalizePhone(phone: string): string {
    return phone.replace(/[^0-9]/g, "");
}

function calculateRemainingDays(expiredAtRaw?: string | null): number | null {
    if (!expiredAtRaw) return null;
    const expiredAt = new Date(expiredAtRaw);
    if (Number.isNaN(expiredAt.getTime())) return null;
    const diffMs = expiredAt.getTime() - Date.now();
    if (diffMs < 0) return -1;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export class UserAuthService {
    /**
     * Checks whether a user with matching name + phone exists without leaking PII.
     */
    async checkUserExists(name: string, phone: string): Promise<boolean> {
        const cleanPhone = normalizePhone(phone);
        if (!name.trim() || !cleanPhone) return false;

        const { data } = await supabase
            .from("users")
            .select("id")
            .eq("name", name.trim())
            .eq("phone", cleanPhone)
            .maybeSingle();

        return Boolean(data);
    }

    /**
     * Authenticates or registers a user app client on the server.
     * Transparently upgrades legacy fixed-password accounts to server-derived HMAC passwords.
     */
    async authenticateUser(req: UserAuthRequest): Promise<UserAuthResult> {
        const name = (req.name || "").trim();
        const cleanPhone = normalizePhone(req.phone || "");
        const emailInput = (req.email || "").trim();
        const entryCode = (req.entryCode || "").trim();

        if (!name || !cleanPhone || !entryCode) {
            throw new UserAuthError(
                "이름, 휴대폰 번호, 입장코드를 모두 입력해 주세요.",
                400,
                "INVALID_INPUT",
            );
        }

        // 1. Verify global entry code on server (never expose correct code)
        let serverEntryCode = "1234";
        try {
            serverEntryCode = (await settingsService.getEntryCode()) || "1234";
        } catch (err: unknown) {
            if (getErrorCode(err) !== "42P01") {
                throw err;
            }
        }
        if (entryCode !== serverEntryCode.trim()) {
            throw new UserAuthError(
                "입장코드가 일치하지 않습니다. 관리자에게 최신 입장코드를 확인해 주세요.",
                403,
                "INVALID_ENTRY_CODE",
            );
        }

        // 2. Look up user in public.users
        const { data: matchedUser } = await supabase
            .from("users")
            .select("*")
            .eq("name", name)
            .eq("phone", cleanPhone)
            .maybeSingle();

        if (!matchedUser) {
            // Check if phone is already registered under a different name (without exposing that name)
            const { data: phoneOnly } = await supabase
                .from("users")
                .select("id")
                .eq("phone", cleanPhone)
                .maybeSingle();

            if (phoneOnly) {
                throw new UserAuthError(
                    "이미 해당 번호로 등록된 사용자가 있습니다. 이름과 번호를 다시 확인해 주세요.",
                    409,
                    "PHONE_NAME_MISMATCH",
                );
            }

            // 3. New user registration
            const targetEmail =
                emailInput && emailInput.includes("@")
                    ? emailInput
                    : `u${cleanPhone}@mastertree.app`;
            const derivedPassword = deriveUserPassword(cleanPhone);

            const authId = await this.ensureAuthAccount(
                targetEmail,
                derivedPassword,
                name,
                emailInput,
            );

            const { error: insertErr } = await supabase.from("users").insert({
                name,
                phone: cleanPhone,
                email: emailInput,
                entry_code: entryCode,
                status: "pending",
                auth_id: authId,
            });

            if (insertErr) {
                logger.error("Failed to register new user", insertErr);
                throw new UserAuthError(
                    "회원가입 처리 중 오류가 발생했습니다.",
                    500,
                    "REGISTER_FAILED",
                );
            }

            throw new UserAuthError("관리자 승인 대기 중입니다.", 403, "status_pending");
        }

        // 4. Validate existing user status & expiration
        const status = String(matchedUser.status || "");
        if (["expired", "denied", "rejected"].includes(status)) {
            throw new UserAuthError("이용이 제한된 계정입니다.", 403, "status_denied");
        }
        if (status !== "approved") {
            throw new UserAuthError("관리자 승인 대기 중입니다.", 403, "status_pending");
        }

        const remainingDays = calculateRemainingDays(matchedUser.expired_at);
        if (remainingDays !== null && remainingDays < 0) {
            throw new UserAuthError("이용 기간이 만료되었습니다.", 403, "status_expired");
        }

        // 5. Single-device conflict check
        if (
            req.deviceId &&
            !req.forceLogout &&
            matchedUser.last_device_id &&
            matchedUser.last_device_id !== req.deviceId
        ) {
            const deviceModel = matchedUser.last_device_model || "다른 기기";
            throw new UserAuthError(
                `ALREADY_LOGGED_IN:${deviceModel}`,
                409,
                "ALREADY_LOGGED_IN",
                deviceModel,
            );
        }

        // 6. Authenticate with derived password (with seamless legacy upgrade)
        const targetEmail =
            matchedUser.email && String(matchedUser.email).includes("@")
                ? String(matchedUser.email)
                : `u${cleanPhone}@mastertree.app`;
        const derivedPassword = deriveUserPassword(cleanPhone);

        const session = await this.signInOrUpgradeAccount({
            targetEmail,
            derivedPassword,
            name,
            userDbId: matchedUser.id,
            existingAuthId: matchedUser.auth_id,
        });

        // 7. Persist session metadata in public.users
        const shortSessionId = extractSessionId(session.access_token);
        await supabase
            .from("users")
            .update({
                auth_id: session.user.id,
                last_device_id: req.deviceId || null,
                last_device_model: req.deviceModel || null,
                last_os_version: req.osVersion || null,
                last_session_id: shortSessionId,
                last_login: new Date().toISOString(),
            })
            .eq("id", matchedUser.id);

        return {
            isExistingUser: true,
            remainingDays,
            refreshToken: session.refresh_token,
            accessToken: session.access_token,
        };
    }

    /**
     * Updates the authenticated user's session ID after client-side setSession().
     */
    async syncUserSession(
        authId: string,
        accessToken: string,
        deviceInfo: {
            deviceId?: string;
            deviceModel?: string;
            osVersion?: string;
        },
    ): Promise<void> {
        const shortSessionId = extractSessionId(accessToken);
        const updatePayload: TablesUpdate<"users"> = {
            last_session_id: shortSessionId,
            last_login: new Date().toISOString(),
        };
        if (deviceInfo.deviceId !== undefined) {
            updatePayload.last_device_id = deviceInfo.deviceId;
        }
        if (deviceInfo.deviceModel !== undefined) {
            updatePayload.last_device_model = deviceInfo.deviceModel;
        }
        if (deviceInfo.osVersion !== undefined) {
            updatePayload.last_os_version = deviceInfo.osVersion;
        }

        const { error } = await supabase
            .from("users")
            .update(updatePayload)
            .eq("auth_id", authId);

        if (error) {
            logger.warn(`Failed to sync session for ${authId}: ${error.message}`);
        }
    }

    private async ensureAuthAccount(
        email: string,
        password: string,
        name: string,
        userEmail: string,
    ): Promise<string> {
        const { data: created, error: createErr } =
            await supabase.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { name, user_email: userEmail },
            });

        if (!createErr && created.user) {
            return created.user.id;
        }

        // If account already exists in Supabase Auth, sign in or recover its ID
        const { data: signedIn } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        if (signedIn.user) {
            return signedIn.user.id;
        }

        throw new UserAuthError(
            "인증 계정 생성에 실패했습니다. 관리자에게 문의해 주세요.",
            409,
            "AUTH_ACCOUNT_CONFLICT",
        );
    }

    private async signInOrUpgradeAccount(params: {
        targetEmail: string;
        derivedPassword: string;
        name: string;
        userDbId: number | string;
        existingAuthId?: string | null;
    }) {
        const { targetEmail, derivedPassword, name, existingAuthId } = params;

        // [Step A] Try signing in with the new server-derived password
        const firstTry = await supabase.auth.signInWithPassword({
            email: targetEmail,
            password: derivedPassword,
        });
        if (!firstTry.error && firstTry.data.session && firstTry.data.user) {
            return {
                ...firstTry.data.session,
                user: firstTry.data.user,
            };
        }

        // [Step B] Seamless legacy migration: try legacy password if enabled
        const legacyPassword =
            process.env.LEGACY_USER_PASSWORD !== undefined
                ? process.env.LEGACY_USER_PASSWORD
                : "admin1234";

        if (legacyPassword) {
            const legacyTry = await supabase.auth.signInWithPassword({
                email: targetEmail,
                password: legacyPassword,
            });

            if (!legacyTry.error && legacyTry.data.user) {
                const uid = legacyTry.data.user.id;
                const { error: upgradeErr } =
                    await supabase.auth.admin.updateUserById(uid, {
                        password: derivedPassword,
                    });

                if (upgradeErr) {
                    logger.warn(
                        `Legacy password upgrade failed for ${uid}: ${upgradeErr.message}`,
                    );
                    if (legacyTry.data.session) {
                        return {
                            ...legacyTry.data.session,
                            user: legacyTry.data.user,
                        };
                    }
                } else {
                    logger.info(
                        `[Auth] Seamlessly upgraded legacy password for user ${uid}`,
                    );
                    const upgradedSignIn =
                        await supabase.auth.signInWithPassword({
                            email: targetEmail,
                            password: derivedPassword,
                        });
                    if (
                        !upgradedSignIn.error &&
                        upgradedSignIn.data.session &&
                        upgradedSignIn.data.user
                    ) {
                        return {
                            ...upgradedSignIn.data.session,
                            user: upgradedSignIn.data.user,
                        };
                    }
                }
            }
        }

        // [Step C] Existing DB user with known auth_id whose password drifted
        if (existingAuthId) {
            const { error: resetErr } =
                await supabase.auth.admin.updateUserById(existingAuthId, {
                    password: derivedPassword,
                });
            if (!resetErr) {
                const retry = await supabase.auth.signInWithPassword({
                    email: targetEmail,
                    password: derivedPassword,
                });
                if (!retry.error && retry.data.session && retry.data.user) {
                    return {
                        ...retry.data.session,
                        user: retry.data.user,
                    };
                }
            }
        }

        // [Step D] Existing DB user with no Supabase Auth account yet
        const { data: created, error: createErr } =
            await supabase.auth.admin.createUser({
                email: targetEmail,
                password: derivedPassword,
                email_confirm: true,
                user_metadata: { name },
            });

        if (!createErr && created.user) {
            const finalTry = await supabase.auth.signInWithPassword({
                email: targetEmail,
                password: derivedPassword,
            });
            if (!finalTry.error && finalTry.data.session && finalTry.data.user) {
                return {
                    ...finalTry.data.session,
                    user: finalTry.data.user,
                };
            }
        }

        throw new UserAuthError(
            "로그인 인증에 실패했습니다. 관리자에게 문의해 주세요.",
            401,
            "AUTH_FAILED",
        );
    }
}

export const userAuthService = new UserAuthService();
