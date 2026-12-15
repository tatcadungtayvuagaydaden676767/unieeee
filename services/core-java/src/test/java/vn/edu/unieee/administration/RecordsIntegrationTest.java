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

    @Autowired TermPlanService plans;

    private UUID planItem(String majorCode, String cohort, int year, UUID course) {
        var major = catalog.createMajor(new CreateMajorRequest(faculty(cohort.substring(0,2)),majorCode,majorCode,120));
        var curriculum = catalog.createCurriculum(new CreateCurriculumRequest(major.id(),cohort,cohort,year));
        return catalog.addCourseToCurriculum(curriculum.id(), new AddCurriculumCourseRequest(course,(short)1,true))
            .courses().getFirst().id();
    }

    @Test
    void plannerCountsUniqueWishesAndProtectsDraftEditsAndArchive() throws Exception {
        var term = catalog.createTerm(new CreateAcademicTermRequest("MULTI","Kỳ nhiều lớp",
            LocalDate.of(2027,2,1),LocalDate.of(2027,5,31))).id();
        var course = catalog.createCourse(new CreateCourseRequest("MULT","Toán 2",3,"CB")).id();
        var item = planItem("CT-MULT","CT11",2026,course);
        plans.add(term,List.of(item));
        when(identities.createUser(any())).thenReturn("sub-multi");
        var student = accounts.createStudent(new CreateStudentRequest("SV-MULT","An","multi@example.org","CT11",
            "CT","CT-MULT",BigDecimal.ZERO,false,"TempPass1",2026));
        for (String status : List.of("OPEN","CLOSED")) {
            var campaign = UUID.randomUUID();
            jdbc.update("""
                insert into registration.wish_survey_campaigns(id,term_id,title,open_at,close_at,status)
                values (?,?,'Survey',now(),now()+interval '1 day',?)
                """,campaign,term,status);
            jdbc.update("""
                insert into registration.wish_survey_entries(id,campaign_id,student_id,course_id) values (?,?,?,?)
                """,UUID.randomUUID(),campaign,student.id(),course);
        }
        var demand = plans.read(term).items().stream().filter(i -> i.id().equals(item)).findFirst().orElseThrow();
        assertThat(demand.studentCount()).isEqualTo(1);
        assertThat(demand.wishCount()).isEqualTo(1);
        var a = List.of(new ScheduleSlotRequest((short)1,(short)1,(short)3,"1".repeat(20),"P1"));
        var b = List.of(new ScheduleSlotRequest((short)2,(short)4,(short)3,"1".repeat(20),"P2"));
        var ids = plans.schedule(term,List.of(
            new TermPlanController.Draft(List.of(item),"MULTI-MULT-01",null,35,a),
            new TermPlanController.Draft(List.of(item),"MULTI-MULT-02",null,35,b)));
        var edit = new TermPlanController.Draft(List.of(item),"MULTI-MULT-01",null,42,b,ids.getFirst());
        assertThatThrownBy(() -> plans.schedule(term,List.of(edit))).hasMessageContaining("MULTI-MULT-02");
        assertThat(catalog.getSectionByIdAuthoritative(ids.getFirst()).maxCapacity()).isEqualTo(35);
        var second = new TermPlanController.Draft(List.of(item),"MULTI-MULT-02",null,35,a,ids.getLast());
        plans.schedule(term,List.of(edit,second));
        assertThat(catalog.getSectionByIdAuthoritative(ids.getFirst()).schedules().getFirst().roomCode()).isEqualTo("P2");
        assertThat(catalog.getSectionByIdAuthoritative(ids.getLast()).schedules().getFirst().roomCode()).isEqualTo("P1");
        var path = "/api/v1/admin/term-plans/" + term + "/drafts/" + ids.getLast();
        mvc.perform(delete(path).with(jwt().authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());
        mvc.perform(delete(path).with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isNoContent());
        assertThat(plans.read(term).reservedCodes()).contains("MULTI-MULT-02");
        plans.schedule(term,List.of(edit));
        var changed = catalog.getSectionByIdAuthoritative(ids.getFirst());
        assertThat(changed.maxCapacity()).isEqualTo(42);
        assertThat(changed.allowedCohorts()).containsExactly("CT11");
        assertThat(changed.schedules().getFirst().roomCode()).isEqualTo("P2");
        plans.publish(term,List.of(ids.getFirst()));
        assertThatThrownBy(() -> plans.archiveDraft(term,ids.getFirst())).isInstanceOf(AcademicConflict.class);
        assertThatThrownBy(() -> plans.schedule(term,List.of(edit))).isInstanceOf(AcademicConflict.class);
    }

    @Test
    void calendarDraftSupportsIndividualDatesAndOnlyReservesTheSelectedWeeks() throws Exception {
        var term = catalog.createTerm(new CreateAcademicTermRequest("CAL-26","Lịch theo ngày",
            LocalDate.of(2026,12,7), LocalDate.of(2027,3,1))).id();
        var course = catalog.createCourse(new CreateCourseRequest("CAL-MATH","Toán",3,"CB")).id();
        var item = planItem("CT-CAL","CT11",2026,course);
        plans.add(term,List.of(item));
        var slots = new java.util.StringJoiner(",");
        for (int i = 0; i < 21; i++) {
            int week = i / 3;
            String mask = "0".repeat(week) + "1" + "0".repeat(19-week);
            slots.add("""
                {"dayOfWeek":%d,"startPeriod":1,"periodCount":3,"weeksMask":"%s","roomCode":"P%d"}
                """.formatted(1 + (i % 3) * 2, mask, i));
        }
        mvc.perform(post("/api/v1/admin/term-plans/"+term+"/drafts")
            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
            .contentType(MediaType.APPLICATION_JSON).content("""
                {"drafts":[{"itemIds":["%s"],"code":"CAL-1","capacity":30,"slots":[%s]}]}
                """.formatted(item,slots))).andExpect(status().isCreated());
        var section = catalog.listSectionsByTermAuthoritative(term).getFirst();
        assertThat(section.schedules()).hasSize(21);
        var nextWeek = new ScheduleSlotRequest((short)1,(short)1,(short)3,"01"+"0".repeat(18),"P0");
        plans.schedule(term,List.of(new TermPlanController.Draft(List.of(item),"CAL-2",null,30,List.of(nextWeek))));
        var firstWeek = new ScheduleSlotRequest((short)1,(short)3,(short)1,"1"+"0".repeat(19),"P0");
        assertThatThrownBy(() -> plans.schedule(term,List.of(
            new TermPlanController.Draft(List.of(item),"CAL-3",null,30,List.of(firstWeek)))))
            .hasMessageContaining("CAL-1");
    }

    @Test
    void termPlanSchedulesAndPublishesOnlyForSelectedAudiences() throws Exception {
        var term = catalog.createTerm(new CreateAcademicTermRequest("HK-PLAN","Kỳ mới",
            LocalDate.of(2026,9,1), LocalDate.of(2027,1,1))).id();
        var course = catalog.createCourse(new CreateCourseRequest("SHARED","Giải tích",3,"CB")).id();
        var ct = planItem("CT-NEW","CT11",2026,course);
        var at = planItem("AT-NEW","AT25",2026,course);
        var old = planItem("CT-OLD","CT10",2025,course);
        String path = "/api/v1/admin/term-plans/" + term;
        var admin = jwt().authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"));
        mvc.perform(get(path).with(jwt().authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());
        mvc.perform(post(path+"/courses").with(admin).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"itemIds":["%s","%s","%s"]}
                """.formatted(ct,at,old))).andExpect(status().isNoContent());
        plans.add(term,List.of(ct));
        assertThat(plans.read(term).items().stream().filter(TermPlanService.Item::planned)).hasSize(3);
        var slots = List.of(new ScheduleSlotRequest((short)1,(short)1,(short)3,"1".repeat(20),"A1"));
        var draft = new TermPlanController.Draft(List.of(ct,at),"SH-01",null,45,slots);
        var other = new TermPlanController.Draft(List.of(at),"SH-02",null,50,slots);
        assertThatThrownBy(() -> plans.schedule(term,List.of(draft,other))).hasMessageContaining("SH-01");
        assertThat(catalog.listSectionsByTermAuthoritative(term)).isEmpty();
        when(identities.createUser(any())).thenReturn("sub-planned");
        accounts.createStudent(new CreateStudentRequest("SV-PLAN","Sinh viên CT","plan@example.org","CT11","CT",
            "CT-NEW",BigDecimal.ZERO,false,"TempPass1",2026));
        var student = jwt().jwt(j -> j.subject("sub-planned")).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"));
        String eligible = "/api/v1/students/me/eligible-sections?termId=" + term;
        mvc.perform(post(path+"/drafts").with(admin).contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"drafts":[{"itemIds":["%s","%s"],"code":"SH-01","capacity":45,"slots":[
                  {"dayOfWeek":1,"startPeriod":1,"periodCount":3,"weeksMask":"11111111111111111111","roomCode":"A1"}
                ]}]}
                """.formatted(ct,at))).andExpect(status().isCreated());
        var id = catalog.listSectionsByTermAuthoritative(term).getFirst().id();
        mvc.perform(get(eligible).with(student)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        var section = catalog.getSectionByIdAuthoritative(id);
        assertThat(section.allowedFaculties()).containsExactlyInAnyOrder("CT","AT");
        assertThat(section.allowedCohorts()).containsExactlyInAnyOrder("CT11","AT25");
        assertThat(section.status()).isEqualTo("DRAFT");
        var items = plans.read(term).items();
        assertThat(items).filteredOn(i -> i.sectionIds().contains(id)).extracting(TermPlanService.Item::id)
            .containsExactlyInAnyOrder(ct,at);
        assertThatThrownBy(() -> plans.publish(term,List.of(id,9999999L))).isInstanceOf(AcademicConflict.class);
        assertThatThrownBy(() -> plans.finalizeTerm(term)).isInstanceOf(AcademicConflict.class);
        mvc.perform(post(path+"/publish").with(admin).contentType(MediaType.APPLICATION_JSON)
            .content("{\"sectionIds\":["+id+"]}")).andExpect(status().isNoContent());
        mvc.perform(get(eligible).with(student)).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].sectionId").value(id.intValue()))
            .andExpect(jsonPath("$[0].action").value("REGISTER"));
        assertThatThrownBy(() -> plans.finalizeTerm(term)).hasMessageContaining("CT10");
        plans.remove(term,old);
        assertThatThrownBy(() -> plans.schedule(term,List.of(
            new TermPlanController.Draft(List.of(old),"OLD",null,25,slots)))).isInstanceOf(AcademicConflict.class);
        mvc.perform(post(path+"/finalize").with(admin)).andExpect(status().isNoContent());
        assertThat(catalog.getTermByIdAuthoritative(term).status()).isEqualTo("SECTION_FINALIZED");
        catalog.transitionTermStatus(term,new TransitionAcademicTermStatusRequest("REGISTRATION_OPEN"));
        assertThatThrownBy(() -> plans.remove(term,ct)).isInstanceOf(AcademicConflict.class);
        catalog.transitionTermStatus(term,new TransitionAcademicTermStatusRequest("REGISTRATION_CLOSED"));
        mvc.perform(get(path).with(admin)).andExpect(status().isOk()).andExpect(jsonPath("$.items").isArray());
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
