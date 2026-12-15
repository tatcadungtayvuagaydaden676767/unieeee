-- Preserve existing IDs and all references when upgrading a populated installation.
INSERT INTO catalog.faculties (id,code,name) VALUES
  (gen_random_uuid(),'CT','Công nghệ thông tin'),
  (gen_random_uuid(),'AT','An toàn thông tin'),
  (gen_random_uuid(),'DT','Điện tử vi mạch'),
  (gen_random_uuid(),'CB','Cơ bản')
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, active=true, updated_at=now();

ALTER TABLE catalog.faculties ADD COLUMN deleted_at timestamptz;
ALTER TABLE catalog.majors ADD COLUMN deleted_at timestamptz;
ALTER TABLE catalog.curricula ADD COLUMN deleted_at timestamptz;
ALTER TABLE catalog.academic_terms ADD COLUMN deleted_at timestamptz;
ALTER TABLE catalog.courses ADD COLUMN deleted_at timestamptz;
ALTER TABLE catalog.course_sections ADD COLUMN deleted_at timestamptz;
ALTER TABLE account.students ADD COLUMN deleted_at timestamptz;
ALTER TABLE account.lecturers ADD COLUMN deleted_at timestamptz;

-- Retain the subject until the committed purge has also reached Keycloak.
CREATE TABLE account.pending_identity_deletions (
    subject varchar(64) PRIMARY KEY,
    queued_at timestamptz NOT NULL DEFAULT now()
);
