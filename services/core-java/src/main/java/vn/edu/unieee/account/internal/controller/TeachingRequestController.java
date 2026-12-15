package vn.edu.unieee.account.internal.controller;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.unieee.account.internal.service.lecturer.TeachingRequestService;
import vn.edu.unieee.account.internal.service.lecturer.TeachingRequestService.Application;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class TeachingRequestController {
    private final TeachingRequestService requests;

    @GetMapping("/lecturers/me/teaching-requests")
    @PreAuthorize("hasRole('LECTURER')")
    public List<Application> mine(@RequestParam UUID termId) {
        return requests.mine(termId);
    }

    @PostMapping("/lecturers/me/teaching-requests/sections/{sectionId}")
    @PreAuthorize("hasRole('LECTURER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void apply(@PathVariable long sectionId) {
        requests.apply(sectionId);
    }

    @PostMapping("/lecturers/me/teaching-requests/{id}/withdraw")
    @PreAuthorize("hasRole('LECTURER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void withdraw(@PathVariable UUID id) {
        requests.withdraw(id);
    }

    @GetMapping("/admin/teaching-requests")
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    public List<Application> pending(@RequestParam UUID termId) {
        return requests.pending(termId);
    }

    @PostMapping("/admin/teaching-requests/{id}/approve")
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void approve(@PathVariable UUID id) {
        requests.approve(id);
    }

    @PostMapping("/admin/teaching-requests/{id}/reject")
    @PreAuthorize("hasRole('ACADEMIC_ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reject(@PathVariable UUID id) {
        requests.reject(id);
    }
}
