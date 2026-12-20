package dev.relayboard.dto;

import java.util.UUID;

public record MutationResult(UUID mutationId, MutationStatus status, TaskDto task, ConflictDto conflict, String error) {
    public static MutationResult applied(UUID id, TaskDto task) { return new MutationResult(id, MutationStatus.APPLIED, task, null, null); }
    public static MutationResult conflict(UUID id, ConflictDto conflict) { return new MutationResult(id, MutationStatus.CONFLICT, null, conflict, null); }
    public static MutationResult rejected(UUID id, String error) { return new MutationResult(id, MutationStatus.REJECTED, null, null, error); }
}

