"use client";

/**
 * DamSectionGauge — Trạm kiểm tra cao trình tương tác.
 *
 * Kéo mực nước trên mặt cắt để đọc ngay:
 *   · dung tích hồ tại cao trình đó (nội suy Z–F–V thật)
 *   · diện tích mặt hồ
 *   · dự trữ an toàn ΔZ tới đỉnh đập
 *   · trạng thái tràn xả (ngưỡng +41,10 m)
 *
 * Hình học dùng đúng số liệu hồ sơ: đỉnh đập +44,50 m, chiều cao lớn nhất
 * 26,5 m, đỉnh rộng 4,6 m, mái thượng lưu m=3,0, mái hạ lưu m=3,5.
 * Mặt nước có sóng động; tia xả tràn xuất hiện khi vượt ngưỡng.
 */

import { memo, useCallback, useMemo, useRef, useState } from "react";
import { area, vol } from "@/lib/hydrology/interpolation";
import { ZFV } from "@/lib/hydrology/fixtures";
import type { Levels } from "@/components/layout/AppProviders";
import { fmt, fmtSigned } from "@/lib/format";
import { Chip } from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

const BASE = 18.0; // chân đập suy ra: đỉnh 44,5 − Hmax 26,5
const CREST_W = 4.6;
const M_UP = 3.0;
const M_DOWN = 3.5;

const PAD = { left: 10, right: 10, top: 18, bottom: 26 };
const Z_LO = 22.0;
const Z_HI = 46.2;
const V_TOTAL = 11.01; // triệu m³ tại MNDBT (hồ sơ)

function DamSectionGaugeInner({
  waterLevel,
  setWaterLevel,
  levels,
}: {
  waterLevel: number;
  setWaterLevel: (v: number) => void;
  levels: Levels;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [w, setW] = useState(620);
  const [dragging, setDragging] = useState(false);

  const measure = useCallback((node: SVGSVGElement | null) => {
    ref.current = node;
    if (node) {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0) setW(rect.width);
    }
  }, []);

  const H = 330;
  const zSpan = Z_HI - Z_LO;
  const plotH = H - PAD.top - PAD.bottom;

  const geom = useMemo(() => {
    const hDam = levels.dinh - BASE;
    const xToeUp = 0;
    const xCrestL = M_UP * hDam;
    const xCrestR = xCrestL + CREST_W;
    const xToeDown = xCrestR + M_DOWN * hDam;
    const xMin = -40;
    const xMax = xToeDown + 26;
    const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin)) * (w - PAD.left - PAD.right);
    const sy = (z: number) => PAD.top + ((Z_HI - z) / zSpan) * plotH;
    return { hDam, xToeUp, xCrestL, xCrestR, xToeDown, xMin, xMax, sx, sy };
  }, [levels.dinh, w, plotH, zSpan]);

  const { sx, sy, xCrestL, xCrestR, xToeDown } = geom;

  const zFromPointer = useCallback(
    (clientY: number) => {
      const node = ref.current;
      if (!node) return waterLevel;
      const rect = node.getBoundingClientRect();
      const y = clientY - rect.top;
      const t = (y - PAD.top) / plotH;
      const z = Z_HI - t * zSpan;
      return Math.max(Z_LO, Math.min(Z_HI, Math.round(z * 20) / 20));
    },
    [plotH, zSpan, waterLevel],
  );

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragging(true);
    setWaterLevel(zFromPointer(e.clientY));
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setWaterLevel(zFromPointer(e.clientY));
  };
  const onUp = () => setDragging(false);

  const z = Math.max(Z_LO, Math.min(Z_HI, waterLevel));
  const p = { zfv: ZFV };
  const volume = vol(z, p);
  const surface = area(z, p);
  const freeboard = levels.dinh - z;
  const spilling = z > levels.MNDBT;
  const overCrest = z > levels.dinh;
  const fillPct = Math.max(0, Math.min(1, volume / 1e6 / V_TOTAL));

  const zc = Math.min(z, levels.dinh);
  const xWaterEdge = M_UP * (zc - BASE);
  const yWater = sy(zc);
  const yBase = sy(BASE);
  const yCrest = sy(levels.dinh);

  const heights = [
    { z: levels.MNC, label: "MNC", tone: "var(--warn)" },
    { z: levels.MNDBT, label: "MNDBT", tone: "var(--ok)" },
    { z: levels.MNLTK, label: "MNLTK", tone: "var(--faint)" },
    { z: levels.MNLKT, label: "MNLKT", tone: "var(--faint)" },
    { z: levels.dinh, label: "Đỉnh đập", tone: "var(--bad)" },
    { z: levels.tcs, label: "Tường sóng", tone: "var(--faint)" },
  ].filter((h) => h.z >= Z_LO && h.z <= Z_HI);

  /**
   * Nhãn cao trình xếp dọc mép phải: các mốc sát nhau (MNLKT/đỉnh/tường sóng —
   * chênh < 12 px) sẽ chồng chữ. Giữ nhãn đầu, đẩy nhãn sau xuống đủ 11 px.
   */
  const labelRows = useMemo(() => {
    const sorted = [...heights].sort((a, b) => a.z - b.z);
    const GAP = 13;
    let lastY = Infinity;
    return sorted.map((h) => {
      const yLine = sy(h.z);
      let yText = Math.max(PAD.top + 9, yLine - 3);
      if (lastY - yText < GAP) yText = lastY - GAP;
      lastY = yText;
      return { ...h, yLine, yText };
    });
  }, [heights, sy]);

  const stateTone = overCrest ? "bad" : spilling ? "warn" : "ok";

  return (
    <div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        <Chip tone={overCrest ? "bad" : spilling ? "warn" : "ok"}>
          {overCrest ? "Vượt đỉnh đập" : spilling ? "Tràn xả tự do" : "Dưới ngưỡng tràn"}
        </Chip>
        <Chip tone="neutral">
          {z <= levels.MNC ? "Dưới MNC" : `Trên MNC ${fmt(z - levels.MNC, 2)} m`}
        </Chip>
        {dragging && <Chip tone="info">Đang kéo</Chip>}
      </div>

      <svg
        ref={measure}
        viewBox={`0 0 ${w} ${H}`}
        width="100%"
        height={H}
        style={{ display: "block", touchAction: "none", cursor: "ns-resize" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label={`Mặt cắt đập, mực nước hiện tại ${fmtSigned(z)} m`}
      >
        <defs>
          <linearGradient id="damWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity=".62" />
            <stop offset="55%" stopColor="#0EA5E9" stopOpacity=".38" />
            <stop offset="100%" stopColor="#075985" stopOpacity=".55" />
          </linearGradient>
          <linearGradient id="damBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8A6A48" stopOpacity=".85" />
            <stop offset="55%" stopColor="#6B4F35" stopOpacity=".9" />
            <stop offset="100%" stopColor="#4A3626" stopOpacity=".95" />
          </linearGradient>
          <linearGradient id="damGrass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity=".9" />
            <stop offset="100%" stopColor="#047857" stopOpacity=".65" />
          </linearGradient>
          <linearGradient id="jetGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity=".95" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity=".35" />
          </linearGradient>
          <clipPath id="lakeClip">
            <path
              d={`M ${PAD.left} ${yWater}
                  L ${sx(xWaterEdge)} ${yWater}
                  L ${sx(geom.xToeUp)} ${yBase}
                  L ${PAD.left} ${yBase} Z`}
            />
          </clipPath>
          <filter id="waterGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Lưới cao trình */}
        {[20, 25, 30, 35, 40, 45].map((gz) => (
          <g key={gz}>
            <line
              x1={PAD.left}
              x2={w - PAD.right}
              y1={sy(gz)}
              y2={sy(gz)}
              stroke="var(--line)"
              strokeWidth={1}
              opacity={0.45}
            />
            <text x={PAD.left + 1} y={sy(gz) - 3} fontSize={9} fill="var(--faint)" className="num">
              +{gz}
            </text>
          </g>
        ))}

        {/* Địa hình nền hai bên */}
        <path
          d={`M ${PAD.left} ${sy(Z_LO + 3)}
              C ${sx(-30)} ${sy(26)}, ${sx(0)} ${sy(22)}, ${sx(xWaterEdge * 0.4)} ${sy(BASE)}
              L ${sx(xToeDown)} ${sy(BASE)}
              C ${sx(xToeDown + 6)} ${sy(24)}, ${sx(xToeDown + 14)} ${sy(26)}, ${w - PAD.right} ${sy(Z_LO + 1)}`}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth={1}
          opacity={0.4}
        />

        {/* Thân đập */}
        <path
          d={`M ${sx(geom.xToeUp)} ${yBase}
              L ${sx(xCrestL)} ${yCrest}
              L ${sx(xCrestR)} ${yCrest}
              L ${sx(xToeDown)} ${yBase} Z`}
          fill="url(#damBody)"
          stroke="var(--line-strong)"
          strokeWidth={1.2}
        />
        {/* Thảm cỏ mái hạ lưu */}
        <path
          d={`M ${sx(xCrestR)} ${yCrest}
              L ${sx(xToeDown)} ${yBase}
              L ${sx(xToeDown - 18)} ${yBase}
              L ${sx(xCrestR - 14)} ${yCrest} Z`}
          fill="url(#damGrass)"
          opacity={0.35}
        />

        {/* Tường chắn sóng */}
        <path
          d={`M ${sx(xCrestR) - 4} ${yCrest}
              L ${sx(xCrestR) - 4} ${sy(levels.tcs)}
              L ${sx(xCrestR) + 1.2} ${sy(levels.tcs)}
              L ${sx(xCrestR) + 1.2} ${yCrest}`}
          fill="var(--surface-solid)"
          stroke="var(--line-strong)"
          strokeWidth={1}
        />

        {/* Nước + sóng động */}
        {z > BASE && (
          <g>
            <path
              d={`M ${PAD.left} ${yWater}
                  L ${sx(xWaterEdge)} ${yWater}
                  L ${sx(geom.xToeUp)} ${yBase}
                  L ${PAD.left} ${yBase} Z`}
              fill="url(#damWater)"
            />
            <g clipPath="url(#lakeClip)" opacity={0.85}>
              <path
                className="wave-shift"
                d={`M ${PAD.left - 120} ${yWater + 3}
                    q 30 -5 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0
                    L ${PAD.left + 720} ${yWater + 26}
                    L ${PAD.left - 120} ${yWater + 26} Z`}
                fill="var(--hydro)"
                opacity={0.22}
              />
              <path
                className="wave-shift"
                style={{ animationDuration: "6.5s", animationDirection: "reverse" }}
                d={`M ${PAD.left - 120} ${yWater + 7}
                    q 34 -4 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0
                    L ${PAD.left + 700} ${yWater + 30}
                    L ${PAD.left - 120} ${yWater + 30} Z`}
                fill="var(--accent-2)"
                opacity={0.16}
              />
            </g>
            <line
              x1={PAD.left}
              x2={sx(xWaterEdge)}
              y1={yWater}
              y2={yWater}
              stroke="var(--hydro)"
              strokeWidth={1.6}
              filter="url(#waterGlow)"
            />
          </g>
        )}

        {/* Tia xả tràn khi vượt ngưỡng */}
        {spilling && (
          <g>
            {[0, 1, 2].map((i) => {
              const drop = Math.min(1, (z - levels.MNDBT) / 2.4);
              const len = 30 + drop * 34;
              return (
                <path
                  key={i}
                  d={`M ${sx(xCrestL) + 2 + i * 5} ${yCrest - 1}
                      q ${-6 - i * 2} ${-10 - i * 2} ${-2 - i * 2} ${-len * 0.55}
                      q ${3 + i} ${-len * 0.3} ${8 + i * 2} ${-len * 0.42}`}
                  fill="none"
                  stroke="url(#jetGrad)"
                  strokeWidth={2.6 - i * 0.5}
                  strokeLinecap="round"
                  opacity={0.75 - i * 0.15}
                  className="glow-breathe"
                />
              );
            })}
          </g>
        )}

        {/* Đường ngưỡng tràn */}
        <line
          x1={sx(xCrestL) - 18}
          x2={sx(xCrestR) + 18}
          y1={sy(levels.MNDBT)}
          y2={sy(levels.MNDBT)}
          stroke="var(--ok)"
          strokeWidth={1.6}
          strokeDasharray="6 4"
          opacity={0.9}
        />
        <text
          x={sx(xCrestR) + 22}
          y={sy(levels.MNDBT) + 3}
          fontSize={9.5}
          fill="var(--ok)"
          className="num"
        >
          ngưỡng tràn +{fmt(levels.MNDBT, 2)}
        </text>

        {/* Mốc cao trình */}
        {labelRows.map((h) => (
          <g key={h.label}>
            <line
              x1={PAD.left}
              x2={w - PAD.right}
              y1={h.yLine}
              y2={h.yLine}
              stroke={h.tone}
              strokeWidth={1}
              strokeDasharray="3 5"
              opacity={0.5}
            />
            <text
              x={w - PAD.right - 2}
              y={h.yText}
              fontSize={9}
              textAnchor="end"
              fill={h.tone}
              className="num"
            >
              {h.label} +{fmt(h.z, 2)}
            </text>
          </g>
        ))}

        {/* ΔZ */}
        <g>
          <line
            x1={sx(xCrestL) - 4}
            x2={sx(xCrestL) - 4}
            y1={yCrest}
            y2={yWater}
            stroke="var(--ink)"
            strokeWidth={1.2}
          />
          <line
            x1={sx(xCrestL) - 8}
            x2={sx(xCrestL) + 1}
            y1={yCrest}
            y2={yCrest}
            stroke="var(--ink)"
            strokeWidth={1.2}
          />
          <line
            x1={sx(xCrestL) - 8}
            x2={sx(xCrestL) + 1}
            y1={yWater}
            y2={yWater}
            stroke="var(--ink)"
            strokeWidth={1.2}
          />
          {Math.abs(yCrest - yWater) > 24 && (
            <text
              x={sx(xCrestL) - 10}
              y={(yCrest + yWater) / 2}
              fontSize={10}
              textAnchor="end"
              fill="var(--ink)"
              className="num"
              fontWeight={600}
            >
              ΔZ {fmt(freeboard, 2)} m
            </text>
          )}
        </g>

        {/* Nhãn mực nước */}
        <g>
          <circle cx={sx(xWaterEdge)} cy={yWater} r={3.6} fill="var(--hydro)" filter="url(#waterGlow)" />
          {(() => {
            const label = `${fmtSigned(z)} m`;
            // Đặt sát mép trái của vùng nước để không đè lên nhãn ΔZ / ngưỡng tràn.
            const tx = PAD.left + 6;
            const tw = label.length * 6.6 + 10;
            return (
              <g>
                <rect
                  x={tx - 3}
                  y={yWater - 17}
                  width={tw}
                  height={14}
                  rx={4}
                  fill="var(--bg-elevated)"
                  stroke="var(--line-strong)"
                  strokeWidth={0.8}
                  opacity={0.94}
                />
                <text
                  x={tx + 2}
                  y={yWater - 6}
                  fontSize={10.5}
                  fill="var(--ink)"
                  fontWeight={700}
                  className="num"
                >
                  {label}
                </text>
              </g>
            );
          })()}
        </g>

        <text x={PAD.left} y={H - 6} fontSize={9} fill="var(--faint)">
          Kéo trực tiếp trên mặt cắt để đổi mực nước · thang cao trình +{Z_LO}…+{Z_HI} m
        </text>
      </svg>

      {/* Thanh trượt dự phòng (truy cập bàn phím) */}
      <label className="field" style={{ marginTop: 6 }}>
        <span style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Mực nước điều khiển</span>
          <b className="num" style={{ color: stateTone === "bad" ? "var(--bad)" : stateTone === "warn" ? "var(--warn)" : "var(--ok)" }}>
            {fmtSigned(z)} m
          </b>
        </span>
        <input
          type="range"
          min={levels.MNC - 3}
          max={Math.min(Z_HI, levels.tcs)}
          step={0.05}
          value={z}
          onChange={(e) => setWaterLevel(Number(e.target.value))}
          aria-label="Mực nước hồ (m)"
        />
      </label>

      {/* Bảng đọc số */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(112px, 1fr))",
          gap: 8,
          marginTop: 10,
        }}
      >
        <Readout label="Mực nước" value={<><AnimatedNumber value={z} format={(v) => fmtSigned(v)} /> m</>} />
        <Readout
          label="Dung tích"
          value={<><AnimatedNumber value={volume / 1e6} format={(v) => fmt(v, 2)} /> tr.m³</>}
          note={`${fmt(fillPct * 100, 0)} % dung tích MNDBT`}
        />
        <Readout
          label="Mặt hồ"
          value={<><AnimatedNumber value={surface / 1e6} format={(v) => fmt(v, 2)} /> km²</>}
        />
        <Readout
          label="Dự trữ ΔZ"
          value={`${fmt(freeboard, 2)} m`}
          tone={freeboard < 1 ? "bad" : freeboard < 2 ? "warn" : "ok"}
        />
      </div>

      {/* Thanh dung tích */}
      <div style={{ marginTop: 10 }}>
        <div
          style={{
            height: 6,
            borderRadius: 999,
            background: "color-mix(in srgb, var(--ink) 8%, transparent)",
            overflow: "hidden",
            border: "1px solid var(--line)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: "100%",
              transform: `scaleX(${Math.max(0.02, Math.min(1, fillPct))})`,
              transformOrigin: "left center",
              background:
                stateTone === "bad"
                  ? "linear-gradient(90deg, var(--bad), color-mix(in srgb, var(--warn) 82%, var(--bad)))"
                  : stateTone === "warn"
                    ? "linear-gradient(90deg, var(--warn), color-mix(in srgb, var(--warn) 62%, #fff))"
                    : "linear-gradient(90deg, var(--accent), var(--accent-2))",
              transition: "transform 170ms var(--ease), background-color 300ms var(--ease)",
              willChange: "transform",
            }}
          />
        </div>
        <div
          style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}
          className="tiny faint"
        >
          <span>MNC +{fmt(levels.MNC, 2)}</span>
          <span className="num">{fmt(fillPct * 100, 1)} %</span>
          <span>MNDBT +{fmt(levels.MNDBT, 2)}</span>
        </div>
      </div>
    </div>
  );
}

function Readout({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  note?: string;
  tone?: "ok" | "warn" | "bad";
}) {
  const color =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "bad"
          ? "var(--bad)"
          : "var(--ink)";
  return (
    <div
      style={{
        border: "1px solid var(--line)",
        borderRadius: 9,
        padding: "7px 9px",
        background: "color-mix(in srgb, var(--surface-solid) 45%, transparent)",
      }}
    >
      <div className="mono-label" style={{ fontSize: 9 }}>
        {label}
      </div>
      <b className="num" style={{ fontSize: 13.5, color }}>
        {value}
      </b>
      {note && (
        <div className="tiny faint" style={{ fontSize: 9.5, marginTop: 1 }}>
          {note}
        </div>
      )}
    </div>
  );
}

/** Memo hoá: chỉ vẽ lại khi mực nước / mốc cao trình đổi. */
export const DamSectionGauge = memo(DamSectionGaugeInner);
