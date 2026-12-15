ALTER TABLE catalog.course_sections
    ADD COLUMN allowed_faculties jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(allowed_faculties) = 'array'),
    ADD COLUMN allowed_cohorts jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(allowed_cohorts) = 'array');

CREATE TABLE registration.section_exceptions (
    section_id bigint NOT NULL REFERENCES catalog.course_sections ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES account.students ON DELETE CASCADE,
    reason varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
    granted_by varchar(128) NOT NULL,
    granted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (section_id, student_id)
);
CREATE INDEX idx_section_exceptions_student ON registration.section_exceptions(student_id);

-- Keep this join at curriculum granularity. Never materialize students x sections.
CREATE VIEW registration.student_curricula AS
SELECT s.id AS student_id, c.id AS curriculum_id
FROM account.students s
JOIN catalog.faculties f ON f.code = s.faculty_code AND f.active AND f.deleted_at IS NULL
JOIN catalog.majors m ON m.code = s.major_code AND m.faculty_id = f.id AND m.active AND m.deleted_at IS NULL
JOIN catalog.curricula c ON c.major_id = m.id AND c.cohort_code = s.cohort_code AND c.active AND c.deleted_at IS NULL
WHERE s.deleted_at IS NULL;

CREATE VIEW registration.section_curricula AS
SELECT sec.term_id, sec.id AS section_id, c.id AS curriculum_id,
       sec.allowed_cohorts <> '[]' AND NOT (sec.allowed_cohorts ? c.cohort_code) AS repeat_only
FROM catalog.course_sections sec
JOIN catalog.courses course ON course.id = sec.course_id AND course.active AND course.deleted_at IS NULL
JOIN catalog.curriculum_courses cc ON cc.course_id = sec.course_id
JOIN catalog.curricula c ON c.id = cc.curriculum_id
JOIN catalog.majors m ON m.id = c.major_id
JOIN catalog.faculties f ON f.id = m.faculty_id
WHERE sec.deleted_at IS NULL
  AND (sec.allowed_faculties = '[]' OR sec.allowed_faculties ? f.code)
  AND (sec.allowed_cohorts = '[]' OR sec.allowed_cohorts ? c.cohort_code OR EXISTS (
      -- KMA sequences are two digits and comparable only within the same faculty.
      SELECT 1 FROM jsonb_array_elements_text(sec.allowed_cohorts) target(code)
      WHERE left(target.code, 2) = f.code AND left(c.cohort_code, 2) = f.code
        AND c.cohort_code ~ '^(CT|AT|DT)(0[1-9]|[1-9][0-9])$'
        AND target.code > c.cohort_code
  ));

CREATE VIEW registration.active_section_exceptions AS
SELECT e.student_id, sec.term_id, sec.id AS section_id
FROM registration.section_exceptions e
JOIN account.students s ON s.id = e.student_id AND s.deleted_at IS NULL
JOIN catalog.course_sections sec ON sec.id = e.section_id AND sec.deleted_at IS NULL
JOIN catalog.courses c ON c.id = sec.course_id AND c.active AND c.deleted_at IS NULL;

CREATE VIEW registration.student_section_access AS
SELECT sc.student_id, a.term_id, a.section_id, a.repeat_only
FROM registration.student_curricula sc
JOIN registration.section_curricula a USING (curriculum_id)
UNION ALL
SELECT student_id, term_id, section_id, false FROM registration.active_section_exceptions;

-- Refresh the engines only when access data changes, never on seat updates.
CREATE TABLE registration.access_revision (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    revision bigint NOT NULL DEFAULT 1
);
INSERT INTO registration.access_revision DEFAULT VALUES;
CREATE FUNCTION registration.bump_access_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE registration.access_revision SET revision = revision + 1;
    RETURN NULL;
END $$;

CREATE TRIGGER refresh_exceptions AFTER INSERT OR UPDATE OR DELETE ON registration.section_exceptions
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_scope AFTER UPDATE OF allowed_faculties, allowed_cohorts, deleted_at ON catalog.course_sections
    FOR EACH ROW WHEN (OLD.allowed_faculties IS DISTINCT FROM NEW.allowed_faculties
        OR OLD.allowed_cohorts IS DISTINCT FROM NEW.allowed_cohorts OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at)
    EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_curricula AFTER INSERT OR UPDATE OR DELETE ON catalog.curricula
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_courses AFTER INSERT OR UPDATE OR DELETE ON catalog.curriculum_courses
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();

CREATE TRIGGER refresh_course_status AFTER UPDATE OF active, deleted_at ON catalog.courses
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_majors AFTER UPDATE OR DELETE ON catalog.majors
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_faculties AFTER UPDATE OR DELETE ON catalog.faculties
    FOR EACH STATEMENT EXECUTE FUNCTION registration.bump_access_revision();
CREATE TRIGGER refresh_student_scope AFTER UPDATE OF faculty_code, major_code, cohort_code, deleted_at ON account.students
    FOR EACH ROW WHEN (OLD.faculty_code IS DISTINCT FROM NEW.faculty_code
        OR OLD.major_code IS DISTINCT FROM NEW.major_code OR OLD.cohort_code IS DISTINCT FROM NEW.cohort_code
        OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at)
    EXECUTE FUNCTION registration.bump_access_revision();

-- Recheck at commit even if an engine is recovering or a grant was just revoked.
CREATE FUNCTION registration.check_section_access() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM registration.student_section_access a
        WHERE a.student_id = NEW.student_id AND a.term_id = NEW.term_id AND a.section_id = NEW.section_id
          AND (NOT a.repeat_only OR NEW.action_type IN ('RETAKE', 'IMPROVE'))
    ) THEN
        RAISE EXCEPTION 'Section outside permitted curriculum, faculty or cohort'
            USING ERRCODE = '23514', CONSTRAINT = 'chk_section_access';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER check_section_access BEFORE INSERT ON registration.enrollments
    FOR EACH ROW WHEN (NEW.status = 'CONFIRMED' AND NEW.action_type <> 'ADMIN_ADD')
    EXECUTE FUNCTION registration.check_section_access();
