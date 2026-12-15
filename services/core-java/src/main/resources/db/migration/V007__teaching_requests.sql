ALTER TABLE account.lecturers ADD COLUMN visiting boolean NOT NULL DEFAULT false;

-- Only the public name is projected into the section catalog.
CREATE FUNCTION catalog.lecturer_display_name(lecturer uuid) RETURNS text
LANGUAGE sql STABLE STRICT AS $$
    SELECT concat_ws(' ', CASE WHEN visiting THEN 'GVM' END, nullif(trim(academic_title), ''), full_name)
    FROM account.lecturers WHERE id = lecturer AND deleted_at IS NULL
$$;

CREATE TABLE account.teaching_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id bigint NOT NULL REFERENCES catalog.course_sections(id) ON DELETE CASCADE,
    lecturer_id uuid NOT NULL REFERENCES account.lecturers(id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN','EXPIRED')),
    requested_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz,
    resolved_by text
);
CREATE UNIQUE INDEX one_pending_application ON account.teaching_requests(section_id, lecturer_id)
    WHERE status='PENDING';
CREATE INDEX teaching_by_lecturer ON account.teaching_requests(lecturer_id, section_id, requested_at DESC);

-- Also applies to direct assignment and recycle-bin operations.
CREATE FUNCTION account.expire_teaching_requests() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_TABLE_NAME = 'course_sections' THEN
        UPDATE account.teaching_requests SET status='EXPIRED', resolved_at=now()
        WHERE section_id=NEW.id AND status='PENDING';
    ELSIF TG_TABLE_NAME = 'academic_terms' THEN
        UPDATE account.teaching_requests r SET status='EXPIRED', resolved_at=now()
        FROM catalog.course_sections s WHERE s.id=r.section_id AND s.term_id=NEW.id AND r.status='PENDING';
    ELSIF TG_TABLE_NAME = 'section_schedules' THEN
        UPDATE account.teaching_requests SET status='EXPIRED', resolved_at=now()
        WHERE section_id=OLD.section_id AND status='PENDING';
    ELSE
        UPDATE account.teaching_requests SET status='EXPIRED', resolved_at=now()
        WHERE lecturer_id=NEW.id AND status='PENDING';
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER expire_unavailable_section AFTER UPDATE OF lecturer_id,deleted_at,status ON catalog.course_sections
FOR EACH ROW WHEN ((NEW.lecturer_id IS NOT NULL AND NEW.lecturer_id IS DISTINCT FROM OLD.lecturer_id)
    OR NEW.deleted_at IS NOT NULL OR (NEW.status <> OLD.status AND NEW.status NOT IN ('DRAFT','OPEN')))
EXECUTE FUNCTION account.expire_teaching_requests();
CREATE TRIGGER expire_completed_term AFTER UPDATE OF status ON catalog.academic_terms
FOR EACH ROW WHEN (NEW.status = 'COMPLETED') EXECUTE FUNCTION account.expire_teaching_requests();
CREATE TRIGGER expire_changed_schedule AFTER DELETE ON catalog.section_schedules
FOR EACH ROW EXECUTE FUNCTION account.expire_teaching_requests();
CREATE TRIGGER expire_unavailable_lecturer AFTER UPDATE ON account.lecturers
FOR EACH ROW WHEN (NEW.status <> 'ACTIVE' OR NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION account.expire_teaching_requests();

-- Shared by the timetable editor and recycle-bin restore.
CREATE FUNCTION catalog.schedule_collision(candidate bigint) RETURNS text
LANGUAGE sql STABLE AS $$
    SELECT other.section_code
    FROM catalog.course_sections s
    JOIN catalog.section_schedules a ON a.section_id = s.id
    JOIN catalog.course_sections other ON other.term_id = s.term_id AND other.id <> s.id
    JOIN catalog.section_schedules b ON b.section_id = other.id AND a.day_of_week = b.day_of_week
    WHERE s.id = candidate AND other.deleted_at IS NULL
      AND other.status <> 'CANCELLED' AND s.status <> 'CANCELLED'
      AND (upper(trim(a.room_code)) = upper(trim(b.room_code)) OR s.lecturer_id = other.lecturer_id)
      AND a.start_period < b.start_period + b.period_count
      AND b.start_period < a.start_period + a.period_count
      AND (a.weeks_mask::bit(20) & b.weeks_mask::bit(20)) <> 0::bit(20)
    LIMIT 1
$$;
