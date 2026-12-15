package vn.edu.unieee.administration;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/records")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ACADEMIC_ADMIN')")
public class RecordsController {
    public enum Action { ARCHIVE, RESTORE, PURGE }
    public record Item(String id, String code, String label, Instant deletedAt, boolean protectedRecord) {}
    public record Change(@NotNull Action action, @NotNull @Size(min = 1, max = 50) List<@NotBlank String> ids) {}
    public record Result(String id, String error) {}

    private final RecordsService service;

    @GetMapping("/{type}")
    public List<Item> list(@PathVariable RecordType type, @RequestParam boolean trash,
                           @RequestParam(defaultValue="") String search, @RequestParam(defaultValue="0") int offset) {
        return service.list(type, trash, search, offset);
    }

    // Each selection gets its own transaction, so one blocked row does not roll back valid selections.
    @PostMapping("/{type}")
    public List<Result> change(@PathVariable RecordType type, @Valid @RequestBody Change change) {
        return change.ids().stream().distinct().map(id -> service.tryChange(type, id, change.action())).toList();
    }
}
