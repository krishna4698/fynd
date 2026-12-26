import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { prisma, ProfileVisibility, LocationMode } from "../src/index.js";

const CENTER_LAT = 28.621182948816934;
const CENTER_LNG = 77.41837948443337;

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
  "Dev",
  "Nisha",
  "Karan",
  "Priya",
  "Rahul",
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
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const passwordHash = await bcrypt.hash("SeedPass123!", 10);

  const usersData = [];
  const profilesData = [];
  const locationsData = [];

  for (let i = 1; i <= 15; i++) {
    const id = randomUUID();
    const first = FIRST_NAMES[i - 1]!;
    const last = LAST_NAMES[(i - 1) % LAST_NAMES.length]!;
    const angleRad = ((i * 137.5) % 360) * (Math.PI / 180);

    // Spread evenly from 200 m up to 9.5 km around your location
    const distanceMeters = 200 + Math.round(((i - 1) / 14) * 9300);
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
      locationUpdatesEnabled: true,
      nearbyDiscoveryEnabled: true,
      locationMode: LocationMode.LIVE,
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

  // Wake Neon compute up before opening the transaction
  await prisma.$queryRaw`SELECT 1`;

  await prisma.$transaction(
    async (tx) => {
      await tx.user.deleteMany({
        where: { email: { endsWith: "@seed.fynd.local" } },
      });
      await tx.user.createMany({ data: usersData });
      await tx.userProfile.createMany({ data: profilesData });
      await tx.location.createMany({ data: locationsData });
    },
    { maxWait: 15_000, timeout: 30_000 },
  );

  console.log("Seeded 15 nearby active users (200 m to 9.5 km around your location).");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });