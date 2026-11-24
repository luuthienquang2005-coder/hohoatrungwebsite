"use client";

/**
 * HeroStage — Banner toàn cảnh hồ Hòa Trung cho trang Tổng quan.
 *
 * Nền: ảnh trực giao UAV thật (public/twin-data/orthophoto/toan_canh.webp) phủ
 * gradient không gian, lưới tọa độ mờ và vệt sáng cyan. Không dùng ảnh stock.
 */

import { memo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Boxes, Radio, Waves } from "lucide-react";
import type { CmsContent } from "@/lib/data";
import { fmt, fmtDateISO, fmtSigned } from "@/lib/format";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

function HeroStageInner({
  cms,
  waterLevel,
  volume,
  latest,
  days,
  terrainYears,
  bimElements,
}: {
  cms: CmsContent;
  waterLevel: number;
  volume: number;
  latest: { date: string; mn: number } | null;
  days: number;
  terrainYears: string[];
  bimElements: number;
}) {
  const hero = cms.homepage.hero;

  return (
    <section
      className="glow-edge hero-stage"
      style={{
        position: "relative",
        overflow: "hidden",
        borderRadius: 18,
        border: "1px solid var(--line-strong)",
        minHeight: 380,
        display: "flex",
        alignItems: "flex-end",
        boxShadow: "var(--shadow-lift)",
      }}
    >
      {/* Ảnh trực giao thật + gradient không gian */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(90deg, rgba(4,9,17,.94) 0%, rgba(4,9,17,.78) 42%, rgba(4,9,17,.38) 100%), url('/twin-data/orthophoto/toan_canh.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center 42%",
          filter: "saturate(1.05)",
        }}
      />
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 60% 80% at 82% 18%, rgba(6,182,212,.24), transparent 62%), radial-gradient(ellipse 50% 60% at 10% 100%, rgba(30,64,175,.28), transparent 65%)",
        }}
      />
      <div
        aria-hidden
        className="grid-lines"
        style={{ position: "absolute", inset: 0, opacity: 0.5, mixBlendMode: "screen" }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          padding: "28px 28px 24px",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, .65fr)",
          gap: 24,
          alignItems: "end",
        }}
        className="hero-grid"
      >
        <div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 11px",
              borderRadius: 999,
              border: "1px solid rgba(56,189,248,.36)",
              background: "rgba(6,182,212,.1)",
              marginBottom: 14,
            }}
          >
            <Radio size={12} strokeWidth={2} color="#38BDF8" />
            <span
              className="mono-label"
              style={{ fontSize: 9.5, color: "#9BE7F5", letterSpacing: ".14em" }}
            >
              BẢN SAO SỐ SONG SINH · HỒ HÒA TRUNG · ĐÀ NẴNG
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(30px, 3.6vw, 46px)",
              lineHeight: 1.04,
              letterSpacing: "-0.035em",
              color: "#F2FAFF",
              textShadow: "0 2px 30px rgba(0,0,0,.45)",
            }}
          >
            {hero.title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="muted"
            style={{ margin: "0 0 8px", maxWidth: "62ch", fontSize: 13.5, color: "#d7e6f1" }}
          >
            {hero.subtitle}
          </motion.p>
          <p className="tiny" style={{ margin: "0 0 18px", maxWidth: "64ch", color: "#b7cad9" }}>
            {hero.context}
          </p>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/twin-3d" className="btn btn-primary" style={{ padding: "9px 16px", fontSize: 13 }}>
              <Boxes size={15} strokeWidth={1.9} />
              Khám phá Không gian 3D
              <ArrowRight size={14} strokeWidth={2.2} />
            </Link>
            <Link
              href="/dieu-hanh?src=PMF"
              className="btn"
              style={{
                padding: "9px 16px",
                fontSize: 13,
                background: "rgba(10,20,34,.62)",
                borderColor: "rgba(56,189,248,.4)",
                color: "#DBF6FF",
              }}
            >
              <Waves size={15} strokeWidth={1.9} color="#38BDF8" />
              Chạy Mô phỏng Lũ
            </Link>
          </div>
        </div>

        {/* Bảng số liệu sống */}
        <motion.div
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="hud hero-card"
          style={{ padding: "14px 15px", alignSelf: "end" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
            <span
              aria-hidden
              className="pulse-ring"
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "var(--ok)",
                boxShadow: "0 0 10px var(--ok)",
                display: "inline-block",
              }}
            />
            <span className="mono-label" style={{ fontSize: 9, color: "#a5d8ef" }}>
              TELEMETRY TRỰC TIẾP
            </span>
            <span style={{ flex: 1 }} />
            <span className="tiny" style={{ color: "#b7cad9", fontSize: 9.5 }}>
              {latest ? `07h00 ${fmtDateISO(latest.date)}` : "Chưa có số đo"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <div className="mono-label" style={{ fontSize: 8.5 }}>MỰC NƯỚC</div>
              <b className="num" style={{ fontSize: 22, letterSpacing: "-0.02em", color: "#E8F7FF" }}>
                <AnimatedNumber value={waterLevel} format={(v) => `${fmtSigned(v)} m`} />
              </b>
            </div>
            <div>
              <div className="mono-label" style={{ fontSize: 8.5 }}>DUNG TÍCH</div>
              <b className="num" style={{ fontSize: 22, letterSpacing: "-0.02em", color: "#E8F7FF" }}>
                <AnimatedNumber value={volume} format={(v) => `${fmt(v, 2)}`} />
                <span className="tiny" style={{ color: "#c2d6e4" }}> tr.m³</span>
              </b>
            </div>
          </div>

          <div
            style={{
              marginTop: 10,
              paddingTop: 9,
              borderTop: "1px solid var(--line)",
              display: "grid",
              gap: 4,
              fontSize: 10.5,
              color: "#c2d6e4",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>Chuỗi thực đo</span>
              <b className="num" style={{ color: "#e3f2fa" }}>{days.toLocaleString("vi-VN")} ngày</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>Mốc UAV</span>
              <b className="num" style={{ color: "#e3f2fa" }}>{terrainYears.join(" · ")}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>Cấu kiện BIM</span>
              <b className="num" style={{ color: "#e3f2fa" }}>
                {bimElements.toLocaleString("vi-VN")}
              </b>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Dải sóng đáy banner */}
      <svg
        aria-hidden
        viewBox="0 0 1440 70"
        preserveAspectRatio="none"
        style={{ position: "absolute", left: 0, right: 0, bottom: -1, width: "100%", height: 54, opacity: 0.5 }}
      >
        <defs>
          <linearGradient id="heroWave" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity=".7" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,44 C180,24 340,64 520,44 C700,24 880,58 1060,40 C1240,22 1360,50 1440,38 L1440,70 L0,70 Z"
          fill="url(#heroWave)"
          opacity=".5"
        />
        <path
          className="wave-shift"
          d="M0,52 C160,34 320,66 480,50 C640,34 800,62 960,48 C1120,34 1280,58 1440,46 L1440,70 L0,70 Z"
          fill="url(#heroWave)"
          opacity=".35"
        />
      </svg>
    </section>
  );
}

/** Memo hoá: chỉ vẽ lại khi props đổi. */
export const HeroStage = memo(HeroStageInner);
