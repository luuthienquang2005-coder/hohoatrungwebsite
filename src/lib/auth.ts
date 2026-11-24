/**
 * Xác thực Admin bằng session cookie HMAC-SHA256 (không phụ thuộc DB ngoài).
 *
 * Chạy được cả ở Edge (middleware) và Node (route handler) vì chỉ dùng Web Crypto.
 *
 * Cấu hình qua `.env.local`:
 *   ADMIN_USER       (mặc định: admin)
 *   ADMIN_PASSWORD   (mặc định: HoaTrung@2026 — chỉ cho bản demo)
 *   SESSION_SECRET   (bắt buộc đổi trước khi triển khai thật)
 *
 * Phiên có hạn 8 giờ, ký bằng HMAC-SHA256 trên chuỗi `user.exp`.
 */

export const SESSION_COOKIE = "ht_session";
export const SESSION_TTL_SEC = 8 * 60 * 60;

const enc = new TextEncoder();

function env(name: string, fallback: string): string {
  const v = process.env[name];
  return v && v.length > 0 ? v : fallback;
}

export function adminUser(): string {
  return env("ADMIN_USER", "admin");
}

function adminPassword(): string {
  return env("ADMIN_PASSWORD", "HoaTrung@2026");
}

function sessionSecret(): string {
  return env("SESSION_SECRET", "ht-hydrotwin-demo-secret-doi-truoc-khi-trien-khai");
}

/** Có đang dùng mật khẩu mặc định không (để Admin cảnh báo). */
export function usingDefaultCredentials(): boolean {
  return !process.env.ADMIN_PASSWORD;
}

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return b64url(sig);
}

/** So sánh chuỗi thời gian không đổi để tránh tấn công đếm thời gian. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Kiểm tra thông tin đăng nhập. */
export function checkCredentials(user: string, password: string): boolean {
  return safeEqual(user, adminUser()) && safeEqual(password, adminPassword());
}

/** Tạo giá trị cookie phiên. */
export async function createSession(user: string): Promise<string> {
  const exp = Date.now() + SESSION_TTL_SEC * 1000;
  const payload = `${user}.${exp}`;
  const sig = await hmac(payload);
  return `${payload}.${sig}`;
}

/** Xác thực cookie phiên; trả tên người dùng hoặc null. */
export async function verifySession(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [user, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const expected = await hmac(`${user}.${expStr}`);
  if (!safeEqual(sig, expected)) return null;
  return user;
}

/** Tuỳ chọn cookie dùng chung. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SEC,
    // Mặc định KHÔNG bật Secure để chạy được qua http://localhost khi thuyết trình.
    // Bật bằng COOKIE_SECURE=1 khi triển khai thật sau HTTPS.
    secure: process.env.COOKIE_SECURE === "1",
  };
}
