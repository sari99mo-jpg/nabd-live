import { NextResponse } from "next/server";

interface BucketEntry { count: number; resetAt: number; }
const buckets = new Map<string, BucketEntry>();
let opsCounter = 0;

function pruneExpired(now: number) {
  opsCounter += 1;
  if (opsCounter % 200 !== 0) return;
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

export function getClientIdentifier(request: Request, userId?: string): string {
  if (userId) return `uid:${userId}`;
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return `ip:${ip}`;
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number) {
  const now = Date.now();
  pruneExpired(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: maxRequests - 1, resetAt };
  }
  if (existing.count >= maxRequests) return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - existing.count), resetAt: existing.resetAt };
}

export function tooManyRequestsResponse(resetAt: number): NextResponse {
  const retryAfterSec = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return NextResponse.json(
    { error: `تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار ${retryAfterSec} ثانية.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
  );
}
