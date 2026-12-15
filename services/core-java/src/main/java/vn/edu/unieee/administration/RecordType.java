package vn.edu.unieee.administration;

import java.util.UUID;
import vn.edu.unieee.common.academic.AcademicConflict;

// Only these constants may be interpolated into SQL. All user input is bound separately.
public enum RecordType {
    STUDENT("account.students", "student_code", "full_name || ' · ' || cohort_code", "academic_status"),
    LECTURER("account.lecturers", "lecturer_code", "full_name || ' · ' || department_code", "status"),
    TERM("catalog.academic_terms", "code", "name", "status"),
    COURSE("catalog.courses", "code", "name || ' · ' || department_code", "null"),
    SECTION("catalog.course_sections", "section_code",
        "(select code from catalog.academic_terms where id=r.term_id) || ' · ' || (select name from catalog.courses where id=r.course_id)", "status"),
    FACULTY("catalog.faculties", "code", "name", "null"),
    MAJOR("catalog.majors", "code", "name", "null"),
    CURRICULUM("catalog.curricula", "cohort_code", "name || ' · ' || (select code from catalog.majors where id=r.major_id)", "null");

    final String table;
    final String code;
    final String label;
    final String status;

    RecordType(String table, String code, String label, String status) {
        this.table = table;
        this.code = code;
        this.label = label;
        this.status = status;
    }

    Object parseId(String id) {
        try {
            return this == SECTION ? Long.valueOf(id) : UUID.fromString(id);
        } catch (IllegalArgumentException ex) {
            throw new AcademicConflict("Mã định danh không hợp lệ.");
        }
    }
}
