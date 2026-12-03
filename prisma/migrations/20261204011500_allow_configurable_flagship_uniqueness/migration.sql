DROP INDEX IF EXISTS "flagship_registrations_mobile_number_key";
DROP INDEX IF EXISTS "flagship_registrations_email_normalized_key";
DROP INDEX IF EXISTS "flagship_registrations_ctfd_username_normalized_key";

CREATE INDEX IF NOT EXISTS "flagship_registrations_email_normalized_idx"
  ON "flagship_registrations"("email_normalized");
CREATE INDEX IF NOT EXISTS "flagship_registrations_mobile_number_idx"
  ON "flagship_registrations"("mobile_number");
CREATE INDEX IF NOT EXISTS "flagship_registrations_ctfd_username_normalized_idx"
  ON "flagship_registrations"("ctfd_username_normalized");
