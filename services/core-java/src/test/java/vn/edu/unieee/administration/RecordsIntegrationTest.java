package vn.edu.unieee.administration;

import vn.edu.unieee.account.dto.RecordStudentCourseResultRequest;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static vn.edu.unieee.administration.RecordType.*;
import static vn.edu.unieee.administration.RecordsController.Action.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.postgresql.PostgreSQLContainer;
import vn.edu.unieee.account.AccountFacade;
import vn.edu.unieee.account.dto.CreateStudentRequest;
import vn.edu.unieee.account.dto.CreateLecturerRequest;
import vn.edu.unieee.catalog.CatalogFacade;
import vn.edu.unieee.catalog.dto.*;
import vn.edu.unieee.common.academic.AcademicConflict;
import vn.edu.unieee.common.academic.KmaAdmissions;
import vn.edu.unieee.common.keycloak.KeycloakAccountProvisioner;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecordsIntegrationTest {
    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");
    static { POSTGRES.start(); }
    @Autowired RecordsService records;
    @Autowired CatalogFacade catalog;
    @Autowired AccountFacade accounts;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean KeycloakAccountProvisioner identities;

    private UUID faculty(String code) {
        return catalog.listFaculties().stream().filter(f -> f.code().equals(code)).findFirst().orElseThrow().id();
    }

    @Test
    void scopesAndRecordLists() {
        for (var type : RecordType.values()) {
            assertThat(records.list(type, false, "absent-marker", 0)).isEmpty();
        }
        assertThatThrownBy(() -> KmaAdmissions.validateScope(List.of("DT10"), List.of("CT")))
            .isInstanceOf(AcademicConflict.class);
        assertThatThrownBy(() -> KmaAdmissions.validateScope(List.of(), List.of("CB")))
            .isInstanceOf(AcademicConflict.class);
        assertThatThrownBy(() -> KmaAdmissions.validateScope(List.of("CB01"), null))
            .isInstanceOf(AcademicConflict.class);
    }

    @Test
    void permissionsAndBulkResults() throws Exception {
        String path = "/api/v1/admin/records/FACULTY";
        mvc.perform(get(path+"?trash=false").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());
        var admin = jwt().authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"));
        mvc.perform(get(path+"?trash=false").with(admin)).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].protectedRecord").value(true));
        var old = UUID.randomUUID();
        jdbc.update("insert into catalog.faculties(id,code,name) values (?,'OLD','Old')",old);
        mvc.perform(post(path).with(admin).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"action":"ARCHIVE","ids":["%s","%s"]}
                """.formatted(faculty("CT"),old)))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].error").isString())
            .andExpect(jsonPath("$[1].error").doesNotExist());
        assertThat(records.list(FACULTY,true,"OLD",0)).hasSize(1);
        assertThat(records.tryChange(FACULTY,old.toString(),PURGE).error()).isNull();
    }

    @Test
    void curriculumAndIntakes() {
        assertThat(KmaAdmissions.cohort("DT",2025)).isEqualTo("DT09");
        assertThat(KmaAdmissions.cohort("CT",2026)).isEqualTo("CT11");
        assertThat(KmaAdmissions.cohort("AT",2027)).isEqualTo("AT26");
        assertThatThrownBy(() -> catalog.createMajor(new CreateMajorRequest(faculty("CB"),"GE","GE",120)))
            .isInstanceOf(AcademicConflict.class);
        var major = catalog.createMajor(new CreateMajorRequest(faculty("AT"),"SEC","Security",120));
        assertThatThrownBy(() -> catalog.createCurriculum(new CreateCurriculumRequest(major.id(),"AT24","Bad",2026)))
            .isInstanceOf(AcademicConflict.class);
        var plan = catalog.createCurriculum(new CreateCurriculumRequest(major.id(),"AT25","Plan",2026));
        var course = catalog.createCourse(new CreateCourseRequest("CAL","Giải tích",3,"CB"));
        var id = course.id().toString();
        catalog.addCourseToCurriculum(plan.id(),new AddCurriculumCourseRequest(course.id(),(short)1,true));
        assertThat(records.tryChange(COURSE,id,ARCHIVE).error()).isNotNull();
        var changed = catalog.reviseCourse(plan.id(),course.id(),new AddCurriculumCourseRequest(course.id(),(short)2,false));
        assertThat(changed.courses().getFirst().mandatory()).isFalse();
        assertThat(changed.courses().getFirst().recommendedSemester()).isEqualTo((short)2);
        assertThat(catalog.reviseCourse(plan.id(),course.id(),null).courses()).isEmpty();
        assertThat(records.tryChange(COURSE,id,PURGE).error()).isNotNull();
        assertThat(records.tryChange(COURSE,id,ARCHIVE).error()).isNull();
        assertThat(catalog.listCourses()).doesNotContain(course);
        assertThat(records.tryChange(COURSE,id,RESTORE).error()).isNull();
        assertThat(catalog.listCourses()).contains(course);
        for (var type : List.of(CURRICULUM,MAJOR)) {
            var key = (type==MAJOR ? major.id() : plan.id()).toString();
            assertThat(records.tryChange(type,key,ARCHIVE).error()).isNull();
            assertThat(records.tryChange(type,key,PURGE).error()).isNull();
        }
    }

    @Test
    void accountsAndHistory() {
        when(identities.createUser(any())).thenReturn("sub-student", "sub-lecturer");
        catalog.createMajor(new CreateMajorRequest(faculty("DT"),"CHIP","Vi mạch",130));
        assertThatThrownBy(() -> accounts.createStudent(new CreateStudentRequest(
            "SV1","An","a@example.org","CT11","CT","CHIP",BigDecimal.ZERO,false,"TempPass1",2026)))
            .isInstanceOf(AcademicConflict.class);
        var student=accounts.createStudent(new CreateStudentRequest(
            "SV1","An","a@example.org","DT10","DT","CHIP",BigDecimal.ZERO,false,"TempPass1",2026));
        var id=student.id().toString();
        var term=catalog.createTerm(new CreateAcademicTermRequest("HK2","Học kỳ 2",
            LocalDate.of(2027,2,1), LocalDate.of(2027,6,1)));
        var course=catalog.createCourse(new CreateCourseRequest("MATH","Toán",3,"CB"));
        accounts.recordCourseResult(student.id(), new RecordStudentCourseResultRequest(
            course.id(),term.id(),new BigDecimal("8.2"),"B+"));
        assertThat(records.tryChange(COURSE,course.id().toString(),ARCHIVE).error()).isNull();
        assertThat(accounts.listStudentCourseResults(student.id()).getFirst().credits()).isEqualTo(3);
        assertThat(records.tryChange(COURSE,course.id().toString(),PURGE).error()).isNotNull();
        assertThat(records.tryChange(STUDENT,id,ARCHIVE).error()).isNull();
        verify(identities).updateUserStatus("sub-student",false);
        assertThat(records.tryChange(STUDENT,id,RESTORE).error()).isNull();
        verify(identities).updateUserStatus("sub-student",true);
        assertThat(records.tryChange(STUDENT,id,ARCHIVE).error()).isNull();
        assertThat(records.tryChange(STUDENT,id,PURGE).error()).isNotNull();
        verify(identities,never()).deleteUser("sub-student");
        var lecturer=accounts.createLecturer(new CreateLecturerRequest("GV1","Anh","b@example.org","CB","TS","TempPass2"));
        var key=lecturer.id().toString();
        assertThat(records.tryChange(LECTURER,key,ARCHIVE).error()).isNull();
        assertThat(records.tryChange(LECTURER,key,PURGE).error()).isNull();
        verify(identities).deleteUser("sub-lecturer");
    }

    @Test
    void sectionsRequireParents() {
        var term=catalog.createTerm(new CreateAcademicTermRequest("HK1","Học kỳ 1",
            LocalDate.of(2026,9,1),LocalDate.of(2027,1,1)));
        var course=catalog.createCourse(new CreateCourseRequest("ENG","English",3,"CB"));
        var section=catalog.createSection(new CreateCourseSectionRequest(term.id(),course.id(),null,"ENG1",0,50,
            List.of(new ScheduleSlotRequest((short)2,(short)1,(short)3,"11111111111111100000","A1"))));
        var id=String.valueOf(section.id());
        var key=term.id().toString();
        assertThat(records.tryChange(TERM,key,ARCHIVE).error()).isNotNull();
        assertThat(records.tryChange(SECTION,id,ARCHIVE).error()).isNull();
        assertThat(records.tryChange(TERM,key,ARCHIVE).error()).isNull();
        assertThat(records.tryChange(SECTION,id,RESTORE).error()).isNotNull();
        assertThat(records.tryChange(TERM,key,PURGE).error()).isNotNull();
        assertThat(records.tryChange(SECTION,id,PURGE).error()).isNull();
        assertThat(records.tryChange(TERM,key,PURGE).error()).isNull();
    }
}
