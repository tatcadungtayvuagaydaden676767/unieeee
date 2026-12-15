package vn.edu.unieee.account.internal.service.lecturer;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.unieee.catalog.CatalogFacade;
import vn.edu.unieee.catalog.dto.CourseSectionDetailResponse;
import vn.edu.unieee.catalog.dto.UpdateCourseSectionRequest;
import vn.edu.unieee.common.academic.AcademicConflict;
import vn.edu.unieee.common.security.SecurityContextHelper;

@Service
@RequiredArgsConstructor
public class TeachingRequestService {
    private final LecturerAccountService accounts;
    private final CatalogFacade catalog;
    private final JdbcTemplate jdbc;

    public record Application(UUID id, long sectionId, UUID lecturerId, String status, Instant requestedAt) {}

    public List<Application> mine(UUID termId) {
        return list(termId, accounts.getMyProfile().id());
    }

    public List<Application> pending(UUID termId) {
        return list(termId, null);
    }

    private List<Application> list(UUID termId, UUID owner) {
        String sql = """
            select distinct on (r.section_id,r.lecturer_id)
                r.id,r.section_id,r.lecturer_id,r.status,r.requested_at
            from account.teaching_requests r join catalog.course_sections s on s.id=r.section_id
            where s.term_id=? and s.deleted_at is null and
            """ + (owner == null ? "r.status='PENDING'" : "r.lecturer_id=?")
            + " order by r.section_id,r.lecturer_id,r.requested_at desc";
        return jdbc.query(sql, (rs, i) -> new Application(
            rs.getObject("id", UUID.class), rs.getLong("section_id"), rs.getObject("lecturer_id", UUID.class),
            rs.getString("status"), rs.getTimestamp("requested_at").toInstant()
        ), owner == null ? new Object[]{termId} : new Object[]{termId, owner});
    }

    @Transactional
    public void apply(long sectionId) {
        UUID lecturer = accounts.getMyProfile().id();
        var section = lockAvailable(sectionId, lecturer);
        var assigned = catalog.listTeachingSections(section.termId(), lecturer).stream()
            .map(CourseSectionDetailResponse::id).toList();
        if (catalog.hasScheduleConflictWithAny(assigned, sectionId)) {
            throw new AcademicConflict("Lớp trùng với lịch giảng dạy đã được phân công.");
        }
        int n = jdbc.update("""
            insert into account.teaching_requests(section_id,lecturer_id) values (?,?)
            on conflict do nothing
            """, sectionId, lecturer);
        if (n == 0) throw new AcademicConflict("Bạn đã gửi đăng ký cho lớp này.");
    }

    @Transactional
    public void approve(UUID id) {
        var rows = jdbc.queryForList("""
            select section_id,lecturer_id from account.teaching_requests where id=? and status='PENDING'
            """, id);
        if (rows.isEmpty()) throw stale();
        var row = rows.getFirst();
        UUID lecturer = (UUID) row.get("lecturer_id");
        var section = lockAvailable((Long) row.get("section_id"), lecturer);
        // Resolve before assignment expires competing requests. A conflict rolls both changes back.
        resolve(id, "APPROVED", null);
        catalog.updateSection(section.id(), new UpdateCourseSectionRequest(
            lecturer, section.minCapacity(), section.maxCapacity(), null));
    }

    @Transactional
    public void withdraw(UUID id) {
        resolve(id, "WITHDRAWN", accounts.getMyProfile().id());
    }

    @Transactional
    public void reject(UUID id) {
        resolve(id, "REJECTED", null);
    }

    private void resolve(UUID id, String status, UUID owner) {
        int n = jdbc.update("""
            update account.teaching_requests set status=?,resolved_at=now(),resolved_by=?
            where id=? and status='PENDING' and (cast(? as uuid) is null or lecturer_id=?)
            """, status, SecurityContextHelper.getCurrentUser().subject(), id, owner, owner);
        if (n == 0) throw stale();
    }

    private AcademicConflict stale() {
        return new AcademicConflict("Đơn không còn chờ duyệt. Hãy tải lại danh sách.");
    }

    private CourseSectionDetailResponse lockAvailable(long sectionId, UUID lecturer) {
        // Same lock order as the section editor. Re-read after obtaining the term lock.
        if (jdbc.queryForList("""
            select id from catalog.academic_terms where id=(select term_id from catalog.course_sections where id=?)
            and deleted_at is null and status<>'COMPLETED' for update
            """, sectionId).isEmpty()) throw new AcademicConflict("Lớp hoặc học kỳ không còn khả dụng.");
        if (jdbc.queryForList("""
            select id from catalog.course_sections where id=? and deleted_at is null
            and status in ('DRAFT','OPEN') and lecturer_id is null for update
            """, sectionId).isEmpty()) throw new AcademicConflict("Lớp đã được phân công hoặc không còn nhận đăng ký.");
        if (jdbc.queryForList("""
            select id from account.lecturers where id=? and status='ACTIVE' and deleted_at is null for share
            """, lecturer).isEmpty()) throw new AcademicConflict("Giảng viên không ở trạng thái công tác.");
        var section = catalog.getSectionByIdAuthoritative(sectionId);
        if (section.schedules().isEmpty()) throw new AcademicConflict("Lớp chưa được xếp lịch.");
        return section;
    }
}
