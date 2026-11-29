package com.sentrix.api;

import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@SpringBootApplication
public class SentrixApplication {
    public static void main(String[] args) {
        SpringApplication.run(SentrixApplication.class, args);
    }
}

@Entity
@Table(name = "mall_events")
class MallEvent {
    @Id
    private String id;

    private String cameraId;
    private String sessionId;
    private String eventType;
    private String source;
    private Instant createdAt;

    @ElementCollection(fetch = FetchType.EAGER)
    private List<String> observedItems = new ArrayList<>();

    protected MallEvent() {
        // Required by JPA.
    }

    MallEvent(
            String cameraId,
            String sessionId,
            String eventType,
            List<String> items,
            String source
    ) {
        this.id = "EV-" + UUID.randomUUID().toString()
                .substring(0, 8)
                .toUpperCase();
        this.cameraId = cameraId;
        this.sessionId = sessionId;
        this.eventType = eventType;
        this.observedItems = new ArrayList<>(items);
        this.source = source;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getCameraId() { return cameraId; }
    public String getSessionId() { return sessionId; }
    public String getEventType() { return eventType; }
    public List<String> getObservedItems() { return observedItems; }
    public String getSource() { return source; }
    public Instant getCreatedAt() { return createdAt; }
}

interface EventRepository extends JpaRepository<MallEvent, String> {
    List<MallEvent> findTop100ByOrderByCreatedAtDesc();
}

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "${SENTRIX_ALLOWED_ORIGIN:http://localhost:5173}")
class EventController {
    private final EventRepository events;

    EventController(EventRepository events) {
        this.events = events;
    }

    @GetMapping("/health")
    Map<String, String> health() {
        return Map.of("status", "ok", "service", "sentrix-java-api");
    }

    @GetMapping("/events")
    List<MallEvent> list(
            @RequestParam(defaultValue = "30") int limit
    ) {
        if (limit < 1 || limit > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Limit must be between 1 and 100"
            );
        }
        return events.findTop100ByOrderByCreatedAtDesc()
                .stream()
                .limit(limit)
                .toList();
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    MallEvent create(@Valid @RequestBody EventRequest request) {
        return events.save(
                new MallEvent(
                        request.cameraId(),
                        request.sessionId(),
                        request.eventType(),
                        request.observedItems(),
                        request.source() == null ? "API" : request.source()
                )
        );
    }

    record EventRequest(
            @NotBlank @Size(max = 40) String cameraId,
            @NotBlank @Size(max = 40) String sessionId,
            @NotBlank
            @Pattern(regexp = "ENTRY|EXIT", message = "eventType must be ENTRY or EXIT")
            String eventType,
            @NotNull
            @Size(max = 8)
            List<@NotBlank @Size(max = 32) String> observedItems,
            @Size(max = 16) String source
    ) {}
}
