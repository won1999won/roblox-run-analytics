package com.legacy.runlog.repo;

import com.legacy.runlog.domain.RunLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface RunLogRepository extends JpaRepository<RunLog, Long>, JpaSpecificationExecutor<RunLog> {

    /*
     * findAllByOrderByCreatedAtDesc(Pageable pageable)
     * ─────────────────────────────────────────────
     * ✔ 기능: 최신 생성시각(createdAt) 기준으로 런 로그를 내림차순 조회
     * ✔ 사용처: "그냥 최근 N개만" 빠르게 볼 때 사용(기존 호환)
     */
    Page<RunLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /*
     * findByRunId(runId)
     * ─────────────────────────────────────────────
     * ✔ 기능: 멱등 처리 핵심 조회
     * ✔ 목적: 같은 runId로 재전송되면 기존 row를 반환해서 중복 저장 방지
     */
    Optional<RunLog> findByRunId(String runId);

    /*
     * 아래 3개는 /api/runs/stats 용 "집계 쿼리"
     * ─────────────────────────────────────────────
     * ✔ 목표: 서버가 DB에서 바로 count/avg/last24h를 계산해서 프론트에 제공
     * ✔ 검색(q) 동작:
     *   - robloxName LIKE %q% (대소문자 무시)
     *   - q가 숫자로 파싱되면 robloxUserId == userId 도 OR로 포함
     *
     * ✔ 조건 변수:
     *   - hasQ: q가 비었으면 검색 조건을 아예 끔
     *   - nameLike: "%q%" 형태로 전달
     *   - userId: q가 숫자일 때만 값이 들어감(아니면 null)
     *   - result: "CLEAR"/"DEATH"만 유효, 아니면 null로 전달해서 필터 끔
     */

    @Query("""
        select count(r)
        from RunLog r
        where (:result is null or r.result = :result)
          and (
                :hasQ = false
                or lower(r.robloxName) like :nameLike
                or (:userId is not null and r.robloxUserId = :userId)
          )
    """)
    long countForStats(
            @Param("result") String result,
            @Param("hasQ") boolean hasQ,
            @Param("nameLike") String nameLike,
            @Param("userId") Long userId
    );

    @Query("""
        select avg(r.durationSec)
        from RunLog r
        where (:result is null or r.result = :result)
          and (
                :hasQ = false
                or lower(r.robloxName) like :nameLike
                or (:userId is not null and r.robloxUserId = :userId)
          )
    """)
    Double avgDurationForStats(
            @Param("result") String result,
            @Param("hasQ") boolean hasQ,
            @Param("nameLike") String nameLike,
            @Param("userId") Long userId
    );

    @Query("""
        select count(r)
        from RunLog r
        where r.createdAt >= :since
          and (:result is null or r.result = :result)
          and (
                :hasQ = false
                or lower(r.robloxName) like :nameLike
                or (:userId is not null and r.robloxUserId = :userId)
          )
    """)
    long countLast24hForStats(
            @Param("since") Instant since,
            @Param("result") String result,
            @Param("hasQ") boolean hasQ,
            @Param("nameLike") String nameLike,
            @Param("userId") Long userId
    );
}