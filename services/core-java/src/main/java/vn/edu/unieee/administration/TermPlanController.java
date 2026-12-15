package vn.edu.unieee.administration;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import vn.edu.unieee.catalog.dto.ScheduleSlotRequest;

@RestController
@RequestMapping("/api/v1/admin/term-plans/{termId}")
@PreAuthorize("hasRole('ACADEMIC_ADMIN')")
@RequiredArgsConstructor
public class TermPlanController {
    private final TermPlanService service;

    public record Items(@NotNull @Size(min=1, max=200) List<@NotNull UUID> itemIds) {}
    public record Draft(@NotNull @Size(min=1, max=200) List<@NotNull UUID> itemIds,
                        @NotBlank @Size(max=64) String code,
                        UUID lecturerId, @NotNull @Min(1) Integer capacity,
                        @NotNull @Size(min=1, max=20 * 7 * 16) List<@NotNull @Valid ScheduleSlotRequest> slots,
                        Long sectionId) {
        public Draft(List<UUID> itemIds, String code, UUID lecturerId, Integer capacity, List<ScheduleSlotRequest> slots) {
            this(itemIds, code, lecturerId, capacity, slots, null);
        }
    }
    public record Drafts(@NotNull @Size(min=1, max=100) List<@NotNull @Valid Draft> drafts) {}
    public record Publish(@NotNull @Size(min=1, max=100) List<@NotNull Long> sectionIds) {}

    @GetMapping
    public TermPlanService.Plan read(@PathVariable UUID termId) {
        return service.read(termId);
    }

    @PostMapping("/courses")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@PathVariable UUID termId, @Valid @RequestBody Items body) {
        service.add(termId, body.itemIds());
    }

    @DeleteMapping("/courses/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID termId, @PathVariable UUID itemId) {
        service.remove(termId, itemId);
    }

    @PostMapping("/drafts")
    @ResponseStatus(HttpStatus.CREATED)
    public List<Long> schedule(@PathVariable UUID termId, @Valid @RequestBody Drafts body) {
        return service.schedule(termId, body.drafts());
    }

    @DeleteMapping("/drafts/{sectionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archiveDraft(@PathVariable UUID termId, @PathVariable Long sectionId) {
        service.archiveDraft(termId, sectionId);
    }

    @PostMapping("/publish")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void publish(@PathVariable UUID termId, @Valid @RequestBody Publish body) {
        service.publish(termId, body.sectionIds());
    }

    @PostMapping("/finalize")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void finalizeTerm(@PathVariable UUID termId) {
        service.finalizeTerm(termId);
    }
}
