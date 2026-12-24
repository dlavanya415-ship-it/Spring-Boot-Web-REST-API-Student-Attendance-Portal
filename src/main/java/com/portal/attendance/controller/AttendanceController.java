package com.portal.attendance.controller;

import com.portal.attendance.config.AttendanceProperties;
import com.portal.attendance.model.AttendanceMetaResponse;
import com.portal.attendance.model.AttendancePageResponse;
import com.portal.attendance.service.AttendanceStoreService;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping(path = "/api/v1/attendance", produces = MediaType.APPLICATION_JSON_VALUE)
public class AttendanceController {

    private final AttendanceStoreService storeService;
    private final AttendanceProperties properties;

    public AttendanceController(AttendanceStoreService storeService, AttendanceProperties properties) {
        this.storeService = storeService;
        this.properties = properties;
    }

    @GetMapping
    public AttendancePageResponse listAttendance(
            @RequestParam(required = false)
            @Size(max = 64, message = "must not exceed 64 characters")
            @Pattern(regexp = "^[A-Za-z0-9 &_-]*$", message = "contains unsupported characters")
            String department,

            @RequestParam(required = false)
            @Size(max = 16, message = "must not exceed 16 characters")
            String status,

            @RequestParam(required = false)
            String q,

            @RequestParam(required = false)
            @DecimalMin(value = "0.0", message = "must be at least 0.0")
            @DecimalMax(value = "100.0", message = "must not exceed 100.0")
            Double minPct,

            @RequestParam(defaultValue = "1")
            @Min(value = 1, message = "must be at least 1")
            int page,

            @RequestParam(required = false)
            @Min(value = 1, message = "must be at least 1")
            Integer pageSize,

            @RequestParam(defaultValue = "id")
            @Size(max = 32, message = "must not exceed 32 characters")
            String sortBy,

            @RequestParam(defaultValue = "asc")
            @Size(max = 8, message = "must not exceed 8 characters")
            String direction
    ) {
        int resolvedPageSize = pageSize != null ? pageSize : properties.defaultPageSize();
        return storeService.query(
                department,
                status,
                q,
                minPct,
                page,
                resolvedPageSize,
                sortBy,
                direction
        );
    }

    @GetMapping("/meta")
    public AttendanceMetaResponse metadata() {
        return storeService.metadata();
    }
}
