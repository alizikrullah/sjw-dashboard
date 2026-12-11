import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.path}` } });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: { message: 'Validation error', details: err.flatten() } });
  }

  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { message: err.message } });
  }

  // Error ga terduga (koneksi DB putus, bug, dst) -- JANGAN pernah kirim err.message
  // asli ke client, bisa bocorin stack trace/path file/detail internal. Log di server,
  // client cuma dapet pesan generik.
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: { message: 'Terjadi kesalahan di server, coba lagi beberapa saat.' } });
}
