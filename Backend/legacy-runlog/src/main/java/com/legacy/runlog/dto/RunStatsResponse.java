package com.legacy.runlog.dto;

/*
 * RunStatsResponse
 * ─────────────────────────────────────────────
 * ✔ 기능: /api/runs/stats 응답 DTO
 * ✔ 포함값:
 *   - total: 전체 런 수
 *   - clear/death: 결과별 런 수
 *   - clearRate: 클리어율(%)
 *   - avgDurationSec: 평균 플레이 시간(초)
 *   - last24h: 최근 24시간 런 수
 */
public class RunStatsResponse {

    private long total;
    private long clear;
    private long death;
    private double clearRate;
    private int avgDurationSec;
    private long last24h;

    public RunStatsResponse(long total, long clear, long death, double clearRate, int avgDurationSec, long last24h) {
        this.total = total;
        this.clear = clear;
        this.death = death;
        this.clearRate = clearRate;
        this.avgDurationSec = avgDurationSec;
        this.last24h = last24h;
    }

    public long getTotal() { return total; }
    public long getClear() { return clear; }
    public long getDeath() { return death; }
    public double getClearRate() { return clearRate; }
    public int getAvgDurationSec() { return avgDurationSec; }
    public long getLast24h() { return last24h; }
}