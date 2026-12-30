package com.kovaroasters.cafe.entity.enums;

public enum ReservationStatus {
    PENDING,
    CONFIRMED,
    SEATED,
    COMPLETED,
    CANCELLED;

    public boolean canTransitionTo(ReservationStatus next) {
        return switch (this) {
            case PENDING -> next == CONFIRMED || next == CANCELLED;
            case CONFIRMED -> next == SEATED || next == COMPLETED || next == CANCELLED;
            case SEATED -> next == COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
