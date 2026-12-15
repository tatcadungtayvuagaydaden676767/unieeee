package vn.edu.unieee.catalog.internal.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.unieee.catalog.internal.domain.course.Course;

public interface CourseRepository extends JpaRepository<Course, UUID> {

    boolean existsByCode(String code);

    Optional<Course> findByCode(String code);

    List<Course> findAllByOrderByCodeAsc();

    // History must retain the original name and credits even after a course leaves the catalog.
    @Query(value = """
        select * from catalog.courses where id in (:ids)
        """, nativeQuery = true)
    List<Course> findIncludingArchived(@Param("ids") Collection<UUID> ids);
}
