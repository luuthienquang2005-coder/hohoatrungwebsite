"use client";

/**
 * Chuyển Dark Command / Light Auditorium.
 * MẶC ĐỊNH: Dark Command (tối ưu trình diễn 3D, vệ tinh & hội đồng).
 * Ghi lựa chọn vào localStorage; `<html data-theme>` được đặt bởi script
 * trong <head> trước khi vẽ để không nháy nền.
 */

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const cur = document.documentElement.getAttribute("data-theme");
    setTheme(cur === "light" ? "light" : "dark");
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.classList.add("theme-anim");
    try {
      window.localStorage.setItem("ht-theme", next);
    } catch {
      /* bỏ qua */
    }
    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-anim");
    }, 280);
  };

  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost"
      onClick={toggle}
      aria-label={theme === "dark" ? "Chuyển sang chế độ sáng hội trường" : "Chuyển sang chế độ tối chỉ huy"}
      title={theme === "dark" ? "Light Auditorium" : "Dark Command"}
      style={{ padding: "4px 7px" }}
    >
      {theme === "dark" ? <Sun size={14} strokeWidth={1.7} /> : <Moon size={14} strokeWidth={1.7} />}
    </button>
  );
}
