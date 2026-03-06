package com.legacy.runlog.web;

import com.legacy.runlog.dto.RunLogCreateRequest;
import com.legacy.runlog.dto.RunLogResponse;
import com.legacy.runlog.dto.RunStatsResponse;
import com.legacy.runlog.service.RunLogService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;

/*
 * RunLogController
 * ─────────────────────────────────────────────
 * ✔ 기능:
 *   - POST /api/runs         : 런 로그 생성(멱등)
 *   - GET  /api/runs         : 최근 N개(필터 옵션)
 *   - GET  /api/runs/page    : 서버 페이징 + 검색/필터 + 정렬
 *   - GET  /api/runs/stats   : KPI 통계(서버 집계)
 *   - GET  /api/runs/{id}    : 상세
 *   - GET  /api/health       : 헬스체크
 */
@RestController
@RequestMapping("/api")
public class RunLogController {

    private final RunLogService service;

    public RunLogController(RunLogService service) {
        this.service = service;
    }

    /*
     * health()
     * ─────────────────────────────────────────────
     * ✔ 기능: 서버 상태 체크
     * ✔ URL: GET /api/health
     */
    @GetMapping("/health")
    public String health() {
        return "OK";
    }

    /*
     * create(req)
     * ─────────────────────────────────────────────
     * ✔ 기능: 런 기록 1건 생성(멱등)
     * ✔ 응답:
     *   - 신규 생성: 201 Created + Location 헤더(/api/runs/{id})
     *   - 중복(runId 존재): 200 OK
     */
    @PostMapping("/runs")
    public ResponseEntity<RunLogResponse> create(@Valid @RequestBody RunLogCreateRequest req) {
        RunLogService.CreateResult r = service.createIdempotent(req);

        if (r.isCreated()) {
            URI location = URI.create("/api/runs/" + r.response().getId());
            return ResponseEntity.created(location).body(r.response());
        }
        return ResponseEntity.ok(r.response());
    }

    /*
     * list(limit, q, result)
     * ─────────────────────────────────────────────
     * ✔ 기능: (호환용) 최신 런 기록을 limit개 조회
     * ✔ 추가: q/result를 주면 서버에서 검색/필터까지 적용한 "최근 N개"를 반환
     */
    @GetMapping("/runs")
    public List<RunLogResponse> list(
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String result
    ) {
        boolean hasQ = q != null && !q.trim().isEmpty();
        boolean hasR = result != null && !result.trim().isEmpty();

        if (hasQ || hasR) {
            return service.listRecentFiltered(limit, q, result);
        }
        return service.listRecent(limit);
    }

    /*
     * listPage(page,size,q,result,sortKey,sortDir)
     * ─────────────────────────────────────────────
     * ✔ 기능: 테이블용 서버 페이징 + 검색/필터 + 정렬
     */
    @GetMapping("/runs/page")
    public Page<RunLogResponse> listPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String result,
            @RequestParam(defaultValue = "createdAt") String sortKey,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return service.listPage(page, size, q, result, sortKey, sortDir);
    }

    /*
     * stats(q, result)
     * ─────────────────────────────────────────────
     * ✔ 기능: KPI 통계(서버 집계)
     */
    @GetMapping("/runs/stats")
    public RunStatsResponse stats(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String result
    ) {
        return service.getStats(q, result);
    }

    /*
     * getOne(id)
     * ─────────────────────────────────────────────
     * ✔ 기능: 런 기록 단건(상세) 조회
     * ✔ URL: GET /api/runs/{id}
     */
    @GetMapping("/runs/{id}")
    public RunLogResponse getOne(@PathVariable Long id) {
        return service.getOne(id);
    }
}