package com.legacy.runlog.dto;

/*
 * RunLogCreateResult
 * ─────────────────────────────────────────────
 * ✔ 기능: create 결과를 "신규 생성인지/기존 반환인지" 구분하기 위한 래퍼
 * ✔ 목적:
 *   - 멱등(runId)에서 "중복 POST"는 200 OK로,
 *   - "신규 저장"은 201 Created로 응답하기 위함
 */
public class RunLogCreateResult {

    private final boolean created;
    private final RunLogResponse body;

    public RunLogCreateResult(boolean created, RunLogResponse body) {
        this.created = created;
        this.body = body;
    }

    public boolean isCreated() { return created; }
    public RunLogResponse getBody() { return body; }
}