CREATE TABLE "flagship_writeups" (
    "team_id" INTEGER NOT NULL PRIMARY KEY,
    "team_name" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "flagship_writeup_uploads" (
    "id" UUID NOT NULL PRIMARY KEY,
    "team_id" INTEGER NOT NULL UNIQUE,
    "team_name" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "forwarding" BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX "flagship_writeup_uploads_expires_at_idx" ON "flagship_writeup_uploads"("expires_at");

CREATE TABLE "flagship_writeup_chunks" (
    "upload_id" UUID NOT NULL REFERENCES "flagship_writeup_uploads"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "part" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    PRIMARY KEY ("upload_id", "part")
);
