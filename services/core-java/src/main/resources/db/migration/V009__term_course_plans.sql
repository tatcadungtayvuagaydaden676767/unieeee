-- One planned audience per curriculum item. Sections remain independent, including
-- classes shared by several intakes and sections created before planning was added.
CREATE TABLE catalog.term_course_plans (
    term_id uuid NOT NULL REFERENCES catalog.academic_terms(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES catalog.curriculum_courses(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (term_id, item_id)
);
CREATE INDEX idx_term_course_plan_item ON catalog.term_course_plans(item_id);
