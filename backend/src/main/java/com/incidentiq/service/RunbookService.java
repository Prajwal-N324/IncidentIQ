package com.incidentiq.service;

import com.incidentiq.domain.Runbook;
import com.incidentiq.domain.User;
import com.incidentiq.dto.CreateRunbookRequest;
import com.incidentiq.dto.RunbookChunkResponse;
import com.incidentiq.dto.RunbookResponse;
import com.incidentiq.repository.RunbookRepository;
import com.incidentiq.repository.UserRepository;
import org.springframework.ai.document.Document;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class RunbookService {

    private final RunbookRepository runbookRepository;
    private final UserRepository userRepository;
    private final VectorStore vectorStore;
    private final TokenTextSplitter tokenTextSplitter;

    public RunbookService(
            RunbookRepository runbookRepository,
            UserRepository userRepository,
            VectorStore vectorStore
    ) {
        this.runbookRepository = runbookRepository;
        this.userRepository = userRepository;
        this.vectorStore = vectorStore;
        this.tokenTextSplitter = TokenTextSplitter.builder().build();
    }

    @Transactional
    public RunbookResponse createRunbook(CreateRunbookRequest request, String userEmail) {
        User uploader = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + userEmail));
        return persistAndIndexRunbook(request, uploader);
    }

    @Transactional
    public RunbookResponse createSystemRunbook(CreateRunbookRequest request) {
        return persistAndIndexRunbook(request, null);
    }

    @Transactional(readOnly = true)
    public List<RunbookResponse> listRunbooks() {
        return runbookRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(this::toRunbookResponse)
                .toList();
    }

    public List<RunbookChunkResponse> searchRunbooks(String query, int topK) {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException("Search query must not be blank");
        }
        int clampedTopK = Math.max(1, Math.min(topK, 10));
        SearchRequest searchRequest = SearchRequest.builder()
                .query(query.trim())
                .topK(clampedTopK)
                .build();

        List<Document> documents = vectorStore.similaritySearch(searchRequest);
        if (documents == null || documents.isEmpty()) {
            return List.of();
        }

        return documents.stream()
                .map(doc -> new RunbookChunkResponse(doc.getText(), doc.getScore(), doc.getMetadata()))
                .toList();
    }

    private RunbookResponse persistAndIndexRunbook(CreateRunbookRequest request, User uploadedBy) {
        Runbook runbook = new Runbook(
                request.title().trim(),
                request.serviceName().trim(),
                request.category().trim(),
                request.content(),
                uploadedBy
        );
        Runbook saved = runbookRepository.save(runbook);

        Map<String, Object> metadata = Map.of(
                "runbookId", saved.getId() != null ? saved.getId().toString() : "",
                "title", saved.getTitle(),
                "serviceName", saved.getServiceName(),
                "category", saved.getCategory()
        );
        Document sourceDocument = new Document(saved.getContent(), metadata);
        List<Document> chunks = tokenTextSplitter.split(sourceDocument);
        if (!chunks.isEmpty()) {
            vectorStore.add(chunks);
        }

        return toRunbookResponse(saved);
    }

    private RunbookResponse toRunbookResponse(Runbook runbook) {
        String uploadedByEmail = runbook.getUploadedBy() != null
                ? runbook.getUploadedBy().getEmail()
                : null;

        return new RunbookResponse(
                runbook.getId(),
                runbook.getTitle(),
                runbook.getServiceName(),
                runbook.getCategory(),
                runbook.getContent(),
                uploadedByEmail,
                runbook.getCreatedAt()
        );
    }
}
