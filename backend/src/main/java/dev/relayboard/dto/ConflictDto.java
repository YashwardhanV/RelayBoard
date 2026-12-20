package dev.relayboard.dto;

public record ConflictDto(ConflictType type, Long clientVersion, Long serverVersion,
                          TaskPayload clientData, TaskDto serverData, String message) {}

