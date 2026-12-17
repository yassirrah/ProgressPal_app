package org.progresspalbackend.progresspalbackend.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RoomEventServiceTest {

    private final RoomEventService service = new RoomEventService();

    @Test
    void subscribeTracksEmittersPerSession() {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();
        service.subscribe(a);
        service.subscribe(a);
        service.subscribe(b);

        assertThat(service.subscriberCount(a)).isEqualTo(2);
        assertThat(service.subscriberCount(b)).isEqualTo(1);
    }

    @Test
    void publishToSessionWithoutSubscribersIsANoop() {
        service.publish(UUID.randomUUID(), "presence", "x");
    }

    @Test
    void closeDropsAllSubscribers() {
        UUID id = UUID.randomUUID();
        SseEmitter emitter = service.subscribe(id);
        assertThat(emitter).isNotNull();

        service.close(id);

        assertThat(service.subscriberCount(id)).isZero();
    }
}
