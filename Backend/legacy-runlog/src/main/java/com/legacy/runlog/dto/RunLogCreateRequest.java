package com.legacy.runlog.dto;

import jakarta.validation.constraints.*;

public class RunLogCreateRequest {

    /*
     * runId
     * ─────────────────────────────────────────────
     * ✔ 기능: Roblox가 “런 1회”마다 만들어 보내는 멱등 키(UUID)
     * ✔ 목적: 같은 런이 재전송되어도 DB 중복 저장 방지
     * ✔ 운영 권장: Roblox가 반드시 runId를 보내도록 하고, 서버는 멱등 처리
     * ✔ 개발 편의: runId가 비면 서버에서 UUID를 생성해서 저장(테스트/임시 클라 대비)
     */
    @Size(max = 36)
    private String runId;

    @NotNull
    private Long robloxUserId;

    @NotBlank
    @Size(max = 64)
    private String robloxName;

    @NotBlank
    @Pattern(regexp = "CLEAR|DEATH")
    private String result;

    @NotNull
    @Min(1)
    @Max(99999)
    private Integer durationSec;

    @NotBlank
    @Size(max = 64)
    private String slot1;

    @NotBlank
    @Size(max = 64)
    private String slot2;

    // 선택 내역(간단히 문자열로 받음: JSON 문자열 권장)
    private String picksJson;

    public String getRunId() { return runId; }
    public void setRunId(String runId) { this.runId = runId; }

    public Long getRobloxUserId() { return robloxUserId; }
    public void setRobloxUserId(Long robloxUserId) { this.robloxUserId = robloxUserId; }

    public String getRobloxName() { return robloxName; }
    public void setRobloxName(String robloxName) { this.robloxName = robloxName; }

    public String getResult() { return result; }
    public void setResult(String result) { this.result = result; }

    public Integer getDurationSec() { return durationSec; }
    public void setDurationSec(Integer durationSec) { this.durationSec = durationSec; }

    public String getSlot1() { return slot1; }
    public void setSlot1(String slot1) { this.slot1 = slot1; }

    public String getSlot2() { return slot2; }
    public void setSlot2(String slot2) { this.slot2 = slot2; }

    public String getPicksJson() { return picksJson; }
    public void setPicksJson(String picksJson) { this.picksJson = picksJson; }
}