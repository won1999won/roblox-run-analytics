import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

const API_BASE = "http://localhost:8080";

/**
 * ✅ durationSec 포맷
 */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

/**
 * ✅ KST 포맷
 */
function formatKST(iso) {
  const d = new Date(iso);
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

/**
 * ✅ picksJson 파싱
 * - 백엔드에는 TEXT로 들어가고, 안에는 JSON 문자열이 들어있음
 * - 문자열이 비었거나 깨져도 화면이 죽지 않게 방어
 */
function safeParsePicks(picksJson) {
  try {
    if (!picksJson) return [];
    const parsed = JSON.parse(picksJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * RunDetail.jsx
 *
 * ✅ 기능
 * - /api/runs/{id} 단건 조회
 * - picksJson(업그레이드/선택 로그)을 파싱해서 보기 좋게 표시
 * - JSON 원본 토글(개발/운영툴 느낌 강화)
 *
 * ✅ 포트폴리오 포인트
 * - “한 판을 분석 가능한 형태로 보여준다” = 운영 관점 설계 능력으로 보임
 */
export default function RunDetail() {
  const nav = useNavigate();
  const { id } = useParams();

  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [showRaw, setShowRaw] = useState(false);

  async function loadOne() {
    setError("");
    setRun(null);

    try {
      const res = await fetch(`${API_BASE}/api/runs/${id}`);
      if (res.status === 404) {
        setError("해당 ID의 런 기록이 없습니다. (404)");
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRun(data);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    loadOne();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const picks = useMemo(() => (run ? safeParsePicks(run.picksJson) : []), [run]);

  if (error) {
    return (
      <div style={{ padding: 24, fontFamily: "system-ui", color: "#eee", background: "#111", minHeight: "100vh" }}>
        <h2 style={{ marginTop: 0 }}>런 상세</h2>
        <div style={{ color: "crimson", marginBottom: 12 }}>{error}</div>
        <button onClick={() => nav("/")} style={{ padding: "8px 12px", cursor: "pointer" }}>
          ← 대시보드로
        </button>
      </div>
    );
  }

  if (!run) {
    return (
      <div style={{ padding: 24, fontFamily: "system-ui", color: "#eee", background: "#111", minHeight: "100vh" }}>
        <h2 style={{ marginTop: 0 }}>런 상세</h2>
        <div style={{ opacity: 0.8 }}>불러오는 중...</div>
      </div>
    );
  }

  const isClear = run.result === "CLEAR";
  const resultColor = isClear ? "#22c55e" : "#ef4444";

  return (
    <div style={{ padding: 24, fontFamily: "system-ui", color: "#eee", background: "#111", minHeight: "100vh" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button onClick={() => nav("/")} style={{ padding: "8px 12px", cursor: "pointer" }}>
          ← 대시보드로
        </button>
        <button onClick={loadOne} style={{ padding: "8px 12px", cursor: "pointer" }}>
          새로고침
        </button>
      </div>

      <h1 style={{ marginTop: 16, marginBottom: 6 }}>런 상세 #{run.id}</h1>
      <div style={{ opacity: 0.75, marginBottom: 16 }}>
        단건 조회 API 기반으로 “한 판”을 분석하는 화면입니다.
      </div>

      {/* ✅ 요약 카드 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(220px, 1fr))", gap: 12 }}>
        <div style={{ border: "1px solid #333", borderRadius: 12, padding: 14, background: "#161616" }}>
          <div style={{ opacity: 0.7, marginBottom: 6 }}>결과</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: resultColor }}>{run.result}</div>
        </div>

        <div style={{ border: "1px solid #333", borderRadius: 12, padding: 14, background: "#161616" }}>
          <div style={{ opacity: 0.7, marginBottom: 6 }}>플레이 시간</div>
          <div style={{ fontSize: 24, fontWeight: 900 }}>{formatTime(run.durationSec)}</div>
        </div>

        <div style={{ border: "1px solid #333", borderRadius: 12, padding: 14, background: "#161616" }}>
          <div style={{ opacity: 0.7, marginBottom: 6 }}>슬롯</div>
          <div style={{ fontWeight: 800 }}>{run.slot1} / {run.slot2}</div>
        </div>

        <div style={{ border: "1px solid #333", borderRadius: 12, padding: 14, background: "#161616" }}>
          <div style={{ opacity: 0.7, marginBottom: 6 }}>생성 시각(KST)</div>
          <div style={{ fontWeight: 800 }}>{formatKST(run.createdAt)}</div>
        </div>
      </div>

      {/* ✅ 플레이어 정보 */}
      <div style={{ marginTop: 14, border: "1px solid #333", borderRadius: 12, padding: 14, background: "#141414" }}>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>플레이어</div>
        <div style={{ opacity: 0.85 }}>
          {run.robloxName} ({run.robloxUserId})
        </div>
      </div>

      {/* ✅ picks 분석 */}
      <div style={{ marginTop: 14, border: "1px solid #333", borderRadius: 12, padding: 14, background: "#141414" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div style={{ fontWeight: 900 }}>업그레이드/선택 로그 (picksJson)</div>
          <button
            onClick={() => setShowRaw((v) => !v)}
            style={{ padding: "6px 10px", cursor: "pointer" }}
          >
            {showRaw ? "원본 숨기기" : "원본 JSON 보기"}
          </button>
        </div>

        <div style={{ marginTop: 10 }}>
          {picks.length === 0 ? (
            <div style={{ opacity: 0.7 }}>선택 로그가 없습니다.</div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {picks.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    border: "1px solid #2a2a2a",
                    background: "#1a1a1a",
                    fontWeight: 800,
                  }}
                >
                  {String(p)}
                </div>
              ))}
            </div>
          )}
        </div>

        {showRaw && (
          <pre
            style={{
              marginTop: 12,
              padding: 12,
              background: "#0f0f0f",
              border: "1px solid #222",
              borderRadius: 10,
              overflow: "auto",
              maxHeight: 240,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              color: "#cbd5e1",
            }}
          >
{run.picksJson || "null"}
          </pre>
        )}
      </div>
    </div>
  );
}