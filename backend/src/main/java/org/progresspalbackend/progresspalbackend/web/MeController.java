package org.progresspalbackend.progresspalbackend.web;


import org.progresspalbackend.progresspalbackend.dto.dashboard.ActivityDayDto;
import jakarta.validation.Valid;
import org.progresspalbackend.progresspalbackend.domain.Visibility;
import org.progresspalbackend.progresspalbackend.config.CurrentUser;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardByActivityTypeDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardSummaryDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.MeDashboardTrendsDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.WeeklyTargetDto;
import org.progresspalbackend.progresspalbackend.dto.dashboard.WeeklyTargetUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.session.SessionDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserAccountUpdateDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserDto;
import org.progresspalbackend.progresspalbackend.service.MeDashboardService;
import org.progresspalbackend.progresspalbackend.service.SessionService;
import org.progresspalbackend.progresspalbackend.service.UserService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/me")
public class MeController {

    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;

    private final SessionService sessionService;
    private final MeDashboardService meDashboardService;
    private final UserService userService;
    private final CurrentUser currentUser;

    public MeController(SessionService sessionService, MeDashboardService meDashboardService, UserService userService, CurrentUser currentUser) {
        this.sessionService = sessionService;
        this.meDashboardService = meDashboardService;
        this.userService = userService;
        this.currentUser = currentUser;
    }

    @GetMapping("/account")
    UserDto getAccount(Authentication authentication) {
        UUID userId = currentUser.id(authentication);
        return userService.getAccount(userId);
    }

    @PatchMapping("/account")
    UserDto updateAccount(Authentication authentication,
                          @Valid @RequestBody UserAccountUpdateDto dto) {
        UUID userId = currentUser.id(authentication);
        return userService.updateAccount(userId, dto);
    }

    @GetMapping("/sessions")
    Page<SessionDto> getSessions(Authentication authentication,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                 @RequestParam(required = false) UUID activityTypeId,
                                 @RequestParam(required = false) Visibility visibility,
                                 @RequestParam(required = false) String status,
                                 @PageableDefault(size = DEFAULT_SIZE, sort = "startedAt", direction = Sort.Direction.DESC) Pageable pageable,
                                 @RequestParam(required = false) String zone) {
        UUID userId = currentUser.id(authentication);
        return sessionService.getMySessions(
                userId,
                from,
                to,
                zone,
                activityTypeId,
                visibility,
                status,
                clampPageable(pageable)
        );
    }

    @GetMapping("/dashboard/summary")
    MeDashboardSummaryDto getDashboardSummary(Authentication authentication,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                              @RequestParam(required = false) String zone) {
        UUID userId = currentUser.id(authentication);
        return meDashboardService.getMyDashboardSummary(userId, from, to, zone);
    }

    @GetMapping("/dashboard/by-activity-type")
    List<MeDashboardByActivityTypeDto> getDashboardByActivityType(Authentication authentication,
                                                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                                                  @RequestParam(required = false) String zone) {
        UUID userId = currentUser.id(authentication);
        return meDashboardService.getMyDashboardByActivityType(userId, from, to, zone);
    }

    @GetMapping("/dashboard/trends")
    MeDashboardTrendsDto getDashboardTrends(Authentication authentication,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                            @RequestParam String bucket,
                                            @RequestParam(required = false) UUID activityTypeId,
                                            @RequestParam(required = false) String zone) {
        UUID userId = currentUser.id(authentication);
        return meDashboardService.getMyDashboardTrends(userId, from, to, bucket, activityTypeId, zone);
    }

    @GetMapping("/activity-days")
    List<ActivityDayDto> getActivityDays(Authentication authentication,
                                         @RequestParam(required = false) String zone) {
        return meDashboardService.getMyActivityDays(currentUser.id(authentication), zone);
    }

    @GetMapping("/weekly-target")
    WeeklyTargetDto getWeeklyTarget(Authentication authentication,
                                    @RequestParam(required = false) String zone) {
        return meDashboardService.getWeeklyTarget(currentUser.id(authentication), zone);
    }

    @PutMapping("/weekly-target")
    WeeklyTargetDto setWeeklyTarget(Authentication authentication,
                                    @RequestBody WeeklyTargetUpdateDto dto,
                                    @RequestParam(required = false) String zone) {
        return meDashboardService.setWeeklyTarget(currentUser.id(authentication), dto.targetMinutes(), zone);
    }

    private Pageable clampPageable(Pageable pageable) {
        int page = Math.max(pageable.getPageNumber(), 0);
        int requestedSize = pageable.getPageSize();
        int size = requestedSize <= 0 ? DEFAULT_SIZE : Math.min(requestedSize, MAX_PAGE_SIZE);
        return PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "startedAt"));
    }
}
