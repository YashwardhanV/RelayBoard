package dev.relayboard.dto;

import dev.relayboard.domain.Task;
import dev.relayboard.domain.TaskStatus;
import java.time.Instant;
import java.util.UUID;

public record TaskDto(UUID id, UUID workspaceId, String title, String description, TaskStatus status,
                      long version, long syncSequence, Instant createdAt, Instant updatedAt, Instant deletedAt) {
    public static TaskDto from(Task task) {
        return new TaskDto(task.getId(), task.getWorkspaceId(), task.getTitle(), task.getDescription(), task.getStatus(),
            task.getVersion(), task.getSyncSequence(), task.getCreatedAt(), task.getUpdatedAt(), task.getDeletedAt());
    }
}

