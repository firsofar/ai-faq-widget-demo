export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

export interface RateLimiter {
  check(ip: string, now?: number): RateLimitResult;
  reset(): void;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, number[]>();

  return {
    check(ip: string, now: number = Date.now()): RateLimitResult {
      const key = ip.trim() || "unknown";
      const cutoff = now - windowMs;
      const existing = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

      if (existing.length >= limit) {
        const oldest = existing[0] ?? now;
        const retryAfterMs = Math.max(1_000, oldest + windowMs - now);
        buckets.set(key, existing);
        return {
          allowed: false,
          retryAfterSec: Math.ceil(retryAfterMs / 1_000),
        };
      }

      existing.push(now);
      buckets.set(key, existing);
      return { allowed: true, retryAfterSec: 0 };
    },
    reset() {
      buckets.clear();
    },
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

export const chatRateLimiter = createRateLimiter(30, 60_000);
export const ticketRateLimiter = createRateLimiter(20, 60_000);
