package dev.relayboard.conflict;

import dev.relayboard.dto.ConflictType;
import dev.relayboard.dto.Operation;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class ConflictClassifierTest {
    @Test void classifiesUpdateDelete() { assertThat(ConflictClassifier.classify(Operation.UPDATE, true)).isEqualTo(ConflictType.UPDATE_DELETE); }
    @Test void classifiesDeleteUpdate() { assertThat(ConflictClassifier.classify(Operation.DELETE, false)).isEqualTo(ConflictType.DELETE_UPDATE); }
    @Test void classifiesUpdateUpdate() { assertThat(ConflictClassifier.classify(Operation.UPDATE, false)).isEqualTo(ConflictType.UPDATE_UPDATE); }
}

