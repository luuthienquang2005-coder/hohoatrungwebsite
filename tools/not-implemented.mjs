#!/usr/bin/env node
/**
 * not-implemented.mjs — cho các lệnh trong CLAUDE.md §13 chưa có chức năng ở giai đoạn hiện tại.
 * In thông báo rõ ràng và thoát mã 0 (không làm đỏ pipeline vì lệnh chưa làm).
 */
const msg = process.argv.slice(2).join(' ') || 'Lệnh này';
console.log(`${msg}: chưa triển khai ở giai đoạn hiện tại. Xem docs/TIEN_DO.md.`);
process.exit(0);
