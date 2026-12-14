package org.progresspalbackend.progresspalbackend.mapper;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.progresspalbackend.progresspalbackend.domain.User;
import org.progresspalbackend.progresspalbackend.dto.user.UserCreateDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserDto;
import org.progresspalbackend.progresspalbackend.dto.user.UserSearchResultDto;


@Mapper(componentModel = "spring")
public interface UserMapper {

    UserDto toDto(User entity);

    UserSearchResultDto toSearchResultDto(User entity);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    @Mapping(target = "authProvider", ignore = true)
    @Mapping(target = "authSubject", ignore = true)
    @Mapping(target = "authIssuer", ignore = true)
    User toEntity(UserCreateDto dto);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    @Mapping(target = "authProvider", ignore = true)
    @Mapping(target = "authSubject", ignore = true)
    @Mapping(target = "authIssuer", ignore = true)
    void updateFromDto(UserCreateDto dto,
                       @MappingTarget User entity);
}
