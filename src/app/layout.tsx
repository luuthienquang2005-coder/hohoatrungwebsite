import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

/**
 * Font tự lưu trữ (next/font tải lúc build và phục vụ từ chính ứng dụng)
 * → chạy offline trong phòng thi không phụ thuộc Google.
 *
 * Be Vietnam Pro: hỗ trợ đầy đủ dấu tiếng Việt ở cấp độ thiết kế.
 * Inter: thân bài và giao diện.
 * JetBrains Mono: mọi số liệu kỹ thuật, bật tabular-nums qua class .num.
 */
const display = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const body = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HT-HydroTwin · Bản sao số hồ chứa nước Hòa Trung",
    template: "%s · HT-HydroTwin",
  },
  description:
    "Bản sao số song sinh hồ chứa nước Hòa Trung: hồ sơ kỹ thuật, địa hình UAV, mô hình BIM, " +
    "mô phỏng điều tiết lũ và hỗ trợ ra quyết định vận hành.",
  applicationName: "HT-HydroTwin",
  authors: [{ name: "Trường Đại học Thủy lợi" }],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ECF2F7" },
    { media: "(prefers-color-scheme: dark)", color: "#060B14" },
  ],
};

/**
 * Đặt data-theme TRƯỚC khi vẽ để chuyển sáng/tối không nháy nền.
 * MẶC ĐỊNH: Dark Command Mode — chỉ chuyển sang Light khi người dùng đã chọn.
 */
const THEME_INIT = `(function(){try{var t=localStorage.getItem('ht-theme');document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark');}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
