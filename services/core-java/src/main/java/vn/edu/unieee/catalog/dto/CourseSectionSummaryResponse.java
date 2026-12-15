package vn.edu.unieee.catalog.dto;

import java.util.List;
import java.util.UUID;

public record CourseSectionSummaryResponse(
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
    String status,
    String lecturerDisplayName,
    List<ScheduleSlotResponse> schedules
) {
    public CourseSectionSummaryResponse(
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
        String status
    ) {
        this(id, termId, courseId, courseCode, courseName, credits, lecturerId, sectionCode, minCapacity, maxCapacity, enrolledCount, availableSeats, status, null, List.of());
    }
}
