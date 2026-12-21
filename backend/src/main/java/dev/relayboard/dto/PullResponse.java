package dev.relayboard.dto;
import java.util.List;
public record PullResponse(List<TaskDto> tasks, long nextSyncToken, boolean hasMore) {}

