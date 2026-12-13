package com.incidentiq.service;

import com.incidentiq.domain.Role;
import com.incidentiq.domain.Runbook;
import com.incidentiq.domain.User;
import com.incidentiq.dto.CreateRunbookRequest;
import com.incidentiq.dto.RunbookChunkResponse;
import com.incidentiq.dto.RunbookResponse;
import com.incidentiq.repository.RunbookRepository;
import com.incidentiq.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RunbookServiceTest {

    @Mock
    private RunbookRepository runbookRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private VectorStore vectorStore;

    private RunbookService runbookService;

    @BeforeEach
    void setUp() {
        runbookService = new RunbookService(runbookRepository, userRepository, vectorStore);
    }

    @Test
    void createRunbookPersistsEntitySplitsContentAndIndexesIntoVectorStore() {
        String email = "oncall@incidentiq.dev";
        User uploader = new User(email, "hashed-pw", "OnCall Engineer", Role.ON_CALL_ENGINEER);
        UUID runbookId = UUID.randomUUID();
        Instant now = Instant.now();

        CreateRunbookRequest request = new CreateRunbookRequest(
                "HikariCP Connection Pool Exhaustion",
                "payment-service",
                "Database",
                "Check active HikariCP connections, inspect pg_stat_activity for idle in transaction sessions, "
                        + "and terminate wedged backends or roll back transactions holding locks across external HTTP calls."
        );

        when(userRepository.findByEmail(email)).thenReturn(Optional.of(uploader));
        when(runbookRepository.save(any(Runbook.class))).thenAnswer(invocation -> {
            Runbook entity = invocation.getArgument(0);
            ReflectionTestUtils.setField(entity, "id", runbookId);
            ReflectionTestUtils.setField(entity, "createdAt", now);
            return entity;
        });

        RunbookResponse response = runbookService.createRunbook(request, email);

        assertThat(response.id()).isEqualTo(runbookId);
        assertThat(response.title()).isEqualTo("HikariCP Connection Pool Exhaustion");
        assertThat(response.serviceName()).isEqualTo("payment-service");
        assertThat(response.category()).isEqualTo("Database");
        assertThat(response.uploadedByEmail()).isEqualTo(email);
        assertThat(response.createdAt()).isEqualTo(now);

        verify(runbookRepository).save(any(Runbook.class));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Document>> docsCaptor = ArgumentCaptor.forClass(List.class);
        verify(vectorStore).add(docsCaptor.capture());

        List<Document> indexedChunks = docsCaptor.getValue();
        assertThat(indexedChunks).isNotEmpty();
        assertThat(indexedChunks).allSatisfy(chunk -> {
            assertThat(chunk.getText()).contains("HikariCP");
            assertThat(chunk.getMetadata())
                    .containsEntry("runbookId", runbookId.toString())
                    .containsEntry("title", "HikariCP Connection Pool Exhaustion")
                    .containsEntry("serviceName", "payment-service")
                    .containsEntry("category", "Database");
        });
    }

    @Test
    void searchRunbooksQueriesVectorStoreWithClampedTopKAndMapsChunks() {
        Document matchedDoc = Document.builder()
                .text("Terminate stuck idle in transaction queries via pg_terminate_backend.")
                .metadata(Map.of(
                        "runbookId", UUID.randomUUID().toString(),
                        "title", "HikariCP Connection Pool Exhaustion",
                        "serviceName", "payment-service",
                        "category", "Database"
                ))
                .score(0.91)
                .build();

        when(vectorStore.similaritySearch(any(SearchRequest.class))).thenReturn(List.of(matchedDoc));

        List<RunbookChunkResponse> results = runbookService.searchRunbooks("  connection pool timeout  ", 25);

        ArgumentCaptor<SearchRequest> requestCaptor = ArgumentCaptor.forClass(SearchRequest.class);
        verify(vectorStore).similaritySearch(requestCaptor.capture());

        SearchRequest captured = requestCaptor.getValue();
        assertThat(captured.getQuery()).isEqualTo("connection pool timeout");
        assertThat(captured.getTopK()).isEqualTo(10);

        assertThat(results).hasSize(1);
        RunbookChunkResponse chunk = results.getFirst();
        assertThat(chunk.content()).isEqualTo("Terminate stuck idle in transaction queries via pg_terminate_backend.");
        assertThat(chunk.score()).isEqualTo(0.91);
        assertThat(chunk.metadata()).containsEntry("serviceName", "payment-service");
    }
}
