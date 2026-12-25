import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    {
        ignores: ["dist/**", "node_modules/**", "public/**"],
    },
    {
        files: ["src/**/*.ts", "tests/**/*.ts"],
        rules: {
            "@typescript-eslint/no-explicit-any": "warn",
            "@typescript-eslint/no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                    caughtErrorsIgnorePattern: "^_",
                },
            ],
            "@typescript-eslint/no-require-imports": "warn",
            "no-console": "warn",
            "no-empty": ["error", { allowEmptyCatch: true }],
            "prefer-const": "warn",
            "preserve-caught-error": "warn",
            "no-useless-assignment": "warn",
        },
    },
);
