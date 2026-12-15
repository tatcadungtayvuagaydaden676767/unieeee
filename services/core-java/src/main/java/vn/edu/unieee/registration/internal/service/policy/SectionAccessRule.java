package vn.edu.unieee.registration.internal.service.policy;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.unieee.account.AccountFacade;
import vn.edu.unieee.account.dto.StudentCourseResultResponse;
import vn.edu.unieee.registration.internal.domain.policy.EnrollmentPolicy;
import vn.edu.unieee.registration.internal.domain.policy.PolicyRuleCode;
import vn.edu.unieee.registration.internal.domain.window.WindowEnrollmentAction;
import vn.edu.unieee.registration.internal.domain.window.WindowStatus;
import vn.edu.unieee.registration.internal.repository.EnrollmentPolicyRepository;
import vn.edu.unieee.registration.internal.repository.RegistrationWindowRepository;

@Component
@RequiredArgsConstructor
public class SectionAccessRule implements EnrollmentRule {
    private final JdbcTemplate jdbc;
    private final AccountFacade accounts;
    private final EnrollmentPolicyRepository policies;
    private final RegistrationWindowRepository windows;
    private final RetakeImproveRule attempts;

    @Override public int order() { return 15; }
    @Override public PolicyRuleCode ruleCode() { return PolicyRuleCode.SECTION_ACCESS; }

    @Override
    public PolicyRuleOutcome evaluate(EnrollmentPolicy policy, PolicyEvaluationContext context) {
        if (context.action() == WindowEnrollmentAction.DROP) return PolicyRuleOutcome.pass(ruleCode());
        boolean repeat = context.action() != WindowEnrollmentAction.REGISTER;
        Boolean allowed = jdbc.queryForObject("""
            SELECT EXISTS (SELECT 1 FROM registration.student_section_access
                WHERE student_id = ? AND term_id = ? AND section_id = ? AND (NOT repeat_only OR ?))
            """, Boolean.class, context.student().id(), context.termId(), context.candidateSection().id(), repeat);
        return Boolean.TRUE.equals(allowed) ? PolicyRuleOutcome.pass(ruleCode())
            : PolicyRuleOutcome.fail(ruleCode(), "SECTION_NOT_ELIGIBLE",
                "Lớp ngoài chương trình đào tạo, khoa hoặc khóa được phép.");
    }

    public record EligibleSection(long sectionId, WindowEnrollmentAction action) {}

    @Transactional(readOnly = true)
    public List<EligibleSection> eligibleSections(UUID termId) {
        var student = accounts.getMyStudentProfile();
        var history = accounts.listStudentCourseResults(student.id()).stream()
            .sorted(Comparator.comparingInt(StudentCourseResultResponse::attemptNumber))
            .collect(Collectors.groupingBy(StudentCourseResultResponse::courseId));
        var policy = policies.findByTermIdAndActiveTrue(termId).orElse(null);
        var active = windows.findByTermIdAndStatusOrderByStartAtAsc(termId, WindowStatus.ACTIVE);
        Instant now = Instant.now();
        record Candidate(long sectionId, UUID courseId, boolean repeatOnly) {}
        var candidates = jdbc.query("""
            SELECT sec.id, sec.course_id, bool_and(a.repeat_only)
            FROM registration.student_section_access a
            JOIN catalog.course_sections sec ON sec.id = a.section_id
            WHERE a.student_id = ? AND a.term_id = ? AND sec.status NOT IN ('DRAFT', 'CANCELLED', 'CLOSED')
            GROUP BY sec.id
            """, (rs, row) -> new Candidate(rs.getLong(1), rs.getObject(2, UUID.class), rs.getBoolean(3)),
            student.id(), termId);
        var result = new java.util.ArrayList<EligibleSection>();
        for (Candidate candidate : candidates) {
            var grades = history.getOrDefault(candidate.courseId(), List.of());
            var action = grades.isEmpty() ? WindowEnrollmentAction.REGISTER
                : grades.stream().anyMatch(StudentCourseResultResponse::passed)
                    ? WindowEnrollmentAction.IMPROVE : WindowEnrollmentAction.RETAKE;
            if (candidate.repeatOnly() && action == WindowEnrollmentAction.REGISTER) continue;
            if (!attempts.evaluateAttempts(policy, action, grades).passed()) continue;
            if (!active.isEmpty() && active.stream().noneMatch(window ->
                window.isEligible(student.cohortCode(), student.facultyCode(), action, now))) continue;
            result.add(new EligibleSection(candidate.sectionId(), action));
        }
        return result;
    }
}
