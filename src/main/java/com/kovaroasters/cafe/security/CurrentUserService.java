package com.kovaroasters.cafe.security;

import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.Role;
import com.kovaroasters.cafe.exception.ApiExceptions;
import com.kovaroasters.cafe.repository.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class CurrentUserService {

    private final UserRepository userRepo;

    public CurrentUserService(UserRepository userRepo) {
        this.userRepo = userRepo;
    }

    public User requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
            throw new ApiExceptions.UnauthorizedException("Please sign in to continue.");
        }
        User user = userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new ApiExceptions.UnauthorizedException("Session user not found."));
        if (!user.isEnabled()) {
            throw new ApiExceptions.ForbiddenException("This account has been disabled.");
        }
        return user;
    }

    public boolean isAdmin(User user) {
        return user.getRole() == Role.ADMIN;
    }

    public boolean isStaff(User user) {
        Role r = user.getRole();
        return r == Role.ADMIN || r == Role.MANAGER || r == Role.BARISTA || r == Role.STAFF;
    }
}
