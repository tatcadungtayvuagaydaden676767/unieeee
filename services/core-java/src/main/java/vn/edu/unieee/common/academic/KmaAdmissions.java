package vn.edu.unieee.common.academic;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** The two-digit number is the intake sequence within a faculty, not a calendar year. */
@Component
@RequiredArgsConstructor
public class KmaAdmissions {
    private static final Map<String, Integer> BASE = Map.of("AT", 25, "CT", 11, "DT", 10);
    private final JdbcTemplate jdbc;

    public static boolean fixed(String code) {
        return BASE.containsKey(code) || "CB".equals(code);
    }

    public static void teachingUnit(String code) {
        if (!fixed(code)) throw new AcademicConflict("Chọn khoa CT, AT, DT hoặc CB.");
    }

    public static String cohort(String faculty, int year) {
        Integer base = BASE.get(faculty);
        if (base == null) throw new AcademicConflict("Chỉ CT, AT và DT được tuyển sinh.");
        int number = year - 2026 + base;
        if (number < 1 || number > 99) throw new AcademicConflict("Năm nhập học ngoài phạm vi của khoa.");
        return faculty + (number < 10 ? "0" : "") + number;
    }

    public void requireMajorFaculty(UUID facultyId, String code) {
        if ("CB".equalsIgnoreCase(code.trim()) || jdbc.queryForList("""
                SELECT id FROM catalog.faculties WHERE id=? AND code IN ('CT','AT','DT')
                AND active AND deleted_at IS NULL FOR SHARE
                """, UUID.class, facultyId).isEmpty()) {
            throw new AcademicConflict("Chỉ mở ngành thuộc CT, AT hoặc DT. CB chỉ phụ trách giảng dạy.");
        }
    }

    public void requireIntake(UUID majorId, String majorCode, String faculty, int year, String code) {
        var rows = jdbc.queryForList("""
            SELECT f.code FROM catalog.majors m JOIN catalog.faculties f ON f.id=m.faculty_id
            WHERE (m.id=? OR m.code=?) AND m.active AND f.active
            AND m.deleted_at IS NULL AND f.deleted_at IS NULL AND upper(m.code)<>'CB' FOR SHARE
            """, String.class, majorId, majorCode);
        if (rows.size() != 1 || (faculty != null && !faculty.equals(rows.getFirst()))) {
            throw new AcademicConflict("Ngành không thuộc khoa đã chọn hoặc không còn tuyển sinh.");
        }
        String expected = cohort(rows.getFirst(), year);
        if (!expected.equals(code)) throw new AcademicConflict("Mã khóa phải là " + expected + " theo năm nhập học.");
    }

    public static void validateScope(List<String> cohorts, List<String> faculties) {
        if (faculties != null && faculties.stream().anyMatch(code -> code == null || !BASE.containsKey(code))) {
            throw new AcademicConflict("Chỉ chọn khoa tuyển sinh CT, AT hoặc DT.");
        }
        if (cohorts == null) return;
        for (String code : cohorts) {
            if (code == null || !code.matches("(CT|AT|DT)(0[1-9]|[1-9][0-9])")) {
                throw new AcademicConflict("Mã khóa không hợp lệ. Ví dụ AT25, CT11, DT10.");
            }
            if (faculties != null && !faculties.isEmpty() && !faculties.contains(code.substring(0, 2))) {
                throw new AcademicConflict("Khóa " + code + " nằm ngoài các khoa được phép.");
            }
        }
    }
}
