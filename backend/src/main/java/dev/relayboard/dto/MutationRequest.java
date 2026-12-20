package dev.relayboard.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public record MutationRequest(
    @NotNull UUID mutationId,
    @NotBlank String entityType,
    @NotNull UUID entityId,
    @NotNull Operation operation,
    Long baseVersion,
    @Valid TaskPayload payload,
    @NotNull Instant createdAt,
    ResolutionStrategy resolution
) {}
