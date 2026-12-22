package dev.relayboard.dto;

import dev.relayboard.domain.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record TaskPayload(
    @NotNull UUID workspaceId,
    @NotBlank @Size(max = 200) String title,
    @Size(max = 4000) String description,
    @NotNull TaskStatus status
) {}

