package com.portal.attendance.controller;

import com.portal.attendance.model.ApiErrorResponse;
import com.portal.attendance.service.InputSanitizer;
import com.portal.attendance.service.InvalidQueryException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(InvalidQueryException.class)
    public ResponseEntity<ApiErrorResponse> handleInvalidQuery(
            InvalidQueryException ex,
            HttpServletRequest request
    ) {
        ApiErrorResponse.FieldViolation violation = new ApiErrorResponse.FieldViolation(
                ex.getField(),
                ex.getRejectedValue(),
                ex.getReason()
        );
        return buildBadRequest(
                "INVALID_QUERY_PARAMETER",
                "One or more query parameters failed validation.",
                request.getRequestURI(),
                List.of(violation)
        );
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        List<ApiErrorResponse.FieldViolation> violations = ex.getConstraintViolations().stream()
                .map(this::toViolation)
                .toList();
        return buildBadRequest(
                "VALIDATION_FAILED",
                "Request query parameters failed constraint validation.",
                request.getRequestURI(),
                violations
        );
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodValidation(
            HandlerMethodValidationException ex,
            HttpServletRequest request
    ) {
        List<ApiErrorResponse.FieldViolation> violations = new ArrayList<>();
        ex.getParameterValidationResults().forEach(result -> {
            String paramName = result.getMethodParameter().getParameterName();
            String rejected = result.getArgument() != null
                    ? InputSanitizer.truncateForDisplay(String.valueOf(result.getArgument()))
                    : null;
            for (MessageSourceResolvable error : result.getResolvableErrors()) {
                violations.add(new ApiErrorResponse.FieldViolation(
                        paramName != null ? paramName : "parameter",
                        rejected,
                        error.getDefaultMessage() != null ? error.getDefaultMessage() : "invalid value"
                ));
            }
        });
        return buildBadRequest(
                "VALIDATION_FAILED",
                "Request query parameters failed validation.",
                request.getRequestURI(),
                violations
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        String expectedType = ex.getRequiredType() != null ? ex.getRequiredType().getSimpleName() : "valid type";
        ApiErrorResponse.FieldViolation violation = new ApiErrorResponse.FieldViolation(
                ex.getName(),
                ex.getValue() != null ? InputSanitizer.truncateForDisplay(String.valueOf(ex.getValue())) : null,
                "must be a valid " + expectedType
        );
        return buildBadRequest(
                "TYPE_MISMATCH",
                "A query parameter has an invalid value type.",
                request.getRequestURI(),
                List.of(violation)
        );
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiErrorResponse> handleMissingParam(
            MissingServletRequestParameterException ex,
            HttpServletRequest request
    ) {
        ApiErrorResponse.FieldViolation violation = new ApiErrorResponse.FieldViolation(
                ex.getParameterName(),
                null,
                "is required"
        );
        return buildBadRequest(
                "MISSING_PARAMETER",
                "A required query parameter is missing.",
                request.getRequestURI(),
                List.of(violation)
        );
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiErrorResponse> handleIllegalArgument(
            IllegalArgumentException ex,
            HttpServletRequest request
    ) {
        return buildBadRequest(
                "INVALID_ARGUMENT",
                "Request could not be processed due to invalid input.",
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldViolation("request", null, "invalid query argument"))
        );
    }

    private ApiErrorResponse.FieldViolation toViolation(ConstraintViolation<?> violation) {
        String field = "parameter";
        for (Path.Node node : violation.getPropertyPath()) {
            if (node.getName() != null && !node.getName().isBlank()) {
                field = node.getName();
            }
        }
        String rejected = violation.getInvalidValue() != null
                ? InputSanitizer.truncateForDisplay(String.valueOf(violation.getInvalidValue()))
                : null;
        return new ApiErrorResponse.FieldViolation(field, rejected, violation.getMessage());
    }

    private ResponseEntity<ApiErrorResponse> buildBadRequest(
            String code,
            String message,
            String path,
            List<ApiErrorResponse.FieldViolation> violations
    ) {
        ApiErrorResponse body = new ApiErrorResponse(
                Instant.now(),
                HttpStatus.BAD_REQUEST.value(),
                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                code,
                message,
                path,
                violations
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }
}
