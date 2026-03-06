package com.legacy.runlog.service;

import com.legacy.runlog.domain.RunLog;
import com.legacy.runlog.dto.RunLogCreateRequest;
import com.legacy.runlog.dto.RunLogResponse;
import com.legacy.runlog.dto.RunStatsResponse;
import com.legacy.runlog.repo.RunLogRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class RunLogService {

    private final RunLogRepository repo;

    public RunLogService(RunLogRepository repo) {
        this.repo = repo;
    }

    /*
     * CreateResult
     * ─────────────────────────────────────────────
     * ✔ 기능: create 요청 결과가 "신규 생성"인지 "중복 반환"인지 컨트롤러가 판단하도록 제공
     */
    public record CreateResult(boolean created, RunLogResponse response) {
        public boolean isCreated() { return created; }
    }

    /*
     * toResponse(entity)
     * ─────────────────────────────────────────────
     * ✔ 기능: RunLog 엔티티 → RunLogResponse DTO 변환
     */
    private RunLogResponse toResponse(RunLog entity) {
        return new RunLogResponse(
                entity.getId(),
                entity.getRunId(),
                entity.getRobloxUserId(),
                entity.getRobloxName(),
                entity.getResult(),
                entity.getDurationSec(),
                entity.getSlot1(),
                entity.getSlot2(),
                entity.getPicksJson(),
                entity.getCreatedAt()
        );
    }

    /*
     * normalizeResult(result)
     * ─────────────────────────────────────────────
     * ✔ 기능: result 파라미터 정규화
     */
    private String normalizeResult(String result) {
        if (result == null) return null;
        String r = result.trim().toUpperCase();
        if (r.equals("CLEAR") || r.equals("DEATH")) return r;
        return null;
    }

    /*
     * normalizeQ(q)
     * ─────────────────────────────────────────────
     * ✔ 기능: q 파라미터 정규화
     */
    private String normalizeQ(String q) {
        if (q == null) return "";
        return q.trim();
    }

    /*
     * tryParseUserId(q)
     * ─────────────────────────────────────────────
     * ✔ 기능: q가 숫자면 Long으로 파싱해서 반환, 아니면 null
     */
    private Long tryParseUserId(String q) {
        if (q == null || q.isBlank()) return null;
        try {
            return Long.parseLong(q);
        } catch (NumberFormatException ignore) {
            return null;
        }
    }

    /*
     * normalizeRunId(runId)
     * ─────────────────────────────────────────────
     * ✔ 기능: runId 정리
     */
    private String normalizeRunId(String runId) {
        if (runId == null) return null;
        String t = runId.trim();
        return t.isEmpty() ? null : t;
    }

    /*
     * buildSpec(q, result)
     * ─────────────────────────────────────────────
     * ✔ 기능: 검색(q) + 결과 필터(result)를 JPA Specification으로 조합
     */
    private org.springframework.data.jpa.domain.Specification<RunLog> buildSpec(String q, String result) {
        final String qTrim = normalizeQ(q);
        final String rNorm = normalizeResult(result);

        return (root, query, cb) -> {
            List<Predicate> ands = new ArrayList<>();

            if (rNorm != null) {
                ands.add(cb.equal(root.get("result"), rNorm));
            }

            if (!qTrim.isEmpty()) {
                List<Predicate> ors = new ArrayList<>();
                ors.add(cb.like(cb.lower(root.get("robloxName")), "%" + qTrim.toLowerCase() + "%"));

                Long uid = tryParseUserId(qTrim);
                if (uid != null) {
                    ors.add(cb.equal(root.get("robloxUserId"), uid));
                }

                ands.add(cb.or(ors.toArray(new Predicate[0])));
            }

            if (ands.isEmpty()) return cb.conjunction();
            return cb.and(ands.toArray(new Predicate[0]));
        };
    }

    /*
     * safeSort(sortKey, sortDir)
     * ─────────────────────────────────────────────
     * ✔ 기능: 허용된 컬럼만 정렬키로 사용
     */
    private Sort safeSort(String sortKey, String sortDir) {
        String key = (sortKey == null) ? "createdAt" : sortKey.trim();
        String dir = (sortDir == null) ? "desc" : sortDir.trim().toLowerCase();

        if (!key.equals("createdAt") && !key.equals("id") && !key.equals("durationSec")) {
            key = "createdAt";
        }

        Sort.Direction direction = dir.equals("asc") ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(direction, key);
    }

    /* =========================
       ✅ CREATE (멱등)
    ========================= */

    /*
     * createIdempotent(req)
     * ─────────────────────────────────────────────
     * ✔ 기능: 런 기록 1건 생성(멱등)
     * ✔ 규칙:
     *   - runId가 없으면 서버에서 UUID 생성(개발 편의)
     *   - 같은 runId가 이미 있으면 기존 row 반환 (created=false)
     *   - 없으면 새로 저장 (created=true)
     */
    @Transactional
    public CreateResult createIdempotent(RunLogCreateRequest req) {
        String runId = normalizeRunId(req.getRunId());

        if (runId == null) {
            runId = UUID.randomUUID().toString();
        }

        var existing = repo.findByRunId(runId);
        if (existing.isPresent()) {
            return new CreateResult(false, toResponse(existing.get()));
        }

        RunLog saved = repo.save(new RunLog(
                runId,
                req.getRobloxUserId(),
                req.getRobloxName(),
                req.getResult(),
                req.getDurationSec(),
                req.getSlot1(),
                req.getSlot2(),
                req.getPicksJson()
        ));

        return new CreateResult(true, toResponse(saved));
    }

    /* =========================
       LIST / PAGE / GET ONE
    ========================= */

    @Transactional(readOnly = true)
    public List<RunLogResponse> listRecent(int limit) {
        int safe = Math.min(Math.max(limit, 1), 200);
        return repo.findAllByOrderByCreatedAtDesc(PageRequest.of(0, safe))
                .map(this::toResponse)
                .getContent();
    }

    @Transactional(readOnly = true)
    public List<RunLogResponse> listRecentFiltered(int limit, String q, String result) {
        int safe = Math.min(Math.max(limit, 1), 500);
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");

        Page<RunLog> page = repo.findAll(buildSpec(q, result), PageRequest.of(0, safe, sort));
        return page.map(this::toResponse).getContent();
    }

    @Transactional(readOnly = true)
    public Page<RunLogResponse> listPage(int page, int size, String q, String result, String sortKey, String sortDir) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);

        Sort sort = safeSort(sortKey, sortDir);
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);

        return repo.findAll(buildSpec(q, result), pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public RunLogResponse getOne(Long id) {
        RunLog entity = repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "RunLog not found: " + id));
        return toResponse(entity);
    }

    /* =========================
       ✅ STATS
    ========================= */

    @Transactional(readOnly = true)
    public RunStatsResponse getStats(String q, String result) {
        String qTrim = normalizeQ(q);
        boolean hasQ = !qTrim.isEmpty();
        String nameLike = "%" + qTrim.toLowerCase() + "%";
        Long userId = tryParseUserId(qTrim);

        String rNorm = normalizeResult(result);

        long total = repo.countForStats(rNorm, hasQ, nameLike, userId);
        long clear = repo.countForStats("CLEAR", hasQ, nameLike, userId);
        long death = repo.countForStats("DEATH", hasQ, nameLike, userId);

        Double avg = repo.avgDurationForStats(rNorm, hasQ, nameLike, userId);
        int avgSec = (avg == null) ? 0 : (int) Math.round(avg);

        Instant since = Instant.now().minus(24, ChronoUnit.HOURS);
        long last24h = repo.countLast24hForStats(since, rNorm, hasQ, nameLike, userId);

        double clearRate = (total == 0) ? 0.0 : (clear * 100.0) / total;

        return new RunStatsResponse(total, clear, death, clearRate, avgSec, last24h);
    }
}