package com.legacy.runlog.web.error;

import java.time.Instant;
import java.util.Map;

/*
 * ErrorResponse
 * ─────────────────────────────────────────────
 * ✔ 기능: 서버 에러 응답을 통일된 JSON 형태로 반환
 * ✔ 포맷:
 *   {
 *     "timestamp": "...",
 *     "status": 400,
 *     "error": "Bad Request",
 *     "message": "Validation failed",
 *     "path": "/api/runs",
 *     "details": { ... }   // 선택
 *   }
 */
public class ErrorResponse {

    private Instant timestamp;
    private int status;
    private String error;
    private String message;
    private String path;
    private Map<String, Object> details;

    public ErrorResponse(Instant timestamp, int status, String error, String message, String path, Map<String, Object> details) {
        this.timestamp = timestamp;
        this.status = status;
        this.error = error;
        this.message = message;
        this.path = path;
        this.details = details;
    }

    public Instant getTimestamp() { return timestamp; }
    public int getStatus() { return status; }
    public String getError() { return error; }
    public String getMessage() { return message; }
    public String getPath() { return path; }
    public Map<String, Object> getDetails() { return details; }
}