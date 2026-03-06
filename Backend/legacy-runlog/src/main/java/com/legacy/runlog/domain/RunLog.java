package com.legacy.runlog.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
        name = "run_logs",
        indexes = {
                /*
                 * idx_run_created_at
                 * ─────────────────────────────────────────────
                 * ✔ 기능: created_at 기준 정렬/최근 조회 성능 개선
                 * ✔ 주의: DB 컬럼명(created_at)과 매칭되게 createdAt에 @Column(name="created_at")를 지정함
                 */
                @Index(name = "idx_run_created_at", columnList = "created_at"),

                /*
                 * idx_run_run_id
                 * ─────────────────────────────────────────────
                 * ✔ 기능: run_id 조회 성능 개선 (멱등 처리 핵심 키)
                 */
                @Index(name = "idx_run_run_id", columnList = "run_id")
        }
)
public class RunLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /*
     * runId
     * ─────────────────────────────────────────────
     * ✔ 기능: "런 1회"를 식별하는 멱등 키
     * ✔ 목적: Roblox 재시도(큐/리트라이)로 같은 런이 여러 번 POST되어도 DB 중복 저장 방지
     * ✔ 형태: UUID(36)
     */
    @Column(name = "run_id", nullable = false, length = 36, unique = true)
    private String runId;

    @Column(nullable = false)
    private Long robloxUserId;

    @Column(nullable = false, length = 64)
    private String robloxName;

    @Column(nullable = false, length = 16)
    private String result; // CLEAR / DEATH

    @Column(nullable = false)
    private Integer durationSec;

    @Column(nullable = false, length = 64)
    private String slot1; // IRON_PILEBUNKER, etc

    @Column(nullable = false, length = 64)
    private String slot2;

    @Column(columnDefinition = "TEXT")
    private String picksJson; // 보상 선택 내역(JSON 문자열)

    /*
     * createdAt
     * ─────────────────────────────────────────────
     * ✔ 기능: 생성 시각
     * ✔ 주의: 인덱스/스키마 일관성을 위해 DB 컬럼명을 created_at로 고정
     */
    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected RunLog() {}

    public RunLog(
            String runId,
            Long robloxUserId,
            String robloxName,
            String result,
            Integer durationSec,
            String slot1,
            String slot2,
            String picksJson
    ) {
        this.runId = runId;
        this.robloxUserId = robloxUserId;
        this.robloxName = robloxName;
        this.result = result;
        this.durationSec = durationSec;
        this.slot1 = slot1;
        this.slot2 = slot2;
        this.picksJson = picksJson;
        this.createdAt = Instant.now();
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