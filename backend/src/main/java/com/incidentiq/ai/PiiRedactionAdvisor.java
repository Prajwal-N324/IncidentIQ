package com.incidentiq.ai;

import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.api.CallAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisorChain;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class PiiRedactionAdvisor implements CallAdvisor {

    private final PiiRedactionService piiRedactionService;

    public PiiRedactionAdvisor(PiiRedactionService piiRedactionService) {
        this.piiRedactionService = piiRedactionService;
    }

    @Override
    public String getName() {
        return PiiRedactionAdvisor.class.getSimpleName();
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public ChatClientResponse adviseCall(ChatClientRequest chatClientRequest, CallAdvisorChain callAdvisorChain) {
        Prompt originalPrompt = chatClientRequest.prompt();
        List<Message> sanitizedMessages = originalPrompt.getInstructions().stream()
                .map(this::sanitizeMessage)
                .toList();

        Prompt sanitizedPrompt = originalPrompt.mutate()
                .messages(sanitizedMessages)
                .build();

        ChatClientRequest sanitizedRequest = chatClientRequest.mutate()
                .prompt(sanitizedPrompt)
                .build();

        return callAdvisorChain.nextCall(sanitizedRequest);
    }

    private Message sanitizeMessage(Message message) {
        String text = message.getText();
        if (text == null || text.isEmpty()) {
            return message;
        }
        String redacted = piiRedactionService.redact(text);
        if (message instanceof UserMessage userMessage) {
            return userMessage.mutate().text(redacted).build();
        }
        if (message instanceof SystemMessage systemMessage) {
            return systemMessage.mutate().text(redacted).build();
        }
        return message;
    }
}
