ALTER TABLE "flagship_registrations"
  ADD COLUMN "ctfd_user_id" TEXT,
  ADD COLUMN "ctfd_provisioned_at" TIMESTAMPTZ,
  ADD COLUMN "credentials_email_sent_at" TIMESTAMPTZ,
  ADD COLUMN "resend_email_id" TEXT;

CREATE UNIQUE INDEX "flagship_registrations_ctfd_user_id_key"
  ON "flagship_registrations"("ctfd_user_id");

CREATE TABLE "ctfd_users" (
  "ctfd_user_id" TEXT NOT NULL,
  "username" TEXT,
  "last_synced_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "ctfd_users_pkey" PRIMARY KEY ("ctfd_user_id")
);

CREATE TABLE "ctfd_teams" (
  "ctfd_team_id" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "captain_user_id" TEXT,
  "last_synced_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "ctfd_teams_pkey" PRIMARY KEY ("ctfd_team_id")
);

CREATE TABLE "ctfd_team_members" (
  "ctfd_team_id" INTEGER NOT NULL,
  "ctfd_user_id" TEXT NOT NULL,
  "is_captain" BOOLEAN NOT NULL DEFAULT false,
  "last_synced_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "ctfd_team_members_pkey" PRIMARY KEY ("ctfd_team_id", "ctfd_user_id")
);

CREATE TABLE "ctfd_scoreboard_entries" (
  "fetched_at" TIMESTAMPTZ NOT NULL,
  "ctfd_team_id" INTEGER NOT NULL,
  "rank" INTEGER NOT NULL,
  "score" DOUBLE PRECISION NOT NULL,
  CONSTRAINT "ctfd_scoreboard_entries_pkey" PRIMARY KEY ("fetched_at", "ctfd_team_id")
);

CREATE INDEX "ctfd_teams_captain_user_id_idx" ON "ctfd_teams"("captain_user_id");
CREATE INDEX "ctfd_team_members_ctfd_user_id_idx" ON "ctfd_team_members"("ctfd_user_id");
CREATE INDEX "ctfd_scoreboard_entries_rank_idx" ON "ctfd_scoreboard_entries"("rank");

ALTER TABLE "ctfd_teams"
  ADD CONSTRAINT "ctfd_teams_captain_user_id_fkey"
  FOREIGN KEY ("captain_user_id") REFERENCES "ctfd_users"("ctfd_user_id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ctfd_team_members"
  ADD CONSTRAINT "ctfd_team_members_ctfd_team_id_fkey"
  FOREIGN KEY ("ctfd_team_id") REFERENCES "ctfd_teams"("ctfd_team_id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ctfd_team_members"
  ADD CONSTRAINT "ctfd_team_members_ctfd_user_id_fkey"
  FOREIGN KEY ("ctfd_user_id") REFERENCES "ctfd_users"("ctfd_user_id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ctfd_scoreboard_entries"
  ADD CONSTRAINT "ctfd_scoreboard_entries_ctfd_team_id_fkey"
  FOREIGN KEY ("ctfd_team_id") REFERENCES "ctfd_teams"("ctfd_team_id")
  ON DELETE CASCADE ON UPDATE CASCADE;
