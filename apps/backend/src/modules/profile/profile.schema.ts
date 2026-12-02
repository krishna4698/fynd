import { z } from "zod";

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(80, "Use at most 80 characters").optional(),
  bio: z.string().trim().max(500, "Bio must be at most 500 characters")
    .transform((value) => value || null).nullable().optional(),
  photoUrl: z.string().trim().max(2048).url("Enter a valid photo URL")
    .refine((value) => value.startsWith("https://"), "Use an HTTPS photo URL").nullable().optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
}).strict().refine((value) => Object.values(value).some((field) => field !== undefined), {
  message: "Send at least one profile field to update",
});

export const profileIdSchema = z.string().uuid("Invalid user ID");
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
