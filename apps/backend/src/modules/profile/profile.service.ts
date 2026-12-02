import { prisma } from "db";
import type { UpdateProfileInput } from "./profile.schema.js";

const profileFields = {
  userId: true,
  fullName: true,
  photoUrl: true,
  bio: true,
  visibility: true,
} as const;

export class ProfileError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ProfileError";
  }
}

export async function getProfile(userId: string, viewerId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      username: true,
      profile: { select: profileFields },
    },
  });

  if (!user) throw new ProfileError(404, "User not found");
  if (!user.profile) return null;

  const canReadBio = userId === viewerId || user.profile.visibility === "PUBLIC";
  return {
    ...user.profile,
    username: user.username,
    bio: canReadBio ? user.profile.bio : null,
  };
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const existing = await prisma.userProfile.findUnique({
    where: { userId },
    select: { fullName: true },
  });
  const fullName = input.fullName ?? existing?.fullName;
  if (!fullName) throw new ProfileError(400, "Add your full name to set up your profile");

  const data = {
    ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
    ...(input.bio !== undefined ? { bio: input.bio } : {}),
    ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
    ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
  };

  return prisma.userProfile.upsert({
    where: { userId },
    create: { ...data, userId, fullName },
    update: data,
    select: profileFields,
  });
}
