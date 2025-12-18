// Rate limiting middleware using Redis sliding window algorithm

import { RedisClient } from "../lib/redis.ts";

export interface RateLimitConfig {
    max: number;        // Maximum requests allowed
    windowSeconds: number;  // Time window in seconds
}

/**
 * Extract client IP from request, supporting proxy headers
 */
function getClientIp(request: Request): string {
    // Check for X-Forwarded-For header (common in proxies/load balancers)
    const forwardedFor = request.headers.get("X-Forwarded-For");
    if (forwardedFor) {
        // X-Forwarded-For can contain multiple IPs, take the first one
        return forwardedFor.split(",")[0].trim();
    }

    // Fallback to X-Real-IP
    const realIp = request.headers.get("X-Real-IP");
    if (realIp) {
        return realIp;
    }

    // In Deno Deploy, use CF-Connecting-IP if available (Cloudflare)
    const cfIp = request.headers.get("CF-Connecting-IP");
    if (cfIp) {
        return cfIp;
    }

    // Fallback to a placeholder (in serverless environments, there's no direct socket access)
    return "unknown";
}

/**
 * Rate limiting middleware
 * @param request HTTP request
 * @param redis Redis client instance
 * @param endpoint Endpoint identifier (e.g., "shorten", "redirect")
 * @param config Rate limit configuration
 * @returns Response if rate limited, null if allowed
 */
export async function rateLimitMiddleware(
    request: Request,
    redis: RedisClient,
    endpoint: string,
    config: RateLimitConfig
): Promise<Response | null> {
    const clientIp = getClientIp(request);
    const key = `ratelimit:${clientIp}:${endpoint}`;

    const allowed = await redis.checkRateLimit(
        key,
        config.max,
        config.windowSeconds
    );

    if (!allowed) {
        return new Response(
            JSON.stringify({
                success: false,
                error: "Rate limit exceeded",
                message: `Too many requests. Please try again in ${config.windowSeconds} seconds.`,
                retryAfter: config.windowSeconds,
            }),
            {
                status: 429,
                headers: {
                    "Content-Type": "application/json",
                    "Retry-After": config.windowSeconds.toString(),
                },
            }
        );
    }

    return null;
}
