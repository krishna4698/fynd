import z from "zod";

export const  userProfile= z.object({
    fullname: z.string(),
    bio:   z.string(),
    visibility: z.boolean(),
    photourl: z.url()

})

export type userProfileSchema= z.infer<typeof userProfile>;