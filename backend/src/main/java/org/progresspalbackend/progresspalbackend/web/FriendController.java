package org.progresspalbackend.progresspalbackend.web;


import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.Friendship.FriendRequestDto;
import org.progresspalbackend.progresspalbackend.dto.Friendship.FriendShipDto;
import org.progresspalbackend.progresspalbackend.dto.Friendship.FriendSuggestionDto;
import org.progresspalbackend.progresspalbackend.service.FriendShipService;
import org.progresspalbackend.progresspalbackend.service.FriendSuggestionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/friends")
public class FriendController {

    @Autowired
    private final FriendShipService friendShipService;
    private final FriendSuggestionService friendSuggestionService;
    private final CurrentUser currentUser;

    public FriendController(FriendShipService friendShipService, FriendSuggestionService friendSuggestionService, CurrentUser currentUser) {
        this.friendShipService = friendShipService;
        this.friendSuggestionService = friendSuggestionService;
        this.currentUser = currentUser;
    }

    @GetMapping
    List<FriendShipDto> list(Authentication authentication){
        UUID userId = currentUser.id(authentication);
        return friendShipService.getAll(userId);
    }

    @GetMapping("/requests/incoming")
    List<FriendRequestDto> incomingRequests(Authentication authentication) {
        UUID userId = currentUser.id(authentication);
        return friendShipService.getIncomingPendingRequests(userId);
    }

    @GetMapping("/suggestions")
    List<FriendSuggestionDto> suggestions(Authentication authentication,
                                          @RequestParam(defaultValue = "10") int limit) {
        UUID userId = currentUser.id(authentication);
        return friendSuggestionService.getSuggestions(userId, limit);
    }

    @ResponseStatus(HttpStatus.CREATED)
    @PostMapping("/send")
    void sendRequest(Authentication authentication,
                     @RequestParam UUID receiverId){
        UUID userId = currentUser.id(authentication);
        friendShipService.sendRequest(userId, receiverId);
    }

    @PatchMapping("/accept")
    void acceptRequest(Authentication authentication,
                       @RequestParam UUID requesterId) {
        UUID userId = currentUser.id(authentication);
        friendShipService.acceptRequest(userId, requesterId);
    }

    @PatchMapping("/reject")
    void rejectRequest(Authentication authentication,
                       @RequestParam UUID requesterId) {
        UUID userId = currentUser.id(authentication);
        friendShipService.rejectRequest(userId, requesterId);
    }

    @ResponseStatus(HttpStatus.NO_CONTENT)
    @DeleteMapping("/{friendId}")
    void deleteFriend(Authentication authentication,
                      @PathVariable UUID friendId) {
        UUID userId = currentUser.id(authentication);
        friendShipService.deleteFriend(userId, friendId);
    }

}
