import type { ZodType } from 'zod';

/**
 * schema-form-util.ts — tiện ích thuần cho form sinh từ zod (không phải component).
 * Tách khỏi `schema-form.tsx` để Fast Refresh không báo lỗi "file chỉ nên xuất component".
 */

type Def = { type: string; [k: string]: unknown };

function defOf(s: ZodType): Def {
  return (s as unknown as { def: Def }).def;
}

/**
 * Bóc wrapper (default/prefault/optional/nullable) để lấy lõi, đồng thời cho biết
 * trường có nhận `null` / được phép vắng hay không.
 */
export function loi(s: ZodType): { s: ZodType; nullable: boolean; optional: boolean } {
  let cur: ZodType = s;
  let nullable = false;
  let optional = false;
  for (let i = 0; i < 12; i++) {
    const d = defOf(cur);
    if (d.type === 'default' || d.type === 'prefault') {
      cur = d.innerType as ZodType;
      continue;
    }
    if (d.type === 'optional') {
      optional = true;
      cur = d.innerType as ZodType;
      continue;
    }
    if (d.type === 'nullable') {
      nullable = true;
      cur = d.innerType as ZodType;
      continue;
    }
    break;
  }
  return { s: cur, nullable, optional };
}

export { defOf };

function phanDuong(duong: string): string[] {
  return duong
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);
}

/** Form đọc/ghi bằng object bất biến: trả bản sao đã sửa ở đường dẫn `duong`. */
export function datTai(obj: unknown, duong: string, gt: unknown): unknown {
  const phan = phanDuong(duong);
  if (!phan.length) return gt;
  const [dau, ...con] = phan as [string, ...string[]];
  const laSo = /^\d+$/.test(dau);
  const ban = laSo ? [...(Array.isArray(obj) ? obj : [])] : { ...((obj ?? {}) as Record<string, unknown>) };
  if (laSo) (ban as unknown[])[Number(dau)] = con.length ? datTai((obj as unknown[])?.[Number(dau)], con.join('.'), gt) : gt;
  else (ban as Record<string, unknown>)[dau] = con.length ? datTai((obj as Record<string, unknown>)?.[dau], con.join('.'), gt) : gt;
  return ban;
}

/** Sinh giá trị rỗng hợp lý theo kiểu (không phải dữ kiện — chủ dự án tự sửa). */
export function giaTriMacDinh(s: ZodType): unknown {
  const { s: loiS, nullable } = loi(s);
  if (nullable) return null;
  const d = defOf(loiS);
  switch (d.type) {
    case 'string':
      return '';
    case 'number':
    case 'bigint':
      return 0;
    case 'boolean':
      return false;
    case 'enum':
      return (loiS as unknown as { options: string[] }).options[0] ?? '';
    case 'array':
      return [];
    case 'object': {
      const shape = (d.shape ?? {}) as Record<string, ZodType>;
      const o: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(shape)) o[k] = giaTriMacDinh(v);
      return o;
    }
    case 'default':
      return d.defaultValue;
    default:
      return null;
  }
}
