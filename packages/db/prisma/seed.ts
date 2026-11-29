import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { prisma, ProfileVisibility, LocationMode } from "../src/index.js";

// Change these to your own city coordinates if you want
const CENTER_LAT = 12.9716;
const CENTER_LNG = 77.5946;

const FIRST_NAMES = [
  "Aarav",
  "Maya",
  "Rohan",
  "Ananya",
  "Kabir",
  "Ishita",
  "Vivaan",
  "Diya",
  "Arjun",
  "Sanya",
];

const LAST_NAMES = [
  "Sharma",
  "Krishnan",
  "Verma",
  "Nair",
  "Mehta",
  "Patel",
  "Rao",
  "Kapoor",
  "Iyer",
  "Singh",
];

const BIOS = [
  "Coffee, code, and late-night walks",
  "Exploring local cafes and street food",
  "Always down for a quick basketball game",
  "Photography & weekend road trips",
  "Building cool things in TypeScript",
];

function offsetCoordinates(
  lat: number,
  lng: number,
  distanceMeters: number,
  angleRad: number,
) {
  const earthRadiusMeters = 6_371_000;
  const dLat = (distanceMeters * Math.cos(angleRad)) / earthRadiusMeters;
  const dLng =
    (distanceMeters * Math.sin(angleRad)) /
    (earthRadiusMeters * Math.cos((lat * Math.PI) / 180));

  return {
    latitude: Number((lat + (dLat * 180) / Math.PI).toFixed(6)),
    longitude: Number((lng + (dLng * 180) / Math.PI).toFixed(6)),
  };
}

async function main() {
  const now = new Date();
  const futureExpiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const pastExpiry = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash("SeedPass123!", 10);

  const usersData = [];
  const profilesData = [];
  const locationsData = [];

  for (let i = 1; i <= 50; i++) {
    const id = randomUUID();
    const first = FIRST_NAMES[(i - 1) % FIRST_NAMES.length]!;
    const last =
      LAST_NAMES[Math.floor((i - 1) / FIRST_NAMES.length) % LAST_NAMES.length]!;
    const angleRad = ((i * 137.5) % 360) * (Math.PI / 180);

    let distanceMeters: number;
    let nearbyDiscoveryEnabled = true;
    let locationUpdatesEnabled = true;
    let locationMode: LocationMode = LocationMode.LIVE;
    let expiresAt = futureExpiry;

    if (i <= 35) {
      // 35 active users spread from 250m to 9.5km
      distanceMeters = 250 + Math.round(((i - 1) / 34) * 9250);
    } else if (i <= 40) {
      // 5 users outside max 10km radius (11km to 18km)
      distanceMeters = 11_000 + (i - 36) * 1750;
    } else if (i <= 45) {
      // 5 users close by, but discovery disabled
      distanceMeters = 300 + (i - 41) * 150;
      nearbyDiscoveryEnabled = false;
      locationUpdatesEnabled = false;
      locationMode = LocationMode.HIDDEN;
    } else {
      // 5 users close by, but expired locations
      distanceMeters = 350 + (i - 46) * 150;
      locationMode = LocationMode.LAST_KNOWN;
      expiresAt = pastExpiry;
    }

    const coords = offsetCoordinates(
      CENTER_LAT,
      CENTER_LNG,
      distanceMeters,
      angleRad,
    );
    const isPublic = i % 3 !== 0;

    usersData.push({
      id,
      email: `user${i}@seed.fynd.local`,
      username: `seed_${first.toLowerCase()}_${i}`,
      passwordHash,
      locationUpdatesEnabled,
      nearbyDiscoveryEnabled,
      locationMode,
      emailVerifiedAt: now,
    });

    profilesData.push({
      userId: id,
      fullName: `${first} ${last}`,
      photoUrl: `https://api.dicebear.com/9.x/avataaars/svg?seed=fynd-${i}`,
      bio: BIOS[(i - 1) % BIOS.length]!,
      visibility: isPublic
        ? ProfileVisibility.PUBLIC
        : ProfileVisibility.PRIVATE,
      lastActiveAt: new Date(now.getTime() - i * 60 * 1000),
    });

    locationsData.push({
      userId: id,
      latitude: coords.latitude,
      longitude: coords.longitude,
      recordedAt: new Date(now.getTime() - i * 1000),
      expiresAt,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.deleteMany({
      where: { email: { endsWith: "@seed.fynd.local" } },
    });
    await tx.user.createMany({ data: usersData });
    await tx.userProfile.createMany({ data: profilesData });
    await tx.location.createMany({ data: locationsData });
  },
  {maxWait:15000}
);

  console.log(
    "Seeded 50 users (35 active <=9.5km, 5 >10km, 5 hidden, 5 expired).",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
