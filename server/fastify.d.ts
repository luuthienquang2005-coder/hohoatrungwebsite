/**
 * fastify.d.ts — bổ sung kiểu cho các decorator của server (không có file .d.ts thư viện).
 */
import type {} from 'fastify';
import type { Db } from './db.ts';
import type { ContentStore } from './content-store.ts';

declare module 'fastify' {
  interface FastifyInstance {
    htStore: ContentStore;
    htDb: Db;
  }
}
