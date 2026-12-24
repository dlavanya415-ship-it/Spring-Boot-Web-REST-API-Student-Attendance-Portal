package com.portal.attendance.model;

import com.fasterxml.jackson.annotation.JsonIgnore;

import java.time.LocalDate;

public record AttendanceRecord(
        long id,
        String studentId,
        String studentName,
        String department,
        String courseCode,
        AttendanceStatus status,
        double attendancePct,
        int sessionsAttended,
        int sessionsTotal,
        LocalDate lastMarkedDate,
        String advisor,
        @JsonIgnore String searchIndex
) {
}
