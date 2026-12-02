/// <reference types="vite/client" />

declare module "virtual:ht-nhung" {
  const ok: boolean;
  export default ok;
}

/* Bản offline: worker nhúng inline qua `?worker&inline` (cần một tệp tách để tránh vòng import). */
declare module "*?worker&inline" {
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
