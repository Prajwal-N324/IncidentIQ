package com.incidentiq.ai;

import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.Embedding;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.embedding.EmbeddingOptions;
import org.springframework.ai.embedding.EmbeddingRequest;
import org.springframework.ai.embedding.EmbeddingResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;

@Component
@Primary
public class GeminiEmbeddingModel implements EmbeddingModel {

    private static final int OUTPUT_DIMENSIONS = 768;

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public GeminiEmbeddingModel(
            RestClient.Builder restClientBuilder,
            @Value("${spring.ai.openai.api-key}") String apiKey,
            @Value("${spring.ai.openai.embedding.options.model:gemini-embedding-001}") String model
    ) {
        this.restClient = restClientBuilder
                .baseUrl("https://generativelanguage.googleapis.com")
                .build();
        this.apiKey = apiKey;
        this.model = model;
    }

    @Override
    public EmbeddingResponse call(EmbeddingRequest request) {
        List<String> instructions = request.getInstructions();
        if (instructions == null || instructions.isEmpty()) {
            return new EmbeddingResponse(List.of());
        }

        String modelName = model.startsWith("models/") ? model.substring("models/".length()) : model;
        String modelPath = "models/" + modelName;
        List<EmbedContentItem> items = instructions.stream()
                .map(text -> new EmbedContentItem(
                        modelPath,
                        new Content(List.of(new Part(text))),
                        OUTPUT_DIMENSIONS
                ))
                .toList();

        BatchEmbedResponse response = restClient.post()
                .uri("/v1beta/models/{model}:batchEmbedContents?key={apiKey}", modelName, apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new BatchEmbedRequest(items))
                .retrieve()
                .body(BatchEmbedResponse.class);

        if (response == null || response.embeddings() == null) {
            throw new IllegalStateException("Gemini batchEmbedContents returned an empty response");
        }

        List<Embedding> embeddings = new ArrayList<>(response.embeddings().size());
        for (int i = 0; i < response.embeddings().size(); i++) {
            List<Double> values = response.embeddings().get(i).values();
            float[] vector = new float[values.size()];
            for (int j = 0; j < values.size(); j++) {
                vector[j] = values.get(j).floatValue();
            }
            embeddings.add(new Embedding(vector, i));
        }

        return new EmbeddingResponse(embeddings);
    }

    @Override
    public float[] embed(Document document) {
        String content = getEmbeddingContent(document);
        EmbeddingResponse response = call(new EmbeddingRequest(List.of(content), EmbeddingOptions.builder().build()));
        return response.getResult().getOutput();
    }

    @Override
    public int dimensions() {
        return OUTPUT_DIMENSIONS;
    }

    private record BatchEmbedRequest(List<EmbedContentItem> requests) {
    }

    private record EmbedContentItem(String model, Content content, int outputDimensionality) {
    }

    private record Content(List<Part> parts) {
    }

    private record Part(String text) {
    }

    private record BatchEmbedResponse(List<EmbeddingValues> embeddings) {
    }

    private record EmbeddingValues(List<Double> values) {
    }
}
