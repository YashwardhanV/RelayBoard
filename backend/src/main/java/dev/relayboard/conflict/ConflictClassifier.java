package dev.relayboard.conflict;

import dev.relayboard.dto.ConflictType;
import dev.relayboard.dto.Operation;

public final class ConflictClassifier {
    private ConflictClassifier() {}
    public static ConflictType classify(Operation operation, boolean serverDeleted) {
        if (operation == Operation.UPDATE && serverDeleted) return ConflictType.UPDATE_DELETE;
        if (operation == Operation.DELETE) return ConflictType.DELETE_UPDATE;
        return ConflictType.UPDATE_UPDATE;
    }
}

