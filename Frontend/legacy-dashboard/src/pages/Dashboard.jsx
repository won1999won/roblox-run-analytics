import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = "http://localhost:8080";

/**
 * ✅ 시간 포맷
 * - durationSec(초) → "Xm Ys"
 */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

/**
 * ✅ KST 날짜 표시
 * - createdAt(UTC ISO)를 한국 시간으로 보기 좋게 변환
 */
function formatKST(iso) {
  const d = new Date(iso);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

/**
 * Dashboard.jsx
 *
 * ✅ 기능
 * - 런 목록 조회 + 검색/필터 + 표 렌더링
 * - (오늘 핵심) 특정 런을 클릭하면 상세 페이지로 이동
 *
 * ✅ 포트폴리오 포인트
 * - “목록 → 상세” UX를 제공하면, 단순 테이블이 아니라 운영툴 느낌이 난다.
 */
export default function Dashboard() {
  const nav = useNavigate();

  const [runs, setRuns] = useState([]);
  const [error, setError] = useState("");

  // 검색/필터 (기존 UI에 맞춰 확장 가능)
  const [q, setQ] = useState("");
  const [resultFilter, setResultFilter] = useState("ALL"); // ALL | CLEAR | DEATH

  async function loadRuns() {
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/runs?limit=50`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRuns(data);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    loadRuns();
  }, []);

  /**
   * ✅ 필터/검색 적용된 목록
   * - q: robloxName or userId or id 매칭
   * - resultFilter: CLEAR/DEATH 필터
   */
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return runs.filter((r) => {
      const matchQ =
        qq.length === 0 ||
        String(r.id).includes(qq) ||
        String(r.robloxUserId).includes(qq) ||
        String(r.robloxName || "").toLowerCase().includes(qq);

      const matchResult = resultFilter === "ALL" || r.result === resultFilter;
      return matchQ && matchResult;
    });
  }, [runs, q, resultFilter]);

  /**
   * ✅ 상세 페이지로 이동
   * - /runs/:id
   */
  function goDetail(id) {
    nav(`/runs/${id}`);
  }

  return (
    <div style={{ padding: 24, fontFamily: "system-ui", color: "#eee", background: "#111", minHeight: "100vh" }}>
      <h1 style={{ marginBottom: 6 }}>전승 Run Dashboard</h1>
      <div style={{ marginBottom: 16, opacity: 0.75 }}>
        Roblox 런 기록(클리어/사망, 전승 로드아웃, 시간)을 조회합니다.
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={loadRuns} style={{ padding: "8px 12px", cursor: "pointer" }}>
          새로고침
        </button>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="유저명/ID/런ID 검색"
          style={{ padding: "8px 10px", minWidth: 240 }}
        />

        <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} style={{ padding: "8px 10px" }}>
          <option value="ALL">전체</option>
          <option value="CLEAR">CLEAR</option>
          <option value="DEATH">DEATH</option>
        </select>

        <div style={{ opacity: 0.8 }}>표시: {filtered.length} / {runs.length}</div>
      </div>

      {error && (
        <div style={{ marginTop: 12, color: "crimson" }}>
          에러: {error}
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        {filtered.length === 0 ? (
          <div style={{ opacity: 0.7 }}>데이터가 없습니다.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid #333" }}>
                <th style={{ padding: 10 }}>ID</th>
                <th style={{ padding: 10 }}>유저</th>
                <th style={{ padding: 10 }}>결과</th>
                <th style={{ padding: 10 }}>시간</th>
                <th style={{ padding: 10 }}>슬롯1</th>
                <th style={{ padding: 10 }}>슬롯2</th>
                <th style={{ padding: 10 }}>생성시각(KST)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const isClear = r.result === "CLEAR";
                const resultColor = isClear ? "#22c55e" : "#ef4444";

                return (
                  <tr
                    key={r.id}
                    onClick={() => goDetail(r.id)}
                    style={{
                      borderBottom: "1px solid #222",
                      cursor: "pointer",
                      background: "transparent",
                    }}
                    title="클릭하면 상세로 이동"
                  >
                    <td style={{ padding: 10, textDecoration: "underline" }}>{r.id}</td>
                    <td style={{ padding: 10 }}>
                      {r.robloxName} ({r.robloxUserId})
                    </td>
                    <td style={{ padding: 10, fontWeight: 800, color: resultColor }}>
                      {r.result}
                    </td>
                    <td style={{ padding: 10 }}>{formatTime(r.durationSec)}</td>
                    <td style={{ padding: 10 }}>{r.slot1}</td>
                    <td style={{ padding: 10 }}>{r.slot2}</td>
                    <td style={{ padding: 10 }}>{formatKST(r.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ marginTop: 18, opacity: 0.7 }}>
        다음 단계: 상세 페이지에서 업그레이드/선택 로그를 더 풍부하게 시각화.
      </div>
    </div>
  );
}