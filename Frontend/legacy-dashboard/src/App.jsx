import { useEffect, useMemo, useRef, useState } from "react";
import { Routes, Route, Link, useNavigate, useParams } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_BASE;

/* =========================
   유틸 함수 영역
========================= */

/*
  formatTime(sec)
  ───────────────────────────────
  ✔ 기능: 초 단위를 "Xm Ys"로 변환
*/
function formatTime(sec) {
  const n = Number(sec || 0);
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${m}m ${s}s`;
}

/*
  toDate(iso)
  ───────────────────────────────
  ✔ 기능: ISO 문자열 → Date 객체
*/
function toDate(iso) {
  return new Date(iso);
}

/*
  toKstString(iso)
  ───────────────────────────────
  ✔ 기능: ISO(대개 UTC) 시간을 KST로 표시
*/
function toKstString(iso) {
  return new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
  });
}

/*
  kstDayKey(date)
  ───────────────────────────────
  ✔ 기능: KST 기준 YYYY-MM-DD 키 생성 (집계용)
*/
function kstDayKey(date) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/*
  lastNDaysKeys(n)
  ───────────────────────────────
  ✔ 기능: 오늘 포함 최근 n일 날짜키 배열 생성(KST 기준)
*/
function lastNDaysKeys(n) {
  const keys = [];
  const now = new Date();
  const base = new Date(now.getTime() + 9 * 60 * 60 * 1000);

  for (let i = 0; i < n; i++) {
    const dt = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() - i)
    );

    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    keys.push(`${y}-${m}-${d}`);
  }

  return keys.reverse();
}

/*
  isWithinLast24Hours(date)
  ───────────────────────────────
  ✔ 기능: date가 현재 기준 24시간 이내인지 판정
*/
function isWithinLast24Hours(date) {
  const now = Date.now();
  const diff = now - date.getTime();
  return diff >= 0 && diff <= 24 * 60 * 60 * 1000;
}

/*
  safeParseJson(str)
  ───────────────────────────────
  ✔ 기능: picksJson 같은 JSON 문자열을 안전하게 파싱
  ✔ 실패 시: [] 반환 (UI 깨짐 방지)
*/
function safeParseJson(str) {
  try {
    const v = JSON.parse(str);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/*
  csvEscape(value)
  ───────────────────────────────
  ✔ 기능: CSV 셀 안전 처리
*/
function csvEscape(value) {
  const s = value === null || value === undefined ? "" : String(value);
  const escaped = s.replace(/"/g, '""');
  const mustQuote = /[",\n\r]/.test(escaped);
  return mustQuote ? `"${escaped}"` : escaped;
}

/*
  downloadTextFile(filename, text)
  ───────────────────────────────
  ✔ 기능: 브라우저에서 텍스트 파일 다운로드 트리거
*/
function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

/*
  buildRunsCsv(rows)
  ───────────────────────────────
  ✔ 기능: RunLog 배열을 CSV 문자열로 변환
*/
function buildRunsCsv(rows) {
  const header = [
    "id",
    "robloxUserId",
    "robloxName",
    "result",
    "durationSec",
    "slot1",
    "slot2",
    "picksJson",
    "createdAtUtc",
    "createdAtKst",
  ];

  const lines = [];
  lines.push(header.join(","));

  for (const r of rows) {
    const line = [
      csvEscape(r.id),
      csvEscape(r.robloxUserId),
      csvEscape(r.robloxName),
      csvEscape(r.result),
      csvEscape(r.durationSec),
      csvEscape(r.slot1),
      csvEscape(r.slot2),
      csvEscape(r.picksJson ?? ""),
      csvEscape(r.createdAt),
      csvEscape(toKstString(r.createdAt)),
    ].join(",");
    lines.push(line);
  }

  return lines.join("\n");
}

/*
  buildRunsQuery({limit,q,result})
  ───────────────────────────────
  ✔ 기능: /api/runs 에 붙일 querystring 구성
  ✔ result=ALL이면 result 파라미터를 보내지 않음(서버 필터 오동작 방지)
*/
function buildRunsQuery({ limit, q, result }) {
  const params = new URLSearchParams();
  if (limit !== null && limit !== undefined) params.set("limit", String(limit));

  const qTrim = (q ?? "").trim();
  if (qTrim) params.set("q", qTrim);

  const rTrim = (result ?? "").trim().toUpperCase();
  if (rTrim && rTrim !== "ALL") params.set("result", rTrim);

  return params.toString();
}

/*
  fetchRunsList({limit,q,result})
  ───────────────────────────────
  ✔ 기능: 리스트를 "limit 기반"으로 받아옴 (/api/runs)
*/
async function fetchRunsList({ limit, q, result }) {
  const qs = buildRunsQuery({ limit, q, result });
  const res = await fetch(`${API_BASE}/api/runs?${qs}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  // 서버가 배열로 주는 것을 전제로 함(현재 너 서버가 이렇게 줌)
  if (Array.isArray(data)) return data;

  // 혹시 Page 형태로 주는 서버도 대응
  if (data && Array.isArray(data.content)) return data.content;

  return [];
}

/*
  fetchRunsPageSmart({page,size,q,result,sortKey,sortDir})
  ───────────────────────────────
  ✔ 기능: "서버 페이징"이 있으면 /api/runs/page 를 우선 사용
  ✔ 404면 /api/runs?limit=... 로 폴백
  ✔ 목적: 서버 구현이 다양해도 프론트가 살아남게 하기
*/
async function fetchRunsPageSmart({ page, size, q, result, sortKey, sortDir }) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("size", String(size));

  const qTrim = (q ?? "").trim();
  if (qTrim) params.set("q", qTrim);

  const rTrim = (result ?? "").trim().toUpperCase();
  if (rTrim && rTrim !== "ALL") params.set("result", rTrim);

  if (sortKey) params.set("sortKey", sortKey);
  if (sortDir) params.set("sortDir", sortDir);

  // 1) /page 먼저 시도
  const pageUrl = `${API_BASE}/api/runs/page?${params.toString()}`;
  const res = await fetch(pageUrl);

  if (res.ok) {
    const data = await res.json();
    if (data && Array.isArray(data.content)) {
      return { mode: "page", content: data.content, page: data };
    }
    // 형태가 이상하면 그냥 content만 반환
    return { mode: "page", content: [], page: null };
  }

  // 404면 폴백(서버에 /page가 없음)
  if (res.status === 404) {
    const limit = Math.max(1, Math.min(size * (page + 1), 2000)); // 대충 누적해서라도 가져오게
    const list = await fetchRunsList({ limit, q, result });
    return { mode: "fallback", content: list, page: null };
  }

  // 그 외 에러는 그대로
  throw new Error(`HTTP ${res.status}`);
}

/*
  fetchAllRunsForExportSmart({pageSize,q,result,sortKey,sortDir})
  ───────────────────────────────
  ✔ 기능: CSV(조건 전체)용으로 서버 페이지를 끝까지 순회
  ✔ 서버에 /page가 없으면 limit 방식으로 최대한 가져오고(최대 2000) 거기서 조건 적용
*/
async function fetchAllRunsForExportSmart({ pageSize, q, result, sortKey, sortDir }) {
  const all = [];
  let page = 0;

  // 1) /page가 있을 가능성을 우선 시도
  while (page < 500) {
    const chunk = await fetchRunsPageSmart({
      page,
      size: pageSize,
      q,
      result,
      sortKey,
      sortDir,
    });

    // fallback이면 chunk.content가 "전체(또는 최근 누적)"일 수 있으니 여기서 종료 처리
    if (chunk.mode === "fallback") {
      return chunk.content;
    }

    const rows = chunk.content || [];
    if (rows.length === 0) break;

    all.push(...rows);

    // 마지막 페이지 추정
    if (rows.length < pageSize) break;

    page += 1;
  }

  return all;
}

/* =========================
   Toast UI
========================= */

/*
  ToastHost
  ───────────────────────────────
  ✔ 기능: 성공/실패 메시지를 화면 우상단에 잠깐 띄움
  ✔ 사용: pushToast({type:"success"|"error"|"info", message:"..."})
*/
function ToastHost({ toasts, onRemove }) {
  return (
    <div
      style={{
        position: "fixed",
        right: 16,
        top: 16,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        maxWidth: 360,
      }}
    >
      {toasts.map((t) => {
        const bg =
          t.type === "success"
            ? "rgba(20,160,80,0.92)"
            : t.type === "error"
            ? "rgba(200,40,40,0.92)"
            : "rgba(30,30,30,0.92)";

        return (
          <div
            key={t.id}
            style={{
              borderRadius: 12,
              padding: "10px 12px",
              color: "white",
              background: bg,
              boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <div style={{ fontWeight: 900, fontSize: 12, opacity: 0.9 }}>
              {t.type.toUpperCase()}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.3, flex: 1 }}>{t.message}</div>
            <button
              onClick={() => onRemove(t.id)}
              style={{
                border: "none",
                background: "transparent",
                color: "white",
                fontWeight: 900,
                cursor: "pointer",
                opacity: 0.9,
              }}
              title="닫기"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* =========================
   App (Router)
========================= */

export default function App() {
  const [toasts, setToasts] = useState([]);

  /*
    pushToast({type,message})
    ───────────────────────────────
    ✔ 기능: 토스트를 추가하고 일정 시간 후 자동 제거
  */
  function pushToast({ type, message }) {
    const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const toast = { id, type, message };
    setToasts((prev) => [toast, ...prev].slice(0, 5));

    // 3.2초 후 자동 제거
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 3200);
  }

  function removeToast(id) {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div style={{ padding: 24, fontFamily: "system-ui" }}>
      <ToastHost toasts={toasts} onRemove={removeToast} />

      <Routes>
        <Route path="/" element={<DashboardPage pushToast={pushToast} />} />
        <Route path="/runs/:id" element={<RunDetailPage pushToast={pushToast} />} />
        <Route
          path="*"
          element={
            <div>
              <h2>페이지를 찾을 수 없습니다</h2>
              <Link to="/">대시보드로</Link>
            </div>
          }
        />
      </Routes>
    </div>
  );
}

/* =========================
   Dashboard Page
========================= */

function DashboardPage({ pushToast }) {
  const [runs, setRuns] = useState([]);
  const [error, setError] = useState("");

  // ✅ 로딩/재시도
  const [loading, setLoading] = useState(false);
  const lastLoadRef = useRef(null);

  // ✅ “입력 중(draft)” vs “적용(applied)” 분리 (포트폴리오용 핵심)
  const [draftQueryName, setDraftQueryName] = useState("");
  const [draftResultFilter, setDraftResultFilter] = useState("ALL");

  const [appliedQueryName, setAppliedQueryName] = useState("");
  const [appliedResultFilter, setAppliedResultFilter] = useState("ALL");

  // ✅ 적용 모드: debounce(타이핑 멈추면 적용) / enter(엔터나 버튼으로 적용)
  const [applyMode, setApplyMode] = useState("debounce"); // "debounce" | "enter"
  const debounceRef = useRef(null);

  // ✅ 데이터 범위(limit)
  const [limit, setLimit] = useState(200); // 50/200/500/2000

  // 자동 새로고침
  const [autoRefresh, setAutoRefresh] = useState(false);
  const intervalRef = useRef(null);

  // 정렬 (클라 정렬로 유지)
  const [sortKey, setSortKey] = useState("createdAt"); // createdAt | id | durationSec
  const [sortDir, setSortDir] = useState("desc"); // desc | asc

  // 프론트 페이징
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // CSV 내보내기 상태
  const [exporting, setExporting] = useState(false);

  const navigate = useNavigate();

  /*
    applyFiltersNow()
    ───────────────────────────────
    ✔ 기능: draft -> applied로 옮겨서 "실제 서버요청/집계"가 바뀌게 함
    ✔ 포인트:
      - 타이핑 중엔 applied가 안 바뀌므로 요청 폭주 방지
      - Enter 모드일 때 특히 중요
  */
  function applyFiltersNow() {
    setAppliedQueryName(draftQueryName);
    setAppliedResultFilter(draftResultFilter);
    setPage(1);
  }

  /*
    디바운스 모드 처리
    ───────────────────────────────
    ✔ applyMode="debounce"일 때:
      - 입력이 바뀌면 450ms 후 자동 적용
  */
  useEffect(() => {
    if (applyMode !== "debounce") return;

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      setAppliedQueryName(draftQueryName);
      setAppliedResultFilter(draftResultFilter);
      setPage(1);
    }, 450);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [draftQueryName, draftResultFilter, applyMode]);

  /*
    loadRuns()
    ───────────────────────────────
    ✔ 기능: 서버에서 "최근 limit" + (applied)검색/필터 적용한 목록을 가져옴
    ✔ 성공/실패: 토스트로 사용자에게 피드백
  */
  async function loadRuns() {
    setError("");
    setLoading(true);

    // 재시도용 스냅샷 저장
    lastLoadRef.current = {
      appliedQueryName,
      appliedResultFilter,
      limit,
    };

    try {
      const data = await fetchRunsList({
        limit,
        q: appliedQueryName,
        result: appliedResultFilter,
      });
      setRuns(data);
      pushToast({ type: "success", message: `불러오기 성공 (${data.length}건)` });
    } catch (e) {
      const msg = String(e);
      setError(msg);
      pushToast({ type: "error", message: `불러오기 실패: ${msg}` });
    } finally {
      setLoading(false);
    }
  }

  /*
    retryLoad()
    ───────────────────────────────
    ✔ 기능: 마지막 로드 조건으로 재시도
  */
  async function retryLoad() {
    const snap = lastLoadRef.current;
    if (!snap) {
      pushToast({ type: "info", message: "재시도할 요청이 아직 없습니다." });
      return;
    }

    // 스냅샷을 applied에 반영하고 다시 로드
    setAppliedQueryName(snap.appliedQueryName);
    setAppliedResultFilter(snap.appliedResultFilter);
    setLimit(snap.limit);

    // state 반영 타이밍 때문에 직접 호출
    setError("");
    setLoading(true);
    try {
      const data = await fetchRunsList({
        limit: snap.limit,
        q: snap.appliedQueryName,
        result: snap.appliedResultFilter,
      });
      setRuns(data);
      pushToast({ type: "success", message: `재시도 성공 (${data.length}건)` });
    } catch (e) {
      const msg = String(e);
      setError(msg);
      pushToast({ type: "error", message: `재시도 실패: ${msg}` });
    } finally {
      setLoading(false);
    }
  }

  // 최초 로딩
  useEffect(() => {
    loadRuns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // applied/limit 바뀌면 자동 로드(Enter 모드일 때는 “적용 버튼” 누를 때 applied가 바뀜)
  useEffect(() => {
    loadRuns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedQueryName, appliedResultFilter, limit]);

  /*
    자동 새로고침
    ───────────────────────────────
    ✔ ON: 즉시 로드 + 10초 간격
    ✔ OFF: interval 해제
  */
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (autoRefresh) {
      loadRuns();
      intervalRef.current = setInterval(loadRuns, 10000);
      pushToast({ type: "info", message: "자동 새로고침 ON (10초)" });
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh]);

  /*
    sortedRuns
    ───────────────────────────────
    ✔ 기능: 서버에서 받은 runs(이미 검색/필터된 상태)를 정렬
  */
  const sortedRuns = useMemo(() => {
    const arr = [...runs];

    arr.sort((a, b) => {
      let av;
      let bv;

      if (sortKey === "createdAt") {
        av = toDate(a.createdAt).getTime();
        bv = toDate(b.createdAt).getTime();
      } else if (sortKey === "id") {
        av = Number(a.id);
        bv = Number(b.id);
      } else if (sortKey === "durationSec") {
        av = Number(a.durationSec);
        bv = Number(b.durationSec);
      } else {
        av = 0;
        bv = 0;
      }

      if (av === bv) return 0;
      return sortDir === "desc" ? bv - av : av - bv;
    });

    return arr;
  }, [runs, sortKey, sortDir]);

  function onClickSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  function sortLabel(key) {
    if (sortKey !== key) return "";
    return sortDir === "desc" ? " ▼" : " ▲";
  }

  /*
    KPI 계산
    ───────────────────────────────
    ✔ 기준: “현재 화면 기준 데이터(서버가 적용한 조건 + 클라 정렬)”인 sortedRuns
    ✔ 포인트: 검색/필터가 바뀌면 KPI가 같이 바뀌는 게 정상(성공)
  */
  const kpi = useMemo(() => {
    const total = sortedRuns.length;
    const clear = sortedRuns.filter((r) => r.result === "CLEAR").length;
    const death = sortedRuns.filter((r) => r.result === "DEATH").length;

    const avg =
      total === 0
        ? 0
        : Math.round(
            sortedRuns.reduce((s, r) => s + Number(r.durationSec || 0), 0) / total
          );

    const last24h = sortedRuns.filter((r) => isWithinLast24Hours(toDate(r.createdAt))).length;
    const clearRate = total === 0 ? 0 : (clear / total) * 100;

    return { total, clear, death, avg, last24h, clearRate };
  }, [sortedRuns]);

  /*
    최근 7일 통계 (KST 기준)
  */
  const trend7d = useMemo(() => {
    const keys = lastNDaysKeys(7);
    const map = {};
    for (const k of keys) map[k] = { total: 0, clear: 0 };

    for (const r of sortedRuns) {
      const key = kstDayKey(toDate(r.createdAt));
      if (map[key]) {
        map[key].total += 1;
        if (r.result === "CLEAR") map[key].clear += 1;
      }
    }

    const data = keys.map((k) => {
      const t = map[k];
      const rate = t.total === 0 ? 0 : Math.round((t.clear / t.total) * 100);
      return { day: k, total: t.total, clearRate: rate };
    });

    const max = Math.max(...data.map((d) => d.total), 0);
    return { data, max };
  }, [sortedRuns]);

  /*
    테이블 페이지(프론트 페이징)
  */
  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(sortedRuns.length / pageSize));
  }, [sortedRuns.length]);

  const pageRows = useMemo(() => {
    const safePage = Math.min(Math.max(page, 1), totalPages);
    const start = (safePage - 1) * pageSize;
    return sortedRuns.slice(start, start + pageSize);
  }, [sortedRuns, page, totalPages]);

  // 데이터가 줄어서 페이지가 범위 밖이 되면 보정
  useEffect(() => {
    setPage((p) => Math.min(Math.max(1, p), totalPages));
  }, [totalPages]);

  /*
    exportCsvCurrentView()
    ───────────────────────────────
    ✔ 기능: 현재 테이블 페이지(화면)만 CSV로
  */
  function exportCsvCurrentView() {
    const csv = buildRunsCsv(pageRows);
    const filename = `runlog_current_view_${new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, "-")}.csv`;
    downloadTextFile(filename, csv);
    pushToast({ type: "success", message: "CSV(현재 화면) 저장 완료" });
  }

  /*
    exportCsvAllByCondition()
    ───────────────────────────────
    ✔ 기능: “조건 전체(applied)”를 서버에서 페이지 끝까지 가져와 CSV로
    ✔ /api/runs/page가 있으면 그걸로, 없으면 limit 방식 폴백
  */
  async function exportCsvAllByCondition() {
    setExporting(true);
    setError("");

    try {
      const all = await fetchAllRunsForExportSmart({
        pageSize: 200,
        q: appliedQueryName,
        result: appliedResultFilter,
        sortKey,
        sortDir,
      });

      // 혹시 서버가 정렬을 안 해주거나 폴백일 수 있으니 마지막에 클라 정렬로 통일
      const conditionedSorted = [...all].sort((a, b) => {
        let av;
        let bv;

        if (sortKey === "createdAt") {
          av = toDate(a.createdAt).getTime();
          bv = toDate(b.createdAt).getTime();
        } else if (sortKey === "id") {
          av = Number(a.id);
          bv = Number(b.id);
        } else if (sortKey === "durationSec") {
          av = Number(a.durationSec);
          bv = Number(b.durationSec);
        } else {
          av = 0;
          bv = 0;
        }

        if (av === bv) return 0;
        return sortDir === "desc" ? bv - av : av - bv;
      });

      const csv = buildRunsCsv(conditionedSorted);
      const filename = `runlog_export_${new Date()
        .toISOString()
        .slice(0, 19)
        .replace(/[:T]/g, "-")}.csv`;

      downloadTextFile(filename, csv);
      pushToast({ type: "success", message: `CSV(조건 전체) 저장 완료 (${conditionedSorted.length}건)` });
    } catch (e) {
      const msg = String(e);
      setError(msg);
      pushToast({ type: "error", message: `CSV 내보내기 실패: ${msg}` });
    } finally {
      setExporting(false);
    }
  }

  /* 차트 스타일 */
  const barWrapStyle = {
    display: "flex",
    gap: 10,
    alignItems: "flex-end",
    width: "100%",
    height: 130,
  };

  const barItemStyle = {
    flex: 1,
    minWidth: 34,
    textAlign: "center",
  };

  const chartTitleStyle = { marginBottom: 10, fontWeight: 800 };

  return (
    <div>
      <h1 style={{ marginBottom: 6 }}>전승 Run Dashboard</h1>
      <div style={{ marginBottom: 10, opacity: 0.7 }}>
        Roblox 런 기록(클리어/사망, 전승 로드아웃, 시간)을 조회합니다.
      </div>

      {/* 상단 상태바 */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 14,
          opacity: 0.9,
        }}
      >
        <div style={{ fontWeight: 800 }}>
          상태:{" "}
          {loading ? (
            <span style={{ color: "#444" }}>불러오는 중...</span>
          ) : error ? (
            <span style={{ color: "crimson" }}>오류</span>
          ) : (
            <span style={{ color: "limegreen" }}>정상</span>
          )}
        </div>

        <div style={{ opacity: 0.7 }}>
          조건: q="{appliedQueryName || ""}" / result="{appliedResultFilter}" / limit={limit}
        </div>

        <button
          onClick={retryLoad}
          style={{
            padding: "6px 10px",
            cursor: "pointer",
            border: "1px solid #ddd",
            background: "white",
            borderRadius: 8,
            fontWeight: 900,
            marginLeft: "auto",
          }}
          title="마지막 요청 조건으로 다시 불러옵니다."
        >
          재시도
        </button>
      </div>

      {/* KPI 카드 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ border: "1px solid #eee", borderRadius: 10, padding: 12 }}>
          <div style={{ opacity: 0.6, fontSize: 12 }}>총 런 수</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{kpi.total}</div>
        </div>

        <div style={{ border: "1px solid #eee", borderRadius: 10, padding: 12 }}>
          <div style={{ opacity: 0.6, fontSize: 12 }}>클리어율</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{kpi.clearRate.toFixed(1)}%</div>
          <div style={{ opacity: 0.6, fontSize: 12 }}>
            CLEAR {kpi.clear} / {kpi.total}
          </div>
        </div>

        <div style={{ border: "1px solid #eee", borderRadius: 10, padding: 12 }}>
          <div style={{ opacity: 0.6, fontSize: 12 }}>평균 플레이 시간</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{formatTime(kpi.avg)}</div>
        </div>

        <div style={{ border: "1px solid #eee", borderRadius: 10, padding: 12 }}>
          <div style={{ opacity: 0.6, fontSize: 12 }}>최근 24시간 런</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{kpi.last24h}</div>
        </div>
      </div>

      {error && (
        <div
          style={{
            marginTop: 8,
            marginBottom: 16,
            color: "crimson",
            border: "1px solid rgba(220,0,0,0.25)",
            background: "rgba(220,0,0,0.06)",
            padding: 10,
            borderRadius: 10,
          }}
        >
          에러: {error}
        </div>
      )}

      {/* 운영 분석 */}
      <div
        style={{
          border: "1px solid #ddd",
          borderRadius: 14,
          padding: 20,
          marginBottom: 16,
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontSize: 18 }}>📊</div>
          <h2 style={{ margin: 0 }}>운영 분석</h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gap: 24,
            marginTop: 18,
          }}
        >
          {/* 결과 비율 */}
          <div style={{ minWidth: 0 }}>
            <div style={chartTitleStyle}>결과 비율</div>
            <div
              style={{
                height: 16,
                borderRadius: 999,
                overflow: "hidden",
                display: "flex",
                background: "#222",
                width: "100%",
              }}
            >
              <div
                style={{ width: `${kpi.clearRate}%`, background: "limegreen" }}
                title={`CLEAR ${kpi.clearRate.toFixed(1)}%`}
              />
              <div
                style={{ width: `${100 - kpi.clearRate}%`, background: "crimson" }}
                title={`DEATH ${(100 - kpi.clearRate).toFixed(1)}%`}
              />
            </div>

            <div style={{ marginTop: 10, fontSize: 14, opacity: 0.9 }}>
              <span style={{ color: "limegreen", fontWeight: 800 }}>CLEAR</span> {kpi.clear} /{" "}
              <span style={{ color: "crimson", fontWeight: 800 }}>DEATH</span> {kpi.death}
            </div>

            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.6 }}>
              * 현재 적용(applied) 조건 기준으로 집계됩니다.
            </div>
          </div>

          {/* 최근 7일 런 수 */}
          <div style={{ minWidth: 0 }}>
            <div style={chartTitleStyle}>최근 7일 런 수</div>

            <div style={barWrapStyle}>
              {trend7d.data.map((d) => {
                const h = trend7d.max === 0 ? 0 : (d.total / trend7d.max) * 100;
                const isMax = d.total === trend7d.max && trend7d.max > 0;

                return (
                  <div key={d.day} style={barItemStyle}>
                    <div
                      title={`${d.day} / ${d.total} runs`}
                      style={{
                        height: `${h}%`,
                        minHeight: d.total > 0 ? 8 : 3,
                        background: isMax ? "limegreen" : "rgba(0,200,0,0.6)",
                        borderRadius: 8,
                        width: "100%",
                      }}
                    />
                    <div style={{ fontSize: 11, opacity: 0.7, marginTop: 6 }}>{d.day.slice(5)}</div>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>{d.total}</div>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.6 }}>* KST 기준 날짜로 집계됩니다.</div>
          </div>
        </div>
      </div>

      {/* 컨트롤 바 (검색/필터/범위/모드/CSV) */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 14,
        }}
      >
        <button
          onClick={loadRuns}
          disabled={loading}
          style={{
            padding: "8px 12px",
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.6 : 1,
          }}
          title="서버에서 다시 불러옵니다."
        >
          {loading ? "불러오는 중..." : "새로고침"}
        </button>

        <button
          onClick={() => setAutoRefresh((v) => !v)}
          style={{
            padding: "8px 12px",
            cursor: "pointer",
            border: "1px solid #ddd",
            background: autoRefresh ? "#e7f7ef" : "white",
            fontWeight: 700,
          }}
          title="ON이면 10초마다 자동으로 목록을 갱신합니다."
        >
          자동 새로고침: {autoRefresh ? "ON" : "OFF"}
        </button>

        {/* ✅ 데이터 범위 */}
        <select
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          style={{
            padding: "8px 10px",
            border: "1px solid #ddd",
            borderRadius: 6,
            cursor: "pointer",
          }}
          title="대시보드가 참고할 최근 데이터 범위(limit)를 선택합니다."
        >
          <option value={50}>최근 50</option>
          <option value={200}>최근 200</option>
          <option value={500}>최근 500</option>
          <option value={2000}>최근 2000</option>
        </select>

        {/* ✅ 적용 모드 */}
        <select
          value={applyMode}
          onChange={(e) => setApplyMode(e.target.value)}
          style={{
            padding: "8px 10px",
            border: "1px solid #ddd",
            borderRadius: 6,
            cursor: "pointer",
          }}
          title="검색/필터 적용 방식을 선택합니다."
        >
          <option value="debounce">입력 멈추면 자동 적용(디바운스)</option>
          <option value="enter">Enter/버튼으로 적용</option>
        </select>

        {/* ✅ 검색 입력(draft) */}
        <input
          value={draftQueryName}
          onChange={(e) => setDraftQueryName(e.target.value)}
          onKeyDown={(e) => {
            if (applyMode === "enter" && e.key === "Enter") {
              applyFiltersNow();
            }
          }}
          placeholder="유저명/ID 검색"
          style={{
            padding: "8px 10px",
            border: "1px solid #ddd",
            borderRadius: 6,
            minWidth: 240,
          }}
        />

        {/* ✅ 결과 필터(draft) */}
        <select
          value={draftResultFilter}
          onChange={(e) => setDraftResultFilter(e.target.value)}
          style={{
            padding: "8px 10px",
            border: "1px solid #ddd",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          <option value="ALL">전체</option>
          <option value="CLEAR">CLEAR</option>
          <option value="DEATH">DEATH</option>
        </select>

        {/* ✅ Enter 모드일 때만 “적용” 버튼 표시 */}
        {applyMode === "enter" && (
          <button
            onClick={applyFiltersNow}
            style={{
              padding: "8px 12px",
              cursor: "pointer",
              border: "1px solid #111",
              background: "#111",
              color: "white",
              fontWeight: 900,
              borderRadius: 8,
            }}
            title="현재 입력(draft) 조건을 적용(applied)합니다."
          >
            적용
          </button>
        )}

        <div style={{ opacity: 0.7 }}>
          표시(현재 로드): {sortedRuns.length}건
        </div>

        {/* CSV 내보내기 */}
        <div style={{ display: "flex", gap: 8, marginLeft: "auto", flexWrap: "wrap" }}>
          <button
            onClick={exportCsvCurrentView}
            style={{
              padding: "8px 12px",
              cursor: "pointer",
              border: "1px solid #ddd",
              background: "white",
              fontWeight: 800,
            }}
            title="현재 테이블 페이지(화면)에 보이는 행만 CSV로 저장합니다."
          >
            CSV(현재 화면)
          </button>

          <button
            onClick={exportCsvAllByCondition}
            disabled={exporting}
            style={{
              padding: "8px 12px",
              cursor: exporting ? "not-allowed" : "pointer",
              border: "1px solid #111",
              background: exporting ? "#eee" : "#111",
              color: exporting ? "#666" : "white",
              fontWeight: 900,
            }}
            title="현재 applied 조건을 적용한 ‘전체 데이터’를 CSV로 저장합니다."
          >
            {exporting ? "내보내는 중..." : "CSV 내보내기(조건 전체)"}
          </button>
        </div>
      </div>

      {/* 테이블 */}
      <div style={{ marginTop: 6 }}>
        {runs.length === 0 ? (
          <div style={{ opacity: 0.7 }}>
            데이터가 없습니다. 먼저 POST로 한 건 넣어보세요.
          </div>
        ) : (
          <>
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "1px solid #ddd" }}>
                  <th
                    style={{ padding: 10, cursor: "pointer" }}
                    onClick={() => onClickSort("id")}
                    title="ID 정렬"
                  >
                    ID{sortLabel("id")}
                  </th>
                  <th style={{ padding: 10 }}>유저</th>
                  <th style={{ padding: 10 }}>결과</th>
                  <th
                    style={{ padding: 10, cursor: "pointer" }}
                    onClick={() => onClickSort("durationSec")}
                    title="플레이 시간 정렬"
                  >
                    시간{sortLabel("durationSec")}
                  </th>
                  <th style={{ padding: 10 }}>슬롯1</th>
                  <th style={{ padding: 10 }}>슬롯2</th>
                  <th
                    style={{ padding: 10, cursor: "pointer" }}
                    onClick={() => onClickSort("createdAt")}
                    title="생성시각 정렬"
                  >
                    생성시각(KST){sortLabel("createdAt")}
                  </th>
                </tr>
              </thead>

              <tbody>
                {pageRows.map((r) => (
                  <tr
                    key={r.id}
                    style={{
                      borderBottom: "1px solid #f0f0f0",
                      cursor: "pointer",
                    }}
                    onClick={() => navigate(`/runs/${r.id}`)}
                    title="클릭하면 상세 페이지로 이동"
                  >
                    <td style={{ padding: 10 }}>{r.id}</td>
                    <td style={{ padding: 10 }}>
                      {r.robloxName} ({r.robloxUserId})
                    </td>

                    <td
                      style={{
                        padding: 10,
                        fontWeight: 800,
                        color: r.result === "CLEAR" ? "limegreen" : "crimson",
                      }}
                    >
                      {r.result}
                    </td>

                    <td style={{ padding: 10 }}>{formatTime(r.durationSec)}</td>
                    <td style={{ padding: 10 }}>{r.slot1}</td>
                    <td style={{ padding: 10 }}>{r.slot2}</td>
                    <td style={{ padding: 10 }}>{toKstString(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* 페이지네이션 */}
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                style={{
                  padding: "8px 10px",
                  cursor: page <= 1 ? "not-allowed" : "pointer",
                }}
              >
                이전
              </button>

              <div style={{ opacity: 0.8 }}>
                {page} / {totalPages}
              </div>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                style={{
                  padding: "8px 10px",
                  cursor: page >= totalPages ? "not-allowed" : "pointer",
                }}
              >
                다음
              </button>
            </div>
          </>
        )}
      </div>

      <div style={{ marginTop: 18, opacity: 0.7 }}>
        포트폴리오 포인트: “입력(draft)과 적용(applied) 분리”, “요청 폭주 방지(디바운스/Enter)”, “CSV Export”, “토스트/재시도 UX”.
      </div>
    </div>
  );
}

/* =========================
   Run Detail Page
========================= */

function RunDetailPage({ pushToast }) {
  const { id } = useParams();
  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  /*
    loadRun()
    ───────────────────────────────
    ✔ 기능: 단건 상세 조회 (/api/runs/{id})
    ✔ 성공/실패: 토스트 표시
  */
  async function loadRun() {
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/runs/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRun(data);
      pushToast({ type: "success", message: `상세 불러오기 성공 (id=${id})` });
    } catch (e) {
      const msg = String(e);
      setError(msg);
      pushToast({ type: "error", message: `상세 불러오기 실패: ${msg}` });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const picks = useMemo(() => {
    if (!run) return [];
    return safeParseJson(run.picksJson || "[]");
  }, [run]);

  return (
    <div>
      <div style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 10 }}>
        <Link to="/" style={{ textDecoration: "none" }}>
          ← 대시보드로
        </Link>

        <button
          onClick={loadRun}
          disabled={loading}
          style={{
            padding: "6px 10px",
            border: "1px solid #ddd",
            background: "white",
            borderRadius: 8,
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: 900,
            marginLeft: "auto",
          }}
          title="상세 정보를 다시 불러옵니다."
        >
          {loading ? "불러오는 중..." : "다시 불러오기"}
        </button>
      </div>

      <h2 style={{ marginTop: 0 }}>런 상세</h2>

      {error && (
        <div style={{ color: "crimson", marginBottom: 10 }}>
          에러: {error}
        </div>
      )}

      {!error && !run && (
        <div style={{ opacity: 0.7 }}>
          불러오는 중...
        </div>
      )}

      {run && (
        <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16, maxWidth: 720 }}>
          <div style={{ fontSize: 14, opacity: 0.7 }}>ID</div>
          <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 10 }}>{run.id}</div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="유저">
              {run.robloxName} ({run.robloxUserId})
            </Field>

            <Field label="결과">
              <span style={{ fontWeight: 900, color: run.result === "CLEAR" ? "limegreen" : "crimson" }}>
                {run.result}
              </span>
            </Field>

            <Field label="시간">{formatTime(run.durationSec)}</Field>
            <Field label="생성시각(KST)">{toKstString(run.createdAt)}</Field>
            <Field label="슬롯1">{run.slot1}</Field>
            <Field label="슬롯2">{run.slot2}</Field>
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>선택 로그(picks)</div>
            {picks.length === 0 ? (
              <div style={{ opacity: 0.7 }}>기록된 선택이 없습니다.</div>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {picks.map((p, idx) => (
                  <li key={`${p}-${idx}`} style={{ marginBottom: 4 }}>
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/*
  Field
  ───────────────────────────────
  ✔ 기능: 상세 페이지의 “라벨+값” 카드 UI 컴포넌트
*/
function Field({ label, children }) {
  return (
    <div style={{ border: "1px solid #eee", borderRadius: 10, padding: 10 }}>
      <div style={{ fontSize: 12, opacity: 0.6 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{children}</div>
    </div>
  );
}