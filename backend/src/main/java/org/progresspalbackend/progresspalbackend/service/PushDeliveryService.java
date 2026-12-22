package org.progresspalbackend.progresspalbackend.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.progresspalbackend.progresspalbackend.config.PushProperties;
import org.progresspalbackend.progresspalbackend.domain.PushSubscription;
import org.progresspalbackend.progresspalbackend.dto.push.PushConfigDto;
import org.progresspalbackend.progresspalbackend.dto.push.PushSubscriptionDto;
import org.progresspalbackend.progresspalbackend.repository.PushSubscriptionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.Security;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Stores browser push subscriptions and delivers Web Push messages. */
@Service
@Slf4j
public class PushDeliveryService {

    private static final int MAX_ENDPOINT_LENGTH = 2048;
    private static final int MAX_KEY_LENGTH = 255;

    private final PushProperties props;
    private final PushSubscriptionRepository repo;
    private final ObjectMapper mapper;
    private final ExecutorService executor = Executors.newFixedThreadPool(2);
    private PushService pushService;

    public PushDeliveryService(PushProperties props, PushSubscriptionRepository repo, ObjectMapper mapper) {
        this.props = props;
        this.repo = repo;
        this.mapper = mapper;
        if (props.enabled()) {
            try {
                if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
                    Security.addProvider(new BouncyCastleProvider());
                }
                String subject = props.subject() == null || props.subject().isBlank()
                        ? "mailto:admin@progresspal.local" : props.subject();
                this.pushService = new PushService(props.vapidPublicKey(), props.vapidPrivateKey(), subject);
            } catch (Exception ex) {
                log.warn("Web Push disabled: invalid VAPID configuration ({})", ex.getMessage());
            }
        }
    }

    public boolean isEnabled() {
        return pushService != null;
    }

    public PushConfigDto config() {
        return new PushConfigDto(isEnabled(), isEnabled() ? props.vapidPublicKey() : null);
    }

    @Transactional
    public void subscribe(UUID userId, PushSubscriptionDto dto) {
        if (dto == null || dto.endpoint() == null || dto.endpoint().isBlank() || dto.keys() == null
                || isBlank(dto.keys().p256dh()) || isBlank(dto.keys().auth())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endpoint and keys are required");
        }
        if (dto.endpoint().length() > MAX_ENDPOINT_LENGTH || dto.keys().p256dh().length() > MAX_KEY_LENGTH
                || dto.keys().auth().length() > MAX_KEY_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endpoint or keys are too long");
        }
        if (!isPushServiceAddress(dto.endpoint())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endpoint is not a supported push service");
        }
        PushSubscription sub = repo.findByEndpoint(dto.endpoint()).orElseGet(PushSubscription::new);
        sub.setUserId(userId);
        sub.setEndpoint(dto.endpoint());
        sub.setP256dh(dto.keys().p256dh());
        sub.setAuth(dto.keys().auth());
        repo.save(sub);
    }

    @Transactional
    public void unsubscribe(UUID userId, String endpoint) {
        if (isBlank(endpoint)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endpoint is required");
        }
        repo.deleteByEndpointAndUserId(endpoint, userId);
    }

    /** Fire-and-forget; never throws into the caller's transaction. */
    public void sendToUser(UUID userId, String title, String body, String url) {
        if (!isEnabled() || userId == null) {
            return;
        }
        List<PushSubscription> subs = repo.findByUserId(userId);
        if (subs.isEmpty()) {
            return;
        }
        String payload;
        try {
            payload = mapper.writeValueAsString(Map.of("title", title, "body", body, "url", url));
        } catch (Exception ex) {
            return;
        }
        for (PushSubscription sub : subs) {
            String endpoint = sub.getEndpoint();
            String p256dh = sub.getP256dh();
            String auth = sub.getAuth();
            executor.submit(() -> deliver(endpoint, p256dh, auth, payload));
        }
    }

    private void deliver(String endpoint, String p256dh, String auth, String payload) {
        try {
            HttpResponse response = pushService.send(new Notification(endpoint, p256dh, auth, payload));
            int status = response.getStatusLine().getStatusCode();
            if (status == 404 || status == 410) {
                repo.deleteByEndpoint(endpoint);
            } else if (status >= 400) {
                log.debug("Push delivery returned {}", status);
            }
        } catch (Exception ex) {
            log.debug("Push delivery failed: {}", ex.getMessage());
        }
    }

    /**
     * The server posts to whatever address is stored, so only known push services are accepted.
     * Otherwise any signed-in user could aim those requests at internal systems.
     */
    private boolean isPushServiceAddress(String endpoint) {
        URI uri;
        try {
            uri = new URI(endpoint);
        } catch (URISyntaxException ex) {
            return false;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                || (uri.getPort() != -1 && uri.getPort() != 443)) {
            return false;
        }
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        return props.allowedHosts().stream().anyMatch(allowed -> allowed.startsWith("*.")
                ? host.endsWith(allowed.substring(1))
                : host.equals(allowed));
    }

    @PreDestroy
    void shutdown() {
        executor.shutdown();
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }
}
