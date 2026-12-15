package vn.edu.unieee.administration;

import static vn.edu.unieee.administration.RecordsController.Action.*;

import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import vn.edu.unieee.administration.RecordsController.Action;
import vn.edu.unieee.common.academic.AcademicConflict;

/** Cross-module references include the Rust writer's tables, which have no JPA associations. */
@Component
@RequiredArgsConstructor
class RecordDependencies {
    private final JdbcTemplate jdbc;

    void check(RecordType type, Object id, String code, String state, Action action) {
        boolean purge = action == PURGE;
        if (type == RecordType.STUDENT) {
            block("Chờ đóng cổng đăng ký trước khi thay đổi danh sách sinh viên.",
                "catalog.academic_terms where status='REGISTRATION_OPEN'");
        }
        if (type == RecordType.SECTION) {
            block("Chỉ thay đổi lớp khi học kỳ đang lập kế hoạch hoặc đã kết thúc.",
                "catalog.course_sections s join catalog.academic_terms t on t.id=s.term_id "
                + "where s.id=? and t.status not in ('PLANNING','COMPLETED','SURVEY_CLOSED')", id);
        }
        if (action == RESTORE) {
            if (type == RecordType.SECTION) {
                jdbc.queryForObject("""
                    select id from catalog.academic_terms where id = (
                        select term_id from catalog.course_sections where id=?
                    ) for update
                    """, java.util.UUID.class, id);
                String conflict = jdbc.queryForObject("select catalog.schedule_collision(?)", String.class, id);
                if (conflict != null) throw new AcademicConflict("Trùng phòng hoặc giảng viên với lớp " + conflict);
            }
            checkParents(type, id);
            return;
        }
        // An archived child can coexist with an archived parent, but must still prevent its purge.
        String live = purge ? "" : " and deleted_at is null";
        switch (type) {
            case FACULTY -> {
                block("Khoa còn ngành đào tạo.", "catalog.majors where faculty_id=?" + live, id);
                block("Khoa còn sinh viên.", "account.students where faculty_code=?" + live, code);
                block("Khoa còn giảng viên.", "account.lecturers where department_code=?" + live, code);
                block("Khoa còn môn học.", "catalog.courses where department_code=?" + live, code);
                if (purge) block("Khoa đã được dùng trong đợt đăng ký.",
                    "registration.registration_windows where jsonb_exists(allowed_faculties,?)", code);
            }
            case MAJOR -> {
                block("Ngành còn sinh viên.", "account.students where major_code=?" + live, code);
                block("Ngành còn chương trình khung.", "catalog.curricula where major_id=?" + live, id);
            }
            case CURRICULUM -> {
                block("Đang có sinh viên theo chương trình này.", """
                    catalog.curricula c join catalog.majors m on m.id=c.major_id
                    join account.students s on s.major_code=m.code and s.cohort_code=c.cohort_code
                    where c.id=?
                    """ + (purge ? "" : " and s.deleted_at is null"), id);
                if (purge) block("Khôi phục và gỡ các môn trong chương trình trước khi xóa vĩnh viễn.",
                    "catalog.curriculum_courses where curriculum_id=?", id);
            }
            case TERM -> {
                if (!Set.of("PLANNING","COMPLETED").contains(state)) {
                    throw new AcademicConflict("Chỉ xóa học kỳ đang lập kế hoạch hoặc đã kết thúc.");
                }
                block("Học kỳ còn lớp học phần.", "catalog.course_sections where term_id=?" + live, id);
                block("Học kỳ còn khảo sát đang mở.", "registration.wish_survey_campaigns where term_id=? and status='OPEN'", id);
                block("Học kỳ còn đợt đăng ký đang hoạt động.", "registration.registration_windows where term_id=? and status='ACTIVE'", id);
                if (purge) {
                    for (String table : new String[]{"registration.wish_survey_campaigns","registration.registration_windows",
                            "registration.enrollment_policies","registration.enrollment_policy_snapshots",
                            "account.student_course_results","registration.enrollments","registration.enrollment_events"}) {
                        block("Học kỳ có dữ liệu học vụ cần lưu giữ.", table + " where term_id=?", id);
                    }
                }
            }
            case COURSE -> {
                block("Môn còn lớp học phần.", "catalog.course_sections where course_id=?" + live, id);
                block("Hãy gỡ môn khỏi chương trình khung trước.",
                    "catalog.curriculum_courses where course_id=?", id);
                block("Hãy gỡ điều kiện tiên quyết liên quan trước.",
                    "catalog.course_prerequisites where course_id=? or required_course_id=?", id, id);
                if (purge) {
                    block("Môn đã có điểm.", "account.student_course_results where course_id=?", id);
                    block("Môn có lịch sử đăng ký.", "registration.enrollments where course_id=?", id);
                    block("Môn có nguyện vọng.", "registration.wish_survey_entries where course_id=?", id);
                }
            }
            case LECTURER -> block("Giảng viên còn được phân công lớp.",
                "catalog.course_sections where lecturer_id=?" + live, id);
            case STUDENT -> {
                block("Sinh viên còn đăng ký trong học kỳ chưa kết thúc.", """
                    registration.enrollments e join catalog.academic_terms t on t.id=e.term_id
                    where e.student_id=? and e.status='CONFIRMED' and t.status<>'COMPLETED'
                    """, id);
                if (purge) {
                    block("Sinh viên còn công nợ.", "account.students where id=? and tuition_debt>0", id);
                    for (String table : new String[]{"account.student_course_results","registration.enrollments",
                            "registration.enrollment_events","registration.wish_survey_entries"}) {
                        block("Sinh viên có điểm, lịch sử đăng ký hoặc nguyện vọng cần lưu giữ.",
                            table + " where student_id=?", id);
                    }
                }
            }
            case SECTION -> {
                block("Hãy hủy lớp đang mở hoặc kết thúc học kỳ trước khi xóa.", """
                    catalog.course_sections s join catalog.academic_terms t on t.id=s.term_id
                    where s.id=? and (s.status not in ('DRAFT','CANCELLED') or s.enrolled_count>0)
                    and t.status<>'COMPLETED'
                    """, id);
                if (purge) {
                    block("Lớp đã có sinh viên.", "catalog.course_sections where id=? and enrolled_count>0", id);
                    block("Lớp có lịch sử đăng ký.", "registration.enrollments where section_id=?", id);
                    block("Lớp có lịch sử xử lý.", "registration.enrollment_events where section_id=?", id);
                }
            }
        }
    }

    private void checkParents(RecordType type, Object id) {
        String message = "Hãy khôi phục dữ liệu liên quan trước.";
        switch (type) {
            case STUDENT -> block("Hãy khôi phục khoa và ngành trước.", """
                account.students s left join catalog.faculties f on f.code=s.faculty_code
                left join catalog.majors m on m.code=s.major_code where s.id=?
                and (f.deleted_at is not null or m.deleted_at is not null)
                """, id);
            case MAJOR -> block("Hãy khôi phục khoa trước.",
                "catalog.majors m join catalog.faculties f on f.id=m.faculty_id where m.id=? and f.deleted_at is not null", id);
            case CURRICULUM -> block("Hãy khôi phục ngành trước.",
                "catalog.curricula c join catalog.majors m on m.id=c.major_id where c.id=? and m.deleted_at is not null", id);
            case COURSE, LECTURER -> block("Hãy khôi phục khoa trước.",
                type.table + " r join catalog.faculties f on f.code=r.department_code where r.id=? and f.deleted_at is not null", id);
            case SECTION -> block(message + " Kiểm tra môn, học kỳ và giảng viên.", """
                catalog.course_sections s join catalog.courses c on c.id=s.course_id
                join catalog.academic_terms t on t.id=s.term_id left join account.lecturers l on l.id=s.lecturer_id
                where s.id=? and (t.deleted_at is not null or c.deleted_at is not null or l.deleted_at is not null)
                """, id);
            default -> { }
        }
    }

    private void block(String message, String from, Object... args) {
        if (Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from " + from + ")", Boolean.class, args))) {
            throw new AcademicConflict(message);
        }
    }
}
