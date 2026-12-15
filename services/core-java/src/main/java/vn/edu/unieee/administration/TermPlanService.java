package vn.edu.unieee.administration;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.unieee.catalog.CatalogFacade;
import vn.edu.unieee.catalog.dto.CreateCourseSectionRequest;
import vn.edu.unieee.catalog.dto.UpdateCourseSectionRequest;
import vn.edu.unieee.catalog.dto.TransitionAcademicTermStatusRequest;
import vn.edu.unieee.common.academic.AcademicConflict;

@Service
@RequiredArgsConstructor
public class TermPlanService {
    private final JdbcTemplate jdbc;
    private final CatalogFacade catalog;
    private final RecordsService records;

    public record Item(UUID id, UUID curriculumId, String curriculumName, String major, String faculty,
                       String cohort, int semester, boolean mandatory, UUID courseId, String code,
                       String name, int credits, boolean planned, List<Long> sectionIds,
                       int studentCount, int wishCount) {}
    public record Plan(List<Item> items, boolean activePolicy, int windows, List<String> reservedCodes) {}

    // Match the same audience as registration. Repeat-only eligibility and student exceptions
    // must never make a class count as an ordinary offering for a whole cohort.
    private List<Item> items(UUID termId) {
        return jdbc.query("""
            with roster as (
                select sc.curriculum_id, sc.student_id
                from registration.student_curricula sc join account.students st on st.id=sc.student_id
                where st.academic_status='ACTIVE'
            ), sizes as (
                select curriculum_id, count(distinct student_id) as students from roster group by curriculum_id
            ), wishes as (
                select r.curriculum_id, e.course_id, count(distinct e.student_id) as interested
                from registration.wish_survey_campaigns c
                join registration.wish_survey_entries e on e.campaign_id=c.id
                join roster r on r.student_id=e.student_id
                where c.term_id=? and c.status in ('OPEN','CLOSED')
                group by r.curriculum_id, e.course_id
            ), coverage as (
                select sc.curriculum_id, s.course_id, array_agg(s.id order by s.id) as ids
                from registration.section_curricula sc join catalog.course_sections s on s.id=sc.section_id
                where sc.term_id=? and not sc.repeat_only and s.status in ('DRAFT','OPEN')
                group by sc.curriculum_id, s.course_id
            )
            select cc.id, c.id curriculum, c.name curriculum_name, m.code major, f.code faculty,
                c.cohort_code, cc.recommended_semester, cc.mandatory, co.id course, co.code, co.name,
                co.credits, p.item_id is not null planned, coalesce(a.ids,'{}'::bigint[]) sections,
                coalesce(sz.students,0) students, coalesce(w.interested,0) interested
            from catalog.curriculum_courses cc
            join catalog.curricula c on c.id=cc.curriculum_id and c.active and c.deleted_at is null
            join catalog.majors m on m.id=c.major_id and m.active and m.deleted_at is null
            join catalog.faculties f on f.id=m.faculty_id and f.active and f.deleted_at is null
            join catalog.courses co on co.id=cc.course_id and co.active and co.deleted_at is null
            left join catalog.term_course_plans p on p.item_id=cc.id and p.term_id=?
            left join sizes sz on sz.curriculum_id=c.id
            left join wishes w on w.curriculum_id=c.id and w.course_id=co.id
            left join coverage a on a.curriculum_id=c.id and a.course_id=co.id
            order by c.cohort_code desc, m.code, cc.recommended_semester, co.code
            """, (rs, row) -> new Item(rs.getObject("id", UUID.class), rs.getObject("curriculum", UUID.class),
            rs.getString("curriculum_name"), rs.getString("major"), rs.getString("faculty"),
            rs.getString("cohort_code"), rs.getInt("recommended_semester"), rs.getBoolean("mandatory"),
            rs.getObject("course", UUID.class), rs.getString("code"), rs.getString("name"),
            rs.getInt("credits"), rs.getBoolean("planned"), Arrays.asList((Long[]) rs.getArray("sections").getArray()),
            rs.getInt("students"), rs.getInt("interested")), termId, termId, termId);
    }

    @Transactional(readOnly = true)
    public Plan read(UUID termId) {
        catalog.getTermByIdAuthoritative(termId);
        return new Plan(items(termId), Boolean.TRUE.equals(jdbc.queryForObject("""
            select exists(select 1 from registration.enrollment_policies where term_id=? and active)
            """, Boolean.class, termId)), jdbc.queryForObject("""
            select count(*) from registration.registration_windows
            where term_id=? and status<>'CLOSED' and end_at>now()
            """, Integer.class, termId), jdbc.queryForList("""
            select section_code from catalog.course_sections where term_id=? and deleted_at is not null
            """, String.class, termId));
    }

    private String lock(UUID termId) {
        var states = jdbc.queryForList("""
            select status from catalog.academic_terms where id=? and deleted_at is null for update
            """, String.class, termId);
        if (states.isEmpty() || Set.of("REGISTRATION_OPEN","COMPLETED").contains(states.getFirst())) {
            throw new AcademicConflict("Không thể sửa kế hoạch khi cổng đang mở, học kỳ đã kết thúc hoặc đã bị xóa.");
        }
        return states.getFirst();
    }

    @Transactional
    public void add(UUID termId, List<UUID> itemIds) {
        lock(termId);
        var valid = items(termId).stream().map(Item::id).collect(Collectors.toSet());
        if (!valid.containsAll(itemIds)) throw new AcademicConflict("Môn hoặc chương trình không còn hoạt động.");
        for (UUID id : new HashSet<>(itemIds)) {
            jdbc.update("insert into catalog.term_course_plans(term_id,item_id) values (?,?) on conflict do nothing",
                termId, id);
        }
    }

    @Transactional
    public void remove(UUID termId, UUID itemId) {
        lock(termId);
        jdbc.update("delete from catalog.term_course_plans where term_id=? and item_id=?", termId, itemId);
    }

    private void lockDraft(UUID termId, Long sectionId) {
        if (jdbc.queryForList("""
            select id from catalog.course_sections where term_id=? and id=? and status='DRAFT'
                and enrolled_count=0 and deleted_at is null for update
            """, Long.class, termId, sectionId).isEmpty()) {
            throw new AcademicConflict("Chỉ được sửa hoặc xóa lớp nháp chưa ghi danh của học kỳ này.");
        }
    }

    @Transactional
    public void archiveDraft(UUID termId, Long sectionId) {
        lock(termId);
        lockDraft(termId, sectionId);
        records.archiveSection(sectionId);
    }

    @Transactional
    public List<Long> schedule(UUID termId, List<TermPlanController.Draft> drafts) {
        lock(termId);
        var planned = items(termId).stream().filter(Item::planned)
            .collect(Collectors.toMap(Item::id, Function.identity()));
        var saved = new ArrayList<Long>();
        var edits = new LinkedHashMap<Long, UpdateCourseSectionRequest>();
        var additions = new LinkedHashMap<Integer, CreateCourseSectionRequest>();
        for (var draft : drafts) {
            if (!planned.keySet().containsAll(draft.itemIds())) {
                throw new AcademicConflict("Hãy đưa môn của từng khóa vào học kỳ trước khi xếp lớp.");
            }
            var targets = draft.itemIds().stream().map(planned::get).toList();
            var course = targets.getFirst().courseId();
            if (targets.stream().anyMatch(i -> !course.equals(i.courseId()))) {
                throw new AcademicConflict("Chỉ ghép các khóa học cùng một môn vào chung lớp.");
            }
            if (draft.lecturerId() != null && jdbc.queryForList("""
                select id from account.lecturers where id=? and status='ACTIVE' and deleted_at is null for share
                """, draft.lecturerId()).isEmpty()) {
                throw new AcademicConflict("Giảng viên của lớp " + draft.code() + " không còn công tác.");
            }
            Long id = draft.sectionId();
            if (id != null) {
                lockDraft(termId, id);
                var current = catalog.getSectionByIdAuthoritative(id);
                if (edits.containsKey(id) || !draft.code().equals(current.sectionCode()) ||
                    targets.stream().anyMatch(i -> !i.sectionIds().contains(id))) {
                    throw new AcademicConflict("Kiểm tra lại mã lớp, môn học và đối tượng của lớp nháp.");
                }
                edits.put(id, new UpdateCourseSectionRequest(draft.lecturerId(),
                    current.minCapacity(), draft.capacity(), draft.slots(), draft.lecturerId() == null));
                saved.add(id);
                continue;
            }
            additions.put(saved.size(), new CreateCourseSectionRequest(termId, course, draft.lecturerId(),
                draft.code(), 0, draft.capacity(), draft.slots(),
                targets.stream().map(Item::faculty).distinct().toList(),
                targets.stream().map(Item::cohort).distinct().toList()));
            saved.add(null);
        }
        if (!edits.isEmpty()) catalog.updateDraftSections(edits);
        additions.forEach((index, request) -> saved.set(index, catalog.createSection(request).id()));
        return saved;
    }

    @Transactional
    public void publish(UUID termId, List<Long> ids) {
        lock(termId);
        var eligible = items(termId).stream().filter(Item::planned)
            .flatMap(item -> item.sectionIds().stream()).collect(Collectors.toSet());
        if (!eligible.containsAll(ids)) {
            throw new AcademicConflict("Có lớp nằm ngoài học kỳ hoặc không phù hợp với khóa đã lập kế hoạch.");
        }
        for (Long id : ids.stream().distinct().sorted().toList()) {
            var section = catalog.getSectionByIdAuthoritative(id);
            if (!section.status().equals("DRAFT")) throw new AcademicConflict("Lớp " + section.sectionCode() + " không còn là bản nháp.");
            String conflict = jdbc.queryForObject("select catalog.schedule_collision(?)", String.class, id);
            if (conflict != null) throw new AcademicConflict("Trùng phòng hoặc lịch giảng viên với lớp " + conflict);
            catalog.publishSection(id);
        }
    }

    @Transactional
    public void finalizeTerm(UUID termId) {
        if (!Set.of("PLANNING", "SURVEY_CLOSED").contains(lock(termId))) {
            throw new AcademicConflict("Chỉ chốt lớp khi đang lập kế hoạch hoặc đã đóng khảo sát.");
        }
        var planned = items(termId).stream().filter(Item::planned).toList();
        if (planned.isEmpty()) throw new AcademicConflict("Chưa có môn trong kế hoạch học kỳ.");
        catalog.transitionTermStatus(termId, new TransitionAcademicTermStatusRequest("SECTION_FINALIZED"));
    }
}
