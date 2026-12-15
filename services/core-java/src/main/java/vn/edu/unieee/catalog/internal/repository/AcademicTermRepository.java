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

    Optional<AcademicTerm> findByCode(String code);

    boolean existsByCode(String code);

    List<AcademicTerm> findAllByOrderByStartDateDesc();
}
