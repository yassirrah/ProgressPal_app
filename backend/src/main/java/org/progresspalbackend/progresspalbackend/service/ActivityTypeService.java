package org.progresspalbackend.progresspalbackend.service;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.progresspalbackend.progresspalbackend.domain.ActivityType;
import org.progresspalbackend.progresspalbackend.domain.MetricKind;

import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.activitytype.ActivityTypeCreateDto;
import org.progresspalbackend.progresspalbackend.dto.activitytype.ActivityTypeDto;
import org.progresspalbackend.progresspalbackend.mapper.ActivityTypeMapper;
import org.progresspalbackend.progresspalbackend.repository.ActivityTypeRepository;
import org.progresspalbackend.progresspalbackend.repository.SessionRepository;
import org.progresspalbackend.progresspalbackend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ActivityTypeService {

    private final ActivityTypeRepository repo;
    private final UserRepository userRepo;
    private final ActivityTypeMapper mapper;
    private final ActivityTypeRepository activityTypeRepository;
    private final SessionRepository sessionRepository;

    public ActivityTypeDto create(ActivityTypeCreateDto dto, UUID user_id) {
        User user = userRepo.findById(user_id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if(activityTypeRepository.existsByNameIgnoreCaseAndCreatedBy(dto.name(), user)){
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This activity type already exists");
        }
        ActivityType entity = mapper.toEntity(dto);
        normalizeMetric(entity);
        entity.setCreatedBy(user);
        entity.setCustom(true);
        ActivityType savedEntity = repo.save(entity);
        System.out.println("saved custom = " + savedEntity.isCustom());
        return mapper.toDto(savedEntity);
    }

    public List<ActivityTypeDto> list(String scope, UUID userId) {
        List<ActivityType> res = switch (scope.toUpperCase()) {
            case "DEFAULTS" -> repo.findByCustomFalseOrderByNameAsc();
            case "MINE" -> repo.findByCustomTrueAndCreatedBy_IdOrderByNameAsc(userId);
            case "ALL" -> {
                List<ActivityType> defaults = repo.findByCustomFalseOrderByNameAsc();
                List<ActivityType> mine = repo.findByCustomTrueAndCreatedBy_IdOrderByNameAsc(userId);
                defaults.addAll(mine);
                yield defaults;
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid scope");
        };

        return res.stream().map(mapper::toDto).toList();
    }


    public ActivityTypeDto find(UUID id) {
        return mapper.toDto(repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "ActivityType not found")));
    }

    public ActivityTypeDto update(UUID userId, UUID id, ActivityTypeCreateDto dto) {
        ActivityType existing = repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "ActivityType not found"));

        if (!existing.isCustom() || existing.getCreatedBy() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Default activity types cannot be modified");
        }
        if (!userId.equals(existing.getCreatedBy().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not allowed to modify this activity type");
        }

        MetricKind requestedMetricKind = dto.metricKind() == null ? MetricKind.NONE : dto.metricKind();
        String requestedMetricLabel = requestedMetricKind == MetricKind.NONE ? null : dto.metricLabel();

        MetricKind currentMetricKind = existing.getMetricKind() == null ? MetricKind.NONE : existing.getMetricKind();
        String currentMetricLabel = currentMetricKind == MetricKind.NONE ? null : existing.getMetricLabel();

        boolean metricChanged = currentMetricKind != requestedMetricKind
                || !Objects.equals(currentMetricLabel, requestedMetricLabel);

        if (metricChanged && sessionRepository.existsByActivityType_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "ActivityType metric cannot be changed once used");
        }

        mapper.updateFromDto(dto, existing);
        normalizeMetric(existing);
        return mapper.toDto(repo.save(existing));
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        ActivityType type = activityTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ActivityType not found"));

        // block defaults
        if (!type.isCustom() || type.getCreatedBy() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Default activity types cannot be deleted");
        }

        // ownership
        if (!userId.equals(type.getCreatedBy().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not allowed to delete this activity type");
        }

        if (sessionRepository.existsByActivityType_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "ActivityType is in use");
        }

        activityTypeRepository.delete(type);
    }

    private void normalizeMetric(ActivityType type) {
        if (type.getMetricKind() == null) {
            type.setMetricKind(MetricKind.NONE);
        }
        if (type.getMetricKind() == MetricKind.NONE) {
            type.setMetricLabel(null);
        }
    }
}
