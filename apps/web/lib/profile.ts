import { api } from "./auth";

export type Profile = {
  userId: string;
  username: string;
  fullName: string;
  bio: string | null;
  photoUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE";
};
export type ProfileInput = Pick<
  Profile,
  "fullName" | "bio" | "photoUrl" | "visibility"
>;

export async function getMyProfile(signal?: AbortSignal) {
  const { data } = await api.get<{ profile: Profile | null }>(
    "/api/userprofile",
    { signal },
  );
  return data.profile;
}
export async function updateProfile(input: Partial<ProfileInput>) {
  await api.patch("/api/userprofile/update", input);
}
