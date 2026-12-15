package vn.edu.unieee.catalog.dto;

import java.util.List;
import java.util.UUID;

public record CourseSectionDetailResponse(
    Long id,
    UUID termId,
    UUID courseId,
    String courseCode,
    String courseName,
    int credits,
    UUID lecturerId,
    String sectionCode,
    int minCapacity,
    int maxCapacity,
    int enrolledCount,
    int availableSeats,
    String scheduleBitmaskHex,
    String status,
    String cancelReason,
    List<ScheduleSlotResponse> schedules,
    String lecturerDisplayName,
    List<String> allowedFaculties,
    List<String> allowedCohorts
) {
    public CourseSectionDetailResponse(
        Long id,
        UUID termId,
        UUID courseId,
        String courseCode,
        String courseName,
        int credits,
        UUID lecturerId,
        String sectionCode,
        int minCapacity,
        int maxCapacity,
        int enrolledCount,
        int availableSeats,
        String scheduleBitmaskHex,
        String status,
        String cancelReason,
        List<ScheduleSlotResponse> schedules
    ) {
        this(id, termId, courseId, courseCode, courseName, credits, lecturerId, sectionCode, minCapacity, maxCapacity, enrolledCount, availableSeats, scheduleBitmaskHex, status, cancelReason, schedules, null, List.of(), List.of());
    }
}
