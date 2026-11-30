import { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'node:net';
import { Duplex } from 'node:stream';
import type { Express } from 'express';

export interface InvokeRequestOptions {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface InvokeResponse<T = unknown> {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  text: string;
  json: () => T;
}

/**
 * Invokes an Express app completely in-process without binding TCP sockets.
 */
export async function invokeApp<T = unknown>(
  app: Express,
  options: InvokeRequestOptions
): Promise<InvokeResponse<T>> {
  const socket = new Duplex({
    read() {},
    write(_chunk, _encoding, callback) {
      callback();
    },
  }) as unknown as Socket;
  Object.assign(socket, {
    remoteAddress: '127.0.0.1',
    encrypted: false,
  });

  const req = new IncomingMessage(socket);
  req.method = (options.method ?? 'GET').toUpperCase();
  req.url = options.url;

  const normalizedHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    normalizedHeaders[key.toLowerCase()] = value;
  }

  let bodyBuffer: Buffer | null = null;
  if (options.body !== undefined) {
    const serialized =
      typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    bodyBuffer = Buffer.from(serialized, 'utf8');
    if (!normalizedHeaders['content-type']) {
      normalizedHeaders['content-type'] = 'application/json';
    }
    normalizedHeaders['content-length'] = String(bodyBuffer.byteLength);
  }
  req.headers = normalizedHeaders;

  if (bodyBuffer) {
    req.push(bodyBuffer);
  }
  req.push(null);

  const res = new ServerResponse(req);
  const chunks: Buffer[] = [];

  return new Promise<InvokeResponse<T>>((resolve, reject) => {
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const result = (origEnd as (...a: unknown[]) => ServerResponse)(chunk, ...args);
      const text = Buffer.concat(chunks).toString('utf8');
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text,
        json: () => JSON.parse(text) as T,
      });
      return result;
    }) as typeof res.end;

    app(req, res, (err?: unknown) => {
      if (err) reject(err);
    });
  });
}
