/**
 * Tầng lưu trữ phía máy chủ: đọc/ghi JSON an toàn.
 *
 * - Ghi ATOMIC: ghi ra file tạm cùng thư mục rồi `rename` — không bao giờ để
 *   lại file nửa vời nếu tiến trình chết giữa chừng.
 * - Validate bằng zod TRƯỚC khi ghi, để dữ liệu hỏng không vào được đĩa.
 * - `baseline-data.json` và `cms-seed.json` là bất biến: chỉ đọc.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const DATA_DIR = path.join(process.cwd(), "data");

/* ---------------------------------- Zod ----------------------------------- */

export const ConflictSchema = z.object({
  code: z.string().min(1),
  group: z.string(),
  content: z.string(),
  sources: z.string(),
  handling: z.string(),
  status: z.string(),
});

export const InventorySchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  group: z.string(),
  priority: z.enum(["A", "B", "C"]),
  status: z.string(),
  note: z.string(),
});

export const PresentationStepSchema = z.object({
  n: z.number(),
  title: z.string().min(1),
  script: z.string(),
  route: z.string(),
  action: z.string(),
});

export const CmsSchema = z.object({
  _meta: z.object({
    version: z.number(),
    seededFrom: z.string(),
    generator: z.string(),
    note: z.string(),
  }),
  identity: z.object({
    name: z.string(),
    name_en: z.string(),
    ten: z.string(),
    ver: z.string(),
    org: z.string(),
    crs: z.string(),
    location: z.string(),
    stream: z.string(),
    grade: z.string(),
    regulation: z.string(),
    commissioned: z.number(),
    source: z.string(),
  }),
  homepage: z.object({
    hero: z.object({
      kicker: z.string(),
      title: z.string().min(1),
      subtitle: z.string(),
      context: z.string(),
    }),
    disclaimer: z.string(),
    systemDoesNot: z.array(z.string()),
  }),
  headworks: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      role: z.string(),
      focus: z.string(),
      specs: z.array(z.object({ label: z.string(), value: z.string(), unit: z.string() })),
      source: z.string(),
      note: z.string().optional(),
    }),
  ),
  components9: z.array(
    z.object({ name: z.string(), have: z.string(), confidence: z.string(), gap: z.string() }),
  ),
  characteristics: z.array(
    z.object({
      k: z.string(),
      v: z.number().nullable(),
      dv: z.string(),
      nhan: z.string(),
      nguon: z.string(),
    }),
  ),
  lockedParams: z.array(
    z.object({
      group: z.string(),
      name: z.string(),
      value: z.number(),
      unit: z.string(),
      source: z.string(),
      conflict: z.string().nullable(),
    }),
  ),
  inventory: z.array(InventorySchema),
  decisionQuestions: z.array(z.object({ q: z.string(), answer: z.string(), note: z.string() })),
  conflicts: z.array(ConflictSchema),
  missing: z.array(z.string()),
  sedimentation: z.object({
    annual: z.number().nullable(),
    years: z.number(),
    total: z.number(),
    zbcTheory: z.number(),
    zbcOther: z.number(),
    method: z.string(),
    source: z.string(),
    note: z.string(),
  }),
  documents: z.array(
    z.object({
      file: z.string(),
      title: z.string(),
      pages: z.number().nullable(),
      role: z.string(),
    }),
  ),
  maturity: z.array(z.object({ level: z.string(), state: z.string(), note: z.string() })),
  presentation: z.array(PresentationStepSchema),
  /** Số đọc nhập tay từ Admin (ưu tiên hiển thị nếu mới hơn chuỗi gốc). */
  manualReading: z
    .object({ date: z.string(), mn: z.number(), note: z.string().default("") })
    .nullable()
    .optional(),
  portal: z.object({
    title: z.string(),
    audience: z.string(),
    message: z.string(),
    legalNote: z.string(),
    hotlines: z.array(z.object({ label: z.string(), number: z.string() })),
    notices: z.array(z.object({ title: z.string(), detail: z.string(), tone: z.string() })),
    disclaimer: z.string(),
  }),
  decisionLog: z.array(
    z.object({
      at: z.string(),
      scenario: z.string(),
      zmax: z.number(),
      note: z.string(),
      operator: z.string(),
    }),
  ),
});

export type Cms = z.infer<typeof CmsSchema>;

export const DecisionSchema = z.object({
  at: z.string().max(40),
  scenario: z.string().min(1).max(300),
  zmax: z.number().finite(),
  note: z.string().max(600),
  operator: z.string().min(1).max(120),
});

export type Decision = z.infer<typeof DecisionSchema>;

/* ------------------------------- Ghi atomic -------------------------------- */

export async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  const target = path.join(DATA_DIR, file);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  const body = JSON.stringify(value, null, 2);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(tmp, body, "utf8");
  await fs.rename(tmp, target);
}

async function readJson(file: string): Promise<unknown> {
  const raw = await fs.readFile(path.join(DATA_DIR, file), "utf8");
  return JSON.parse(raw);
}

/* ---------------------------------- CMS ----------------------------------- */

export async function readCms(): Promise<Cms> {
  const parsed = CmsSchema.safeParse(await readJson("cms-content.json"));
  if (!parsed.success) {
    throw new Error(
      "cms-content.json không hợp lệ: " + parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    );
  }
  return parsed.data;
}

/** Validate rồi ghi atomic. Không bao giờ ghi nếu validate thất bại. */
export async function writeCms(input: unknown): Promise<Cms> {
  const parsed = CmsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(
      "Dữ liệu CMS không hợp lệ: " + parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    );
  }
  await writeJsonAtomic("cms-content.json", parsed.data);
  return parsed.data;
}

/** Khôi phục nội dung chuẩn gốc từ cms-seed.json. */
export async function resetCmsToSeed(): Promise<Cms> {
  const seed = CmsSchema.parse(await readJson("cms-seed.json"));
  await writeJsonAtomic("cms-content.json", seed);
  return seed;
}

/* ------------------------------ Nhật ký quyết định ------------------------ */

const LOG_FILE = "decision-log.json";

export async function readDecisions(): Promise<Decision[]> {
  try {
    const raw = await readJson(LOG_FILE);
    if (Array.isArray(raw)) return raw.filter((d) => DecisionSchema.safeParse(d).success) as Decision[];
    return [];
  } catch {
    return [];
  }
}

export async function appendDecision(input: unknown): Promise<Decision[]> {
  const parsed = DecisionSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(
      "Nhật ký không hợp lệ: " + parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    );
  }
  const list = await readDecisions();
  list.unshift(parsed.data);
  const capped = list.slice(0, 500);
  await writeJsonAtomic(LOG_FILE, capped);
  return capped;
}
