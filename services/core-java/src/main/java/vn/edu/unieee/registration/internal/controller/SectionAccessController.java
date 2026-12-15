package vn.edu.unieee.registration.internal.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.unieee.account.AccountFacade;
import vn.edu.unieee.catalog.CatalogFacade;
import vn.edu.unieee.common.security.SecurityContextHelper;
import vn.edu.unieee.registration.internal.service.policy.SectionAccessRule;
import vn.edu.unieee.registration.internal.service.policy.SectionAccessRule.EligibleSection;

@RestController
@RequiredArgsConstructor
public class SectionAccessController {
    private static final String EXCEPTIONS = "/api/v1/admin/sections/{sectionId}/exceptions";
    private final SectionAccessRule access;
    private final JdbcTemplate jdbc;
    private final CatalogFacade catalog;
    private final AccountFacade accounts;

    public record GrantRequest(@NotBlank @Size(max = 32) String studentCode,
                               @NotBlank @Size(max = 500) String reason) {}
    public record Grant(UUID studentId, String studentCode, String fullName, String reason) {}

    @GetMapping("/api/v1/students/me/eligible-sections")
    @PreAuthorize("hasRole('STUDENT')")
    public List<EligibleSection> eligible(@RequestParam UUID termId) {
        return access.eligibleSections(termId);
    }

    @GetMapping(EXCEPTIONS)
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    public List<Grant> grants(@PathVariable long sectionId) {
        catalog.getSectionByIdAuthoritative(sectionId);
        return jdbc.query("""
            SELECT s.id, s.student_code, s.full_name, e.reason FROM registration.section_exceptions e
            JOIN account.students s ON s.id = e.student_id AND s.deleted_at IS NULL
            WHERE e.section_id = ? ORDER BY s.student_code
            """, (rs, row) -> new Grant(rs.getObject(1, UUID.class), rs.getString(2),
                rs.getString(3), rs.getString(4)), sectionId);
    }

    @PutMapping(EXCEPTIONS)
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    @Transactional
    public Grant grant(@PathVariable long sectionId, @Valid @RequestBody GrantRequest request) {
        catalog.getSectionByIdAuthoritative(sectionId);
        var student = accounts.getStudentByCode(request.studentCode().trim());
        String reason = request.reason().trim();
        jdbc.update("""
            INSERT INTO registration.section_exceptions(section_id, student_id, reason, granted_by)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (section_id, student_id) DO UPDATE
            SET reason = excluded.reason, granted_by = excluded.granted_by, granted_at = now()
            """, sectionId, student.id(), reason, SecurityContextHelper.getCurrentUser().subject());
        return new Grant(student.id(), student.studentCode(), student.fullName(), reason);
    }

    @DeleteMapping(EXCEPTIONS + "/{studentId}")
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@PathVariable long sectionId, @PathVariable UUID studentId) {
        jdbc.update("DELETE FROM registration.section_exceptions WHERE section_id = ? AND student_id = ?",
            sectionId, studentId);
    }
}
