package vn.edu.unieee.catalog.internal.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.unieee.catalog.internal.domain.term.AcademicTerm;

public interface AcademicTermRepository extends JpaRepository<AcademicTerm, UUID> {

    // Serialize timetable edits per term, including concurrent claims for an empty room.
    @org.springframework.data.jpa.repository.Query(value = """
        select status from catalog.academic_terms where id=:termId and deleted_at is null for update
        """, nativeQuery = true)
    Optional<String> lockForScheduling(UUID termId);

    // The existing gate and command-line preparation also use the term transition API.
    @org.springframework.data.jpa.repository.Query(value = """
        select concat(co.code, ' · ', c.cohort_code, ' · ', m.code)
        from catalog.term_course_plans p
        join catalog.curriculum_courses cc on cc.id=p.item_id
        join catalog.courses co on co.id=cc.course_id and co.active and co.deleted_at is null
        join catalog.curricula c on c.id=cc.curriculum_id and c.active and c.deleted_at is null
        join catalog.majors m on m.id=c.major_id and m.active and m.deleted_at is null
        join catalog.faculties f on f.id=m.faculty_id and f.active and f.deleted_at is null
        where p.term_id=:termId and not exists (
            select 1 from registration.section_curricula a
            join catalog.course_sections s on s.id=a.section_id and s.status='OPEN'
            where a.term_id=p.term_id and a.curriculum_id=c.id and s.course_id=cc.course_id
              and not a.repeat_only
        ) order by co.code, c.cohort_code limit 1
        """, nativeQuery = true)
    Optional<String> missingOffering(UUID termId);

    Optional<AcademicTerm> findByCode(String code);

    boolean existsByCode(String code);

    List<AcademicTerm> findAllByOrderByStartDateDesc();
}
