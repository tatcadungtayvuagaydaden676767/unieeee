package vn.edu.unieee.registration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.ApplicationModuleTest.BootstrapMode;
import org.springframework.modulith.test.AssertablePublishedEvents;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.postgresql.PostgreSQLContainer;
import vn.edu.unieee.account.AccountFacade;
import vn.edu.unieee.account.dto.CreateLecturerRequest;
import vn.edu.unieee.account.dto.CreateStudentRequest;
import vn.edu.unieee.account.dto.RecordStudentCourseResultRequest;
import vn.edu.unieee.catalog.CatalogFacade;
import vn.edu.unieee.catalog.dto.AddCoursePrerequisiteRequest;
import vn.edu.unieee.catalog.dto.CreateAcademicTermRequest;
import vn.edu.unieee.catalog.dto.CreateCourseRequest;
import vn.edu.unieee.catalog.dto.CreateCourseSectionRequest;
import vn.edu.unieee.catalog.dto.AddCurriculumCourseRequest;
import vn.edu.unieee.catalog.dto.CreateCurriculumRequest;
import vn.edu.unieee.catalog.dto.CreateMajorRequest;
import vn.edu.unieee.catalog.dto.ScheduleSlotRequest;
import vn.edu.unieee.catalog.dto.TransitionAcademicTermStatusRequest;
import vn.edu.unieee.registration.dto.CreateEnrollmentPolicyRequest;
import vn.edu.unieee.registration.event.PolicySnapshotExportedEvent;
import vn.edu.unieee.registration.event.RegistrationWindowStatusChangedEvent;
import vn.edu.unieee.registration.event.WishSurveyClosedEvent;
import vn.edu.unieee.support.SharedPostgresContainer;

@ApplicationModuleTest(mode = BootstrapMode.ALL_DEPENDENCIES)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RegistrationPhase5IntegrationTest {

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = SharedPostgresContainer.INSTANCE;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CatalogFacade catalogFacade;

    @Autowired
    private AccountFacade accountFacade;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void wishSurveyWindowsAndMultiUniversityPolicyEngineEndToEnd(AssertablePublishedEvents events) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String facultyCode = "CT";
        var faculty = catalogFacade.listFaculties().stream().filter(f -> f.code().equals(facultyCode)).findFirst().orElseThrow();
        var major = catalogFacade.createMajor(new CreateMajorRequest(faculty.id(), "SE-" + suffix, "Software Engineering", 132));

        var term = catalogFacade.createTerm(new CreateAcademicTermRequest(
            "P5-" + suffix,
            "Phase 5 Term " + suffix,
            LocalDate.of(2026, 9, 1),
            LocalDate.of(2026, 12, 31)
        ));
        catalogFacade.transitionTermStatus(term.id(), new TransitionAcademicTermStatusRequest("SURVEY_OPEN"));

        var prereqCourse = catalogFacade.createCourse(new CreateCourseRequest("PRQ-" + suffix, "Intro Programming", 3, "CT"));
        var mainCourse = catalogFacade.createCourse(new CreateCourseRequest("DAT-" + suffix, "Data Structures", 4, "CT"));
        var curriculum = catalogFacade.createCurriculum(new CreateCurriculumRequest(major.id(), "CT11", "CT11", 2026));
        catalogFacade.addCourseToCurriculum(curriculum.id(), new AddCurriculumCourseRequest(mainCourse.id(), (short) 1, true));
        catalogFacade.addPrerequisite(mainCourse.id(), new AddCoursePrerequisiteRequest(prereqCourse.id(), "PREREQUISITE", "D"));

        var lecturer = accountFacade.createLecturer(new CreateLecturerRequest(
            "GV-" + suffix, "Dr Policy", "gv-" + suffix + "@unieee.edu.vn", "CT", "PhD", "Password123!"
        ));
        var studentCT11 = accountFacade.createStudent(new CreateStudentRequest(
            "SV1-" + suffix, "Nguyen CT11", "sv1-" + suffix + "@unieee.edu.vn",
            "CT11", facultyCode, "SE-" + suffix, new BigDecimal("200000"), false, "Password123!", 2026
        ));
        var studentCT12 = accountFacade.createStudent(new CreateStudentRequest(
            "SV2-" + suffix, "Le CT12", "sv2-" + suffix + "@unieee.edu.vn",
            "CT12", facultyCode, "SE-" + suffix, BigDecimal.ZERO, false, "Password123!", 2027
        ));

        String allWeeks = "1".repeat(20);
        var sectionMain = catalogFacade.createSection(new CreateCourseSectionRequest(
            term.id(), mainCourse.id(), lecturer.id(), "DAT-01-" + suffix, 1, 2,
            List.of(new ScheduleSlotRequest((short) 2, (short) 1, (short) 2, allWeeks, "C2-101")),
            List.of("CT", "AT"), List.of("CT11", "AT25")
        ));

        Jwt adminToken = adminJwt();
        Jwt k68Token = studentJwt(studentCT11.keycloakSub(), studentCT11.studentCode(), studentCT11.id());
        Jwt k69Token = studentJwt(studentCT12.keycloakSub(), studentCT12.studentCode(), studentCT12.id());

        catalogFacade.publishSection(sectionMain.id());
        var admin = jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"));
        var younger = jwt().jwt(k69Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"));
        String eligible = "/api/v1/students/me/eligible-sections?termId=" + term.id();
        String exceptions = "/api/v1/admin/sections/" + sectionMain.id() + "/exceptions";
        String body = """
            {"studentCode":"%s","reason":"Được phép học bổ sung"}
            """.formatted(studentCT12.studentCode());
        mockMvc.perform(get(eligible).with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].action").value("REGISTER"));
        mockMvc.perform(get(eligible).with(younger)).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(put(exceptions).with(younger).contentType(APPLICATION_JSON).content(body))
            .andExpect(status().isForbidden());
        mockMvc.perform(put(exceptions).with(admin).contentType(APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.studentId").value(studentCT12.id().toString()));
        mockMvc.perform(get(eligible).with(younger)).andExpect(jsonPath("$[0].sectionId").value(sectionMain.id()));
        mockMvc.perform(delete(exceptions + "/" + studentCT12.id()).with(admin)).andExpect(status().isNoContent());
        mockMvc.perform(get(eligible).with(younger)).andExpect(jsonPath("$").isEmpty());

        // RBAC check: student cannot hit admin survey/window/policy routes
        mockMvc.perform(get("/api/v1/admin/surveys").param("termId", term.id().toString())
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/windows").param("termId", term.id().toString())
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/policies").param("termId", term.id().toString())
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isForbidden());

        // 1. Wish Survey flow (must NEVER reserve seats)
        Instant now = Instant.now();
        MvcResult campaignRes = mockMvc.perform(post("/api/v1/admin/surveys")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "title": "Pre-reg Wish Survey %s",
                      "description": "Demand forecast for CT11",
                      "allowedCohorts": ["CT11"],
                      "openAt": "%s",
                      "closeAt": "%s"
                    }
                    """.formatted(term.id(), suffix, now.minusSeconds(3600), now.plusSeconds(7200))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("DRAFT"))
            .andReturn();
        String campaignId = JsonPath.read(campaignRes.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/v1/admin/surveys").param("termId", term.id().toString())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/v1/admin/surveys/{campaignId}", campaignId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(campaignId));

        mockMvc.perform(post("/api/v1/admin/surveys/{campaignId}/open", campaignId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("OPEN"));

        mockMvc.perform(get("/api/v1/surveys").param("termId", term.id().toString())
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        // Out-of-cohort student sees 0 campaigns and is rejected on submit
        mockMvc.perform(get("/api/v1/surveys").param("termId", term.id().toString())
                .with(jwt().jwt(k69Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(put("/api/v1/surveys/{campaignId}/my-wishes", campaignId)
                .with(jwt().jwt(k69Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {"wishes": [{"courseId": "%s", "priority": 1}]}
                    """.formatted(mainCourse.id())))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.errorCode").value("SURVEY_COHORT_NOT_ELIGIBLE"));

        // Eligible student submits and updates wishes -> seats must remain 0
        mockMvc.perform(put("/api/v1/surveys/{campaignId}/my-wishes", campaignId)
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "wishes": [
                        {"courseId": "%s", "priority": 1, "note": "Primary"},
                        {"courseId": "%s", "priority": 2, "note": "Backup"}
                      ]
                    }
                    """.formatted(mainCourse.id(), prereqCourse.id())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reservesSeats").value(false))
            .andExpect(jsonPath("$.totalDesiredCredits").value(7));

        mockMvc.perform(put("/api/v1/surveys/{campaignId}/my-wishes", campaignId)
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {"wishes": [{"courseId": "%s", "priority": 1, "note": "Updated single"}]}
                    """.formatted(mainCourse.id())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.entries.length()").value(1))
            .andExpect(jsonPath("$.totalDesiredCredits").value(4));

        assertThat(catalogFacade.getSectionById(sectionMain.id()).enrolledCount()).isZero();

        mockMvc.perform(get("/api/v1/surveys/{campaignId}/my-wishes", campaignId)
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.entries.length()").value(1));

        mockMvc.perform(get("/api/v1/admin/surveys/{campaignId}/report", campaignId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalParticipatingStudents").value(1))
            .andExpect(jsonPath("$.courses[0].wishCount").value(1))
            .andExpect(jsonPath("$.courses[0].totalPlannedCapacity").value(2))
            .andExpect(jsonPath("$.courses[0].capacityGap").value(-1));

        mockMvc.perform(post("/api/v1/admin/surveys/{campaignId}/close", campaignId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CLOSED"));
        assertThat(events.eventOfTypeWasPublished(WishSurveyClosedEvent.class)).isTrue();

        mockMvc.perform(put("/api/v1/surveys/{campaignId}/my-wishes", campaignId)
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {"wishes": [{"courseId": "%s", "priority": 1}]}
                    """.formatted(mainCourse.id())))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.errorCode").value("SURVEY_CAMPAIGN_CLOSED"));

        // 2. Registration Window lifecycle
        MvcResult winRes = mockMvc.perform(post("/api/v1/admin/windows")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "name": "Wave 1 CT11",
                      "allowedCohorts": ["CT11"],
                      "allowedFaculties": ["%s"],
                      "allowedActions": ["REGISTER", "DROP"],
                      "startAt": "%s",
                      "endAt": "%s"
                    }
                    """.formatted(term.id(), facultyCode, now.minusSeconds(1800), now.plusSeconds(7200))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("SCHEDULED"))
            .andReturn();
        String windowId = JsonPath.read(winRes.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/v1/admin/windows").param("termId", term.id().toString())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/v1/admin/windows/{windowId}", windowId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value(windowId));

        mockMvc.perform(put("/api/v1/admin/windows/{windowId}", windowId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "name": "Wave 1 CT11 Updated",
                      "allowedCohorts": ["CT11"],
                      "allowedFaculties": ["%s"],
                      "allowedActions": ["REGISTER", "DROP"],
                      "startAt": "%s",
                      "endAt": "%s"
                    }
                    """.formatted(facultyCode, now.minusSeconds(1800), now.plusSeconds(7200))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Wave 1 CT11 Updated"));

        mockMvc.perform(post("/api/v1/admin/windows/{windowId}/activate", windowId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACTIVE"));
        assertThat(events.eventOfTypeWasPublished(RegistrationWindowStatusChangedEvent.class)).isTrue();

        mockMvc.perform(post("/api/v1/admin/windows/check-eligibility")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "cohortCode": "CT11",
                      "facultyCode": "%s",
                      "action": "REGISTER"
                    }
                    """.formatted(term.id(), facultyCode)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.eligible").value(true))
            .andExpect(jsonPath("$.matchedWindowId").value(windowId));

        mockMvc.perform(post("/api/v1/admin/windows/check-eligibility")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "cohortCode": "CT12",
                      "facultyCode": "%s",
                      "action": "REGISTER"
                    }
                    """.formatted(term.id(), facultyCode)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.eligible").value(false))
            .andExpect(jsonPath("$.reasonCode").value("WINDOW_COHORT_NOT_ALLOWED"));

        // 3. Policy CRUD, switching active policy, simulation, and snapshot export
        MvcResult p1Res = mockMvc.perform(post("/api/v1/admin/policies")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "policyCode": "UNI-STRICT",
                      "name": "Strict University Rule",
                      "minCredits": 10,
                      "maxCredits": 20,
                      "enforceCreditLimit": true,
                      "blockOnTuitionDebt": true,
                      "maxAllowedDebt": 0.00,
                      "enforcePrerequisite": true,
                      "minPassingGrade": "D",
                      "allowConcurrentForRetake": false,
                      "allowImprovePassedCourse": false,
                      "maxGradeToImprove": "D",
                      "maxImproveAttempts": 0,
                      "countRetakeInCreditLimit": true,
                      "strictNoOverlap": true,
                      "allowBufferGapPeriods": 0,
                      "extendedRules": {}
                    }
                    """.formatted(term.id())))
            .andExpect(status().isCreated())
            .andReturn();
        String policy1Id = JsonPath.read(p1Res.getResponse().getContentAsString(), "$.id");

        MvcResult p2Res = mockMvc.perform(post("/api/v1/admin/policies")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "policyCode": "UNI-FLEX",
                      "name": "Flexible University Rule",
                      "minCredits": 8,
                      "maxCredits": 24,
                      "gpaBonusThreshold": 3.20,
                      "maxCreditsWithBonus": 28,
                      "enforceCreditLimit": true,
                      "blockOnTuitionDebt": true,
                      "maxAllowedDebt": 500000.00,
                      "enforcePrerequisite": true,
                      "minPassingGrade": "D",
                      "allowConcurrentForRetake": true,
                      "allowImprovePassedCourse": true,
                      "maxGradeToImprove": "C",
                      "maxImproveAttempts": 2,
                      "countRetakeInCreditLimit": false,
                      "strictNoOverlap": true,
                      "allowBufferGapPeriods": 0,
                      "extendedRules": {"universityType": "FLEX"}
                    }
                    """.formatted(term.id())))
            .andExpect(status().isCreated())
            .andReturn();
        String policy2Id = JsonPath.read(p2Res.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/v1/admin/policies").param("termId", term.id().toString())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(get("/api/v1/admin/policies/{policyId}", policy1Id)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.policyCode").value("UNI-STRICT"));

        mockMvc.perform(put("/api/v1/admin/policies/{policyId}", policy1Id)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "name": "Strict University Rule Edited",
                      "minCredits": 10,
                      "maxCredits": 20,
                      "enforceCreditLimit": true,
                      "blockOnTuitionDebt": true,
                      "maxAllowedDebt": 0.00,
                      "enforcePrerequisite": true,
                      "minPassingGrade": "D",
                      "allowConcurrentForRetake": false,
                      "allowImprovePassedCourse": false,
                      "maxGradeToImprove": "D",
                      "maxImproveAttempts": 0,
                      "countRetakeInCreditLimit": true,
                      "strictNoOverlap": true,
                      "allowBufferGapPeriods": 0,
                      "extendedRules": {}
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Strict University Rule Edited"));

        mockMvc.perform(post("/api/v1/admin/policies/{policyId}/activate", policy1Id)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(true));

        // Simulation under strict policy before student passes prerequisite -> blocked by debt & prerequisite
        mockMvc.perform(post("/api/v1/admin/policies/simulate")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "studentId": "%s",
                      "candidateSectionId": %d,
                      "action": "REGISTER",
                      "failFast": false
                    }
                    """.formatted(term.id(), studentCT11.id(), sectionMain.id())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.allowed").value(false))
            .andExpect(jsonPath("$.violations[0].reasonCode").value("TUITION_DEBT_EXCEEDED"))
            .andExpect(jsonPath("$.violations[1].reasonCode").value("MISSING_PREREQUISITE"));

        // Switch active policy to UNI-FLEX (tests uq_enrollment_policies_active_term ordering!)
        mockMvc.perform(post("/api/v1/admin/policies/{policyId}/activate", policy2Id)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(true))
            .andExpect(jsonPath("$.policyCode").value("UNI-FLEX"));

        // Student can query active policy for term
        mockMvc.perform(get("/api/v1/policies/terms/{termId}/active", term.id())
                .with(jwt().jwt(k68Token).authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.policyCode").value("UNI-FLEX"));

        // Record prerequisite pass with high grade (B+ -> GPA 3.50 >= 3.20 bonus threshold) -> simulation now ALLOWS!
        accountFacade.recordCourseResult(
            studentCT11.id(),
            new RecordStudentCourseResultRequest(prereqCourse.id(), term.id(), new BigDecimal("8.2"), "B+")
        );
        mockMvc.perform(post("/api/v1/admin/policies/simulate")
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN")))
                .contentType(APPLICATION_JSON)
                .content("""
                    {
                      "termId": "%s",
                      "studentId": "%s",
                      "candidateSectionId": %d,
                      "action": "REGISTER",
                      "failFast": false
                    }
                    """.formatted(term.id(), studentCT11.id(), sectionMain.id())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.allowed").value(true))
            .andExpect(jsonPath("$.effectiveMaxCredits").value(28));

        // Export Policy Snapshot v1 & v2
        mockMvc.perform(post("/api/v1/admin/policies/terms/{termId}/export-snapshot", term.id())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.snapshotVersion").value(1))
            .andExpect(jsonPath("$.payload.policyCode").value("UNI-FLEX"));
        assertThat(events.eventOfTypeWasPublished(PolicySnapshotExportedEvent.class)).isTrue();

        mockMvc.perform(post("/api/v1/admin/policies/terms/{termId}/export-snapshot", term.id())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.snapshotVersion").value(2));

        mockMvc.perform(get("/api/v1/admin/policies/terms/{termId}/snapshot", term.id())
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.snapshotVersion").value(2));

        // Pause and close window
        mockMvc.perform(post("/api/v1/admin/windows/{windowId}/pause", windowId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PAUSED"));
        mockMvc.perform(post("/api/v1/admin/windows/{windowId}/close", windowId)
                .with(jwt().jwt(adminToken).authorities(new SimpleGrantedAuthority("ROLE_ACADEMIC_ADMIN"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CLOSED"));
    }

    @Test
    void sharedSectionRespectsFacultyAndPriorAttempts(
        @Autowired RegistrationFacade registration, @Autowired JdbcTemplate jdbc
    ) throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        var term = catalogFacade.createTerm(new CreateAcademicTermRequest("SH-" + suffix, "Shared",
            LocalDate.of(2026, 9, 1), LocalDate.of(2026, 12, 31)));
        var policy = registration.createEnrollmentPolicy(new CreateEnrollmentPolicyRequest(
            term.id(), "REPEAT", "Repeat", 0, 24, null, null, true, false, BigDecimal.ZERO,
            false, "D", false, true, "C", 1, true, true, (short) 0, Map.of()));
        registration.activateEnrollmentPolicy(policy.id());
        var course = catalogFacade.createCourse(new CreateCourseRequest("SH-" + suffix, "Shared", 3, "CB"));
        var section = catalogFacade.createSection(new CreateCourseSectionRequest(
            term.id(), course.id(), null, "SH-" + suffix, 0, 40,
            List.of(new ScheduleSlotRequest((short) 2, (short) 1, (short) 2, "1".repeat(20), "SH-" + suffix)),
            List.of("CT", "AT"), List.of("CT11", "AT25")));
        catalogFacade.publishSection(section.id());
        var detail = catalogFacade.getSectionById(section.id());
        assertThat(detail.allowedFaculties()).containsExactly("CT", "AT");
        assertThat(detail.allowedCohorts()).containsExactly("CT11", "AT25");
        String eligible = "/api/v1/students/me/eligible-sections?termId=" + term.id();
        for (String code : List.of("CT11", "AT25", "DT10", "CT10", "CT12")) {
            var faculty = catalogFacade.listFaculties().stream()
                .filter(f -> code.startsWith(f.code())).findFirst().orElseThrow();
            var major = catalogFacade.createMajor(new CreateMajorRequest(faculty.id(), code + suffix, "Major", 120));
            int year = code.equals("CT10") ? 2025 : code.equals("CT12") ? 2027 : 2026;
            var curriculum = catalogFacade.createCurriculum(new CreateCurriculumRequest(major.id(), code, code, year));
            catalogFacade.addCourseToCurriculum(curriculum.id(), new AddCurriculumCourseRequest(course.id(), (short) 1, false));
            var student = accountFacade.createStudent(new CreateStudentRequest(code + suffix, code, code + suffix + "@test.edu",
                code, faculty.code(), major.code(), BigDecimal.ZERO, false, "Password123!", year));
            var auth = jwt().jwt(studentJwt(student.keycloakSub(), student.studentCode(), student.id()))
                .authorities(new SimpleGrantedAuthority("ROLE_STUDENT"));
            if (code.equals("CT11") || code.equals("AT25")) {
                mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$[0].action").value("REGISTER"));
                continue;
            }
            mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$").isEmpty());
            assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO registration.enrollments(id, term_id, student_id, section_id, course_id, action_type, status)
                VALUES (gen_random_uuid(), ?, ?, ?, ?, 'REGISTER', 'CONFIRMED')
                """, term.id(), student.id(), section.id(), course.id()))
                .isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("Section outside");
            accountFacade.recordCourseResult(student.id(),
                new RecordStudentCourseResultRequest(course.id(), term.id(), BigDecimal.ZERO, "F"));
            if (!code.equals("CT10")) {
                mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$").isEmpty());
                continue;
            }
            mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$[0].action").value("RETAKE"));
            accountFacade.recordCourseResult(student.id(),
                new RecordStudentCourseResultRequest(course.id(), term.id(), new BigDecimal("5"), "D"));
            mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$[0].action").value("IMPROVE"));
            accountFacade.recordCourseResult(student.id(),
                new RecordStudentCourseResultRequest(course.id(), term.id(), new BigDecimal("6"), "C"));
            mockMvc.perform(get(eligible).with(auth)).andExpect(jsonPath("$").isEmpty());
        }
    }

    private static Jwt adminJwt() {
        return Jwt.withTokenValue("mock-admin")
            .header("alg", "RS256")
            .subject("sub-admin")
            .claim("preferred_username", "admin01")
            .claim("realm_access", Map.of("roles", List.of("ACADEMIC_ADMIN")))
            .issuedAt(Instant.now())
            .expiresAt(Instant.now().plusSeconds(300))
            .build();
    }

    private static Jwt studentJwt(String sub, String code, UUID studentId) {
        return Jwt.withTokenValue("mock-" + code)
            .header("alg", "RS256")
            .subject(sub)
            .claim("preferred_username", code)
            .claim("student_id", studentId.toString())
            .claim("realm_access", Map.of("roles", List.of("STUDENT")))
            .issuedAt(Instant.now())
            .expiresAt(Instant.now().plusSeconds(300))
            .build();
    }
}
