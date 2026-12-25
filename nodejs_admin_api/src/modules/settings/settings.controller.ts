import { Request, Response } from "express";
import { settingsService } from "./settings.service";
import { successResponse, errorResponse } from "../../utils/response";
import { validateExternalHttpUrl } from "../../utils/urlValidator";
import { getErrorCode, getErrorMessage } from "../../utils/errorMessage";
import axios from "axios";

export class SettingsController {
    static async getEntryCode(req: Request, res: Response) {
        try {
            const data = await settingsService.getEntryCode();
            successResponse(res, { entryCode: data || "1234" });
        } catch (error: unknown) {
            if (getErrorCode(error) === "42P01") {
                successResponse(
                    res,
                    { entryCode: "1234" },
                    "Using default (table missing)",
                );
                return;
            }
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get entry code"),
            );
        }
    }

    static async verifyEntryCode(req: Request, res: Response) {
        try {
            const { entryCode } = req.body;
            if (!entryCode || typeof entryCode !== "string") {
                return errorResponse(res, "Entry code is required", 400);
            }

            let serverCode = "1234";
            try {
                serverCode = (await settingsService.getEntryCode()) || "1234";
            } catch (err: unknown) {
                if (getErrorCode(err) !== "42P01") {
                    throw err;
                }
            }

            const isValid = entryCode.trim() === serverCode.trim();
            successResponse(res, { isValid });
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to verify entry code"),
            );
        }
    }

    static async updateEntryCode(req: Request, res: Response) {
        try {
            const { entryCode } = req.body;
            if (!entryCode) {
                return errorResponse(res, "Entry code is required", 400);
            }

            const updated = await settingsService.updateEntryCode(entryCode);
            successResponse(
                res,
                { entryCode: updated },
                "Entry code updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to update entry code"),
            );
        }
    }

    static async resetUserEntryCodes(req: Request, res: Response) {
        try {
            const count = await settingsService.resetAllUserEntryCodes();
            successResponse(
                res,
                { updatedCount: count },
                `Successfully reset entry codes for ${count} users.`,
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to reset user entry codes"),
            );
        }
    }

    static async getUserAppUrl(req: Request, res: Response) {
        try {
            const data = await settingsService.getUserAppUrl();
            successResponse(res, { url: data });
        } catch (error: unknown) {
            if (getErrorCode(error) === "42P01") {
                successResponse(
                    res,
                    { url: "http://localhost:8080" },
                    "Using default (table missing)",
                );
                return;
            }
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get user app url"),
            );
        }
    }

    static async updateUserAppUrl(req: Request, res: Response) {
        try {
            const { url } = req.body;
            if (!url) {
                return errorResponse(res, "URL is required", 400);
            }

            const updated = await settingsService.updateUserAppUrl(url);
            successResponse(
                res,
                { url: updated },
                "User app url updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to update user app url"),
            );
        }
    }

    static async getGoogleDriveFolderUrl(req: Request, res: Response) {
        try {
            const data = await settingsService.getGoogleDriveFolderUrl();
            successResponse(res, { url: data || "" });
        } catch (error: unknown) {
            if (getErrorCode(error) === "42P01") {
                successResponse(
                    res,
                    { url: "" },
                    "Using default (table missing)",
                );
                return;
            }
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get google drive folder url"),
            );
        }
    }

    static async updateGoogleDriveFolderUrl(req: Request, res: Response) {
        try {
            const { url } = req.body;
            if (url === undefined) {
                return errorResponse(res, "URL is required", 400);
            }

            const updated =
                await settingsService.updateGoogleDriveFolderUrl(url);
            successResponse(
                res,
                { url: updated },
                "Google Drive folder url updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(
                    error,
                    "Failed to update google drive folder url",
                ),
            );
        }
    }

    static async getThumbnailDriveUrl(req: Request, res: Response) {
        try {
            const data = await settingsService.getThumbnailDriveUrl();
            successResponse(res, { url: data || "" });
        } catch (error: unknown) {
            if (getErrorCode(error) === "42P01") {
                successResponse(res, { url: "" });
                return;
            }
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get thumbnail drive url"),
            );
        }
    }

    static async updateThumbnailDriveUrl(req: Request, res: Response) {
        try {
            const { url } = req.body;
            if (url === undefined) {
                return errorResponse(res, "URL is required", 400);
            }

            const updated = await settingsService.updateThumbnailDriveUrl(url);
            successResponse(
                res,
                { url: updated },
                "Thumbnail drive url updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to update thumbnail drive url"),
            );
        }
    }

    static async getExamDriveUrl(req: Request, res: Response) {
        try {
            const data = await settingsService.getExamDriveUrl();
            successResponse(res, { url: data || "" });
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get exam drive url"),
            );
        }
    }

    static async updateExamDriveUrl(req: Request, res: Response) {
        try {
            const { url } = req.body;
            if (url === undefined) {
                return errorResponse(res, "URL is required", 400);
            }

            const updated = await settingsService.updateExamDriveUrl(url);
            successResponse(
                res,
                { url: updated },
                "Exam drive url updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to update exam drive url"),
            );
        }
    }

    static async validateUrl(req: Request, res: Response) {
        try {
            const { url } = req.body;
            if (!url || typeof url !== "string") {
                return errorResponse(res, "URL is required", 400);
            }

            const validation = validateExternalHttpUrl(url);
            if (!validation.valid) {
                return errorResponse(
                    res,
                    validation.reason || "허용되지 않는 URL입니다.",
                    validation.statusCode || 400,
                );
            }

            const response = await axios.head(url, { timeout: 5000 });
            const isValid = response.status >= 200 && response.status < 400;
            
            successResponse(res, { isValid });
        } catch (_error: unknown) {
            successResponse(res, { isValid: false });
        }
    }

    static async getNotice(req: Request, res: Response) {
        try {
            const data = await settingsService.getNotice();
            successResponse(res, { notice: data || "" });
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to get user notice"),
            );
        }
    }

    static async updateNotice(req: Request, res: Response) {
        try {
            const { notice } = req.body;
            if (notice === undefined) {
                return errorResponse(res, "Notice is required", 400);
            }

            const updated = await settingsService.updateNotice(notice);
            successResponse(
                res,
                { notice: updated },
                "User notice updated successfully",
            );
        } catch (error: unknown) {
            errorResponse(
                res,
                getErrorMessage(error, "Failed to update user notice"),
            );
        }
    }
}
