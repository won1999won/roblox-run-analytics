package com.legacy.runlog.dto;

import java.time.Instant;

public class RunLogResponse {

    private Long id;

    /*
     * runId
     * ─────────────────────────────────────────────
     * ✔ 기능: 런 1회 식별용 멱등 키
     * ✔ 목적: 운영 디버깅/중복 방지 확인, Roblox 재시도 분석에 유용
     */
    private String runId;

    private Long robloxUserId;
    private String robloxName;
    private String result;
    private Integer durationSec;
    private String slot1;
    private String slot2;
    private String picksJson;
    private Instant createdAt;

    public RunLogResponse(
            Long id,
            String runId,
            Long robloxUserId,
            String robloxName,
            String result,
            Integer durationSec,
            String slot1,
            String slot2,
            String picksJson,
            Instant createdAt
    ) {
        this.id = id;
        this.runId = runId;
        this.robloxUserId = robloxUserId;
        this.robloxName = robloxName;
        this.result = result;
        this.durationSec = durationSec;
        this.slot1 = slot1;
        this.slot2 = slot2;
        this.picksJson = picksJson;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getRunId() { return runId; }
    public Long getRobloxUserId() { return robloxUserId; }
    public String getRobloxName() { return robloxName; }
    public String getResult() { return result; }
    public Integer getDurationSec() { return durationSec; }
    public String getSlot1() { return slot1; }
    public String getSlot2() { return slot2; }
    public String getPicksJson() { return picksJson; }
    public Instant getCreatedAt() { return createdAt; }
}