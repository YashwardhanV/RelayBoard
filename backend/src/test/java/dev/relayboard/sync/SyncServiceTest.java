package dev.relayboard.sync;

import dev.relayboard.dto.*;
import dev.relayboard.repository.TaskRepository;
import dev.relayboard.security.WorkspaceAuthorizer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(org.mockito.junit.jupiter.MockitoExtension.class)
class SyncServiceTest {
    @Mock MutationProcessor processor;
    @Mock TaskRepository tasks;
    @Mock WorkspaceAuthorizer authorizer;

    @Test void pushesMutationsInClientOrder() {
        var first = mutation();
        var second = mutation();
        when(processor.process("alice", "client", first)).thenReturn(MutationResult.applied(first.mutationId(), null));
        when(processor.process("alice", "client", second)).thenReturn(MutationResult.applied(second.mutationId(), null));
        var response = new SyncService(processor, tasks, authorizer).push("alice", new PushRequest("client", List.of(first, second)));
        assertThat(response.results()).extracting(MutationResult::mutationId).containsExactly(first.mutationId(), second.mutationId());
        InOrder order = inOrder(processor);
        order.verify(processor).process("alice", "client", first);
        order.verify(processor).process("alice", "client", second);
    }

    private MutationRequest mutation() {
        return new MutationRequest(UUID.randomUUID(), "TASK", UUID.randomUUID(), Operation.DELETE, 0L, null, Instant.now(), null);
    }
}

