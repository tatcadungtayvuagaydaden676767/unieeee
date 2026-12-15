package vn.edu.unieee.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateLecturerDisplayRequest(
    @NotBlank @Size(max = 64) String academicTitle,
    @NotNull Boolean visiting
) {}
