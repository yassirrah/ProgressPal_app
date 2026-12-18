package org.progresspalbackend.progresspalbackend.web;

import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.session.RoomEnterDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomMessageCreateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomMessageDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomPresenceUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.session.RoomStateDto;
import org.progresspalbackend.progresspalbackend.service.SessionJoinRoomService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/sessions/{sessionId}/room")
@RequiredArgsConstructor
public class SessionRoomController {

    private final SessionJoinRoomService sessionJoinRoomService;
    private final CurrentUser currentUser;

    @GetMapping
    public RoomStateDto state(Authentication authentication,
                              @PathVariable UUID sessionId) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.roomState(actorUserId, sessionId);
    }

    /** An accepted participant enters the room; starts their linked session. */
    @PostMapping("/enter")
    public RoomEnterDto enter(Authentication authentication,
                              @PathVariable UUID sessionId) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.enter(actorUserId, sessionId);
    }

    @PostMapping("/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(Authentication authentication,
                      @PathVariable UUID sessionId) {
        UUID actorUserId = currentUser.id(authentication);
        sessionJoinRoomService.leave(actorUserId, sessionId);
    }

    @DeleteMapping("/participants/{participantId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void kick(Authentication authentication,
                     @PathVariable UUID sessionId,
                     @PathVariable UUID participantId) {
        UUID actorUserId = currentUser.id(authentication);
        sessionJoinRoomService.kick(actorUserId, sessionId, participantId);
    }

    @PutMapping("/presence")
    public List<RoomPresenceDto> presence(Authentication authentication,
                                          @PathVariable UUID sessionId,
                                          @RequestBody(required = false) RoomPresenceUpdateDto body) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.roomPresence(actorUserId, sessionId, body);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(Authentication authentication,
                             @PathVariable UUID sessionId) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.openRoomStream(actorUserId, sessionId);
    }

    @GetMapping("/presence")
    public List<RoomPresenceDto> presenceList(Authentication authentication,
                                              @PathVariable UUID sessionId) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.roomPresence(actorUserId, sessionId, null);
    }

    @GetMapping("/messages")
    public Page<RoomMessageDto> messages(Authentication authentication,
                                         @PathVariable UUID sessionId,
                                         @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
                                         Pageable pageable) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.listRoomMessages(actorUserId, sessionId, pageable);
    }

    @PostMapping("/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomMessageDto createMessage(Authentication authentication,
                                        @PathVariable UUID sessionId,
                                        @RequestBody RoomMessageCreateDto body) {
        UUID actorUserId = currentUser.id(authentication);
        return sessionJoinRoomService.createRoomMessage(actorUserId, sessionId, body);
    }
}
