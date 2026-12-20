import { z } from "zod";

const emailSchema = z.email({ error: "Enter a valid email address." });

const passwordSchema = z
  .string()
  .min(8, { error: "Use at least 8 characters." })
  .regex(/[A-Za-z]/, { error: "Include at least one letter." })
  .regex(/[0-9]/, { error: "Include at least one number." });

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters." })
    .max(80, { error: "Name must be 80 characters or fewer." }),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Enter your password." }),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const otpEmailSchema = z.object({
  email: emailSchema,
});

export const otpVerifySchema = z.object({
  email: emailSchema,
  token: z
    .string()
    .trim()
    .regex(/^\d{6,10}$/, { error: "Enter the one-time code from your email (6–10 digits)." }),
});

export const resetPasswordSchema = z.object({
  password: passwordSchema,
});

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters." })
    .max(80, { error: "Name must be 80 characters or fewer." }),
});

export const roleChangeSchema = z.object({
  userId: z.uuid({ error: "Choose a valid user." }),
  role: z.enum(["user", "admin"], { error: "Role must be user or admin." }),
});

export type AuthFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
  email?: string;
};

export const idleAuthState: AuthFormState = { status: "idle" };

export function zodFieldErrors(error: z.ZodError): AuthFormState {
  const fieldErrors: Partial<Record<string, string[]>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string") continue;
    fieldErrors[field] = [...(fieldErrors[field] ?? []), issue.message];
  }

  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors,
  };
}
