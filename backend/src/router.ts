// Request router

import { RedisClient } from "./lib/redis.ts";
import { addCorsHeaders, handleCorsPreFlight } from "./middleware/cors.ts";
import { rateLimitMiddleware, RateLimitConfig } from "./middleware/ratelimit.ts";
import { handleShorten } from "./handlers/shorten.ts";
import { handleRedirect } from "./handlers/redirect.ts";
import { handleHealthCheck } from "./handlers/health.ts";

export interface RateLimitConfigs {
    shorten: RateLimitConfig;
    redirect: RateLimitConfig;
}

export function createRouter(
    redis: RedisClient,
    baseUrl: string,
    rateLimits: RateLimitConfigs
) {
    return async function handleRequest(request: Request): Promise<Response> {
        const url = new URL(request.url);
        const { pathname } = url;
        const method = request.method;

        // Handle CORS preflight
        if (method === "OPTIONS") {
            return handleCorsPreFlight();
        }

        let response: Response;

        // Route: POST /api/shorten
        if (method === "POST" && pathname === "/api/shorten") {
            // Check rate limit
            const rateLimitResponse = await rateLimitMiddleware(
                request,
                redis,
                "shorten",
                rateLimits.shorten
            );
            if (rateLimitResponse) {
                response = rateLimitResponse;
            } else {
                response = await handleShorten(request, redis, baseUrl);
            }
        }
        // Route: GET /s/{shortId}
        else if (method === "GET" && pathname.startsWith("/s/")) {
            // Check rate limit
            const rateLimitResponse = await rateLimitMiddleware(
                request,
                redis,
                "redirect",
                rateLimits.redirect
            );
            if (rateLimitResponse) {
                response = rateLimitResponse;
            } else {
                const shortId = pathname.slice(3); // Remove "/s/"
                response = await handleRedirect(shortId, redis);
            }
        }
        // Route: GET / (Health check)
        else if (method === "GET" && pathname === "/") {
            response = handleHealthCheck();
        }
        // 404 for unknown routes
        else {
            response = new Response("Not Found", { status: 404 });
        }

        // Add CORS headers to all responses
        addCorsHeaders(response.headers);
        return response;
    };
}
