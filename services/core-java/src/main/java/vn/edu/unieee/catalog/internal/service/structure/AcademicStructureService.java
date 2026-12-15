package vn.edu.unieee.catalog.internal.service.structure;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.unieee.catalog.dto.AddCurriculumCourseRequest;
import vn.edu.unieee.catalog.dto.CreateCurriculumRequest;
import vn.edu.unieee.catalog.dto.CreateFacultyRequest;
import vn.edu.unieee.catalog.dto.CreateMajorRequest;
import vn.edu.unieee.catalog.dto.CurriculumResponse;
import vn.edu.unieee.catalog.dto.FacultyResponse;
import vn.edu.unieee.catalog.dto.MajorResponse;
import vn.edu.unieee.catalog.internal.domain.course.Course;
import vn.edu.unieee.catalog.internal.domain.structure.Curriculum;
import vn.edu.unieee.catalog.internal.domain.structure.Faculty;
import vn.edu.unieee.catalog.internal.domain.structure.Major;
import vn.edu.unieee.catalog.internal.exception.CatalogConflictException;
import vn.edu.unieee.catalog.internal.exception.CatalogResourceNotFoundException;
import vn.edu.unieee.catalog.internal.mapper.CatalogMapper;
import vn.edu.unieee.catalog.internal.repository.CourseRepository;
import vn.edu.unieee.catalog.internal.repository.CurriculumRepository;
import vn.edu.unieee.catalog.internal.repository.FacultyRepository;
import vn.edu.unieee.catalog.internal.repository.MajorRepository;
import vn.edu.unieee.common.academic.AcademicConflict;
import vn.edu.unieee.common.academic.KmaAdmissions;

@Service
@RequiredArgsConstructor
public class AcademicStructureService {

    private final KmaAdmissions admissions;
    private final FacultyRepository facultyRepository;
    private final MajorRepository majorRepository;
    private final CurriculumRepository curriculumRepository;
    private final CourseRepository courseRepository;
    private final CatalogMapper mapper;

    @Transactional
    public FacultyResponse createFaculty(CreateFacultyRequest request) {
        throw new AcademicConflict("Học viện đã cố định bốn khoa CT, AT, DT và CB.");
    }

    @Transactional(readOnly = true)
    public List<FacultyResponse> listFaculties() {
        return facultyRepository.findAllByOrderByCodeAsc().stream()
            .map(mapper::toFacultyResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public boolean existsFacultyCode(String code) {
        return code != null && facultyRepository.existsByCode(code.trim());
    }

    @Transactional
    public MajorResponse createMajor(CreateMajorRequest request) {
        String code = request.code().trim();
        if (majorRepository.existsByCode(code)) {
            throw new CatalogConflictException(
                "MAJOR_ALREADY_EXISTS",
                "Major already exists with code: " + code
            );
        }
        Faculty faculty = facultyRepository.findById(request.facultyId())
            .orElseThrow(() -> new CatalogResourceNotFoundException(
                "FACULTY_NOT_FOUND",
                "Faculty not found: " + request.facultyId()
            ));
        admissions.requireMajorFaculty(request.facultyId(), code);
        Major saved = majorRepository.save(Major.create(faculty, code, request.name(), request.totalRequiredCredits()));
        return mapper.toMajorResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MajorResponse> listMajors() {
        return majorRepository.findAllByOrderByCodeAsc().stream()
            .map(mapper::toMajorResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public boolean existsMajorCode(String code) {
        return code != null && majorRepository.existsByCode(code.trim());
    }

    @Transactional
    public CurriculumResponse createCurriculum(CreateCurriculumRequest request) {
        Major major = majorRepository.findWithFacultyById(request.majorId())
            .orElseThrow(() -> new CatalogResourceNotFoundException(
                "MAJOR_NOT_FOUND",
                "Major not found: " + request.majorId()
            ));
        admissions.requireIntake(request.majorId(), null, null, request.admissionYear(), request.cohortCode());
        String cohortCode = request.cohortCode().trim();
        if (curriculumRepository.existsByMajorIdAndCohortCode(major.getId(), cohortCode)) {
            throw new CatalogConflictException(
                "CURRICULUM_ALREADY_EXISTS",
                "Curriculum already exists for major " + major.getCode() + " and cohort " + cohortCode
            );
        }
        Curriculum saved = curriculumRepository.save(Curriculum.create(major, cohortCode, request.name()));
        return mapper.toCurriculumResponse(saved);
    }

    @Transactional
    public CurriculumResponse addCourseToCurriculum(UUID curriculumId, AddCurriculumCourseRequest request) {
        Curriculum curriculum = curriculumRepository.findWithDetailsById(curriculumId)
            .orElseThrow(() -> new CatalogResourceNotFoundException(
                "CURRICULUM_NOT_FOUND",
                "Curriculum not found: " + curriculumId
            ));
        Course course = courseRepository.findById(request.courseId())
            .orElseThrow(() -> new CatalogResourceNotFoundException(
                "COURSE_NOT_FOUND",
                "Course not found: " + request.courseId()
            ));
        curriculum.addCourse(course, request.recommendedSemester(), request.mandatory());
        Curriculum saved = curriculumRepository.saveAndFlush(curriculum);
        return mapper.toCurriculumResponse(saved);
    }

    @Transactional(readOnly = true)
    public CurriculumResponse getCurriculumByMajorAndCohort(UUID majorId, String cohortCode) {
        Curriculum curriculum = curriculumRepository.findByMajorIdAndCohortCode(majorId, cohortCode.trim())
            .orElseThrow(() -> new CatalogResourceNotFoundException(
                "CURRICULUM_NOT_FOUND",
                "Curriculum not found for major " + majorId + " and cohort " + cohortCode
            ));
        return mapper.toCurriculumResponse(curriculum);
    }

    @Transactional
    public CurriculumResponse reviseCourse(UUID curriculumId, UUID courseId, AddCurriculumCourseRequest revision) {
        Curriculum curriculum = curriculumRepository.findWithDetailsById(curriculumId)
            .orElseThrow(() -> new CatalogResourceNotFoundException("CURRICULUM_NOT_FOUND", "Không tìm thấy chương trình."));
        var item = curriculum.getCourses().stream().filter(c -> c.getCourse().getId().equals(courseId))
            .findFirst().orElseThrow(() -> new CatalogResourceNotFoundException(
                "COURSE_NOT_FOUND", "Học phần không thuộc chương trình."));
        if (revision == null) {
            curriculum.removeCourse(courseId);
        } else {
            item.revise(revision.recommendedSemester(), revision.mandatory());
        }
        return mapper.toCurriculumResponse(curriculumRepository.saveAndFlush(curriculum));
    }
}
