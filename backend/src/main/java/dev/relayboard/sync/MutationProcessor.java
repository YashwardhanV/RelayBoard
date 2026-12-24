package dev.relayboard.sync;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.relayboard.conflict.ConflictClassifier;
import dev.relayboard.domain.Task;
import dev.relayboard.dto.*;
import dev.relayboard.repository.TaskRepository;
import dev.relayboard.security.WorkspaceAuthorizer;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
public class MutationProcessor {
    private final TaskRepository tasks;
    private final WorkspaceAuthorizer authorizer;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public MutationProcessor(TaskRepository tasks, WorkspaceAuthorizer authorizer, JdbcTemplate jdbc, ObjectMapper json) {
        this.tasks = tasks; this.authorizer = authorizer; this.jdbc = jdbc; this.json = json;
    }

    @Transactional
    public MutationResult process(String username, String clientId, MutationRequest mutation) {
        var existing = tasks.findById(mutation.entityId());
        UUID workspaceId = existing.map(Task::getWorkspaceId)
            .orElseGet(() -> mutation.payload() == null ? null : mutation.payload().workspaceId());
        if (workspaceId == null) return MutationResult.rejected(mutation.mutationId(), "Unknown entity");
        authorizer.requireAccess(username, workspaceId);

        if (!"TASK".equals(mutation.entityType())) {
            return MutationResult.rejected(mutation.mutationId(), "Unsupported entityType");
        }

        int claimed = jdbc.update("""
            insert into processed_mutations(username, client_id, mutation_id, created_at)
            values (?, ?, ?, now()) on conflict do nothing
            """, username, clientId, mutation.mutationId());

        if (claimed == 0) {
            String stored = jdbc.queryForObject("""
                select result_json from processed_mutations
                where username = ? and client_id = ? and mutation_id = ? for update
                """, String.class, username, clientId, mutation.mutationId());
            if (stored == null) throw new IllegalStateException("Duplicate mutation has no committed result");
            return readResult(stored);
        }

        MutationResult result = apply(mutation, existing.orElse(null));
        jdbc.update("""
            update processed_mutations set result_json = ?::jsonb, completed_at = now()
            where username = ? and client_id = ? and mutation_id = ?
            """, writeResult(result), username, clientId, mutation.mutationId());
        return result;
    }

    private MutationResult apply(MutationRequest mutation, Task current) {
        return switch (mutation.operation()) {
            case CREATE -> create(mutation, current);
            case UPDATE -> update(mutation, current);
            case DELETE -> delete(mutation, current);
        };
    }

    private MutationResult create(MutationRequest mutation, Task current) {
        if (mutation.payload() == null) return MutationResult.rejected(mutation.mutationId(), "CREATE requires payload");
        if (current != null) {
            var conflict = new ConflictDto(ConflictType.CREATE_COLLISION, mutation.baseVersion(), current.getVersion(),
                mutation.payload(), TaskDto.from(current), "Entity id already exists");
            return MutationResult.conflict(mutation.mutationId(), conflict);
        }
        long sequence = nextSequence();
        var p = mutation.payload();
        Task saved = tasks.saveAndFlush(new Task(mutation.entityId(), p.workspaceId(), p.title(), safe(p.description()), p.status(), sequence));
        return MutationResult.applied(mutation.mutationId(), TaskDto.from(saved));
    }

    private MutationResult update(MutationRequest mutation, Task current) {
        if (mutation.payload() == null || mutation.baseVersion() == null) {
            return MutationResult.rejected(mutation.mutationId(), "UPDATE requires payload and baseVersion");
        }
        if (current == null) {
            var conflict = new ConflictDto(ConflictType.UPDATE_DELETE, mutation.baseVersion(), null,
                mutation.payload(), null, "Record is missing or was physically purged");
            return MutationResult.conflict(mutation.mutationId(), conflict);
        }
        if (!current.getWorkspaceId().equals(mutation.payload().workspaceId())) {
            return MutationResult.rejected(mutation.mutationId(), "workspaceId cannot be changed");
        }
        if (current.getVersion() != mutation.baseVersion()) return stale(mutation, current);
        var p = mutation.payload();
        if (current.isDeleted()) {
            if (mutation.resolution() == null) return stale(mutation, current);
            current.resolveWithClient(p.title(), safe(p.description()), p.status(), nextSequence());
        } else {
            current.update(p.title(), safe(p.description()), p.status(), nextSequence());
        }
        return MutationResult.applied(mutation.mutationId(), TaskDto.from(tasks.saveAndFlush(current)));
    }

    private MutationResult delete(MutationRequest mutation, Task current) {
        if (mutation.baseVersion() == null) return MutationResult.rejected(mutation.mutationId(), "DELETE requires baseVersion");
        if (current == null) return MutationResult.applied(mutation.mutationId(), null);
        if (current.isDeleted()) return MutationResult.applied(mutation.mutationId(), TaskDto.from(current));
        if (current.getVersion() != mutation.baseVersion()) return stale(mutation, current);
        current.softDelete(nextSequence());
        return MutationResult.applied(mutation.mutationId(), TaskDto.from(tasks.saveAndFlush(current)));
    }

    private MutationResult stale(MutationRequest mutation, Task current) {
        var type = ConflictClassifier.classify(mutation.operation(), current.isDeleted());
        var conflict = new ConflictDto(type, mutation.baseVersion(), current.getVersion(), mutation.payload(),
            TaskDto.from(current), "Server state changed after the client's base version");
        return MutationResult.conflict(mutation.mutationId(), conflict);
    }

    private long nextSequence() {
        Long value = jdbc.queryForObject("update sync_counter set value = value + 1 where id = 1 returning value", Long.class);
        if (value == null) throw new DataAccessException("Could not allocate sync sequence") {};
        return value;
    }

    private static String safe(String value) { return value == null ? "" : value; }
    private String writeResult(MutationResult result) {
        try { return json.writeValueAsString(result); }
        catch (JsonProcessingException ex) { throw new IllegalStateException("Cannot serialize mutation result", ex); }
    }
    private MutationResult readResult(String value) {
        try { return json.readValue(value, MutationResult.class); }
        catch (JsonProcessingException ex) { throw new IllegalStateException("Cannot read stored mutation result", ex); }
    }
}
