package dev.relayboard.sync;

import dev.relayboard.dto.*;
import dev.relayboard.repository.TaskRepository;
import dev.relayboard.security.WorkspaceAuthorizer;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import java.util.ArrayList;
import java.util.UUID;

@Service
public class SyncService {
    private static final int PULL_PAGE_SIZE = 500;
    private final MutationProcessor processor;
    private final TaskRepository tasks;
    private final WorkspaceAuthorizer authorizer;

    public SyncService(MutationProcessor processor, TaskRepository tasks, WorkspaceAuthorizer authorizer) {
        this.processor = processor; this.tasks = tasks; this.authorizer = authorizer;
    }

    public PushResponse push(String username, PushRequest request) {
        var results = new ArrayList<MutationResult>();
        for (var mutation : request.mutations()) {
            results.add(processor.process(username, request.clientId(), mutation));
        }
        return new PushResponse(results);
    }

    public PullResponse pull(String username, UUID workspaceId, long sinceToken) {
        authorizer.requireAccess(username, workspaceId);
        var rows = tasks.findByWorkspaceIdAndSyncSequenceGreaterThanOrderBySyncSequenceAsc(
            workspaceId, sinceToken, PageRequest.of(0, PULL_PAGE_SIZE + 1));
        boolean hasMore = rows.size() > PULL_PAGE_SIZE;
        var page = hasMore ? rows.subList(0, PULL_PAGE_SIZE) : rows;
        long next = page.isEmpty() ? sinceToken : page.get(page.size() - 1).getSyncSequence();
        return new PullResponse(page.stream().map(TaskDto::from).toList(), next, hasMore);
    }
}

