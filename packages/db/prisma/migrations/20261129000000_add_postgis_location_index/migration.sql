CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE "Location"
ADD CONSTRAINT "Location_latitude_check"
CHECK ("latitude" BETWEEN -90 AND 90);

ALTER TABLE "Location"
ADD CONSTRAINT "Location_longitude_check"
CHECK ("longitude" BETWEEN -180 AND 180);

CREATE INDEX "Location_position_idx"
ON "Location"
USING GIST (
  (ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography)
);
