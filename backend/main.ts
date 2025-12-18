import { RedisClient } from "./src/lib/redis.ts";
import { createRouter, RateLimitConfigs } from "./src/router.ts";

const PORT = Deno.env.get("PORT") || "8000";
const UPSTASH_URL = Deno.env.get("UPSTASH_REDIS_REST_URL");
const UPSTASH_TOKEN = Deno.env.get("UPSTASH_REDIS_REST_TOKEN");
const BASE_URL = Deno.env.get("BASE_URL") || `http://localhost:${PORT}`;

// Rate limiting configuration
const rateLimits: RateLimitConfigs = {
    shorten: {
        max: parseInt(Deno.env.get("RATE_LIMIT_SHORTEN_MAX") || "10"),
        windowSeconds: parseInt(Deno.env.get("RATE_LIMIT_SHORTEN_WINDOW") || "60"),
    },
    redirect: {
        max: parseInt(Deno.env.get("RATE_LIMIT_REDIRECT_MAX") || "60"),
        windowSeconds: parseInt(Deno.env.get("RATE_LIMIT_REDIRECT_WINDOW") || "60"),
    },
};

if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    console.error("❌ Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN");
    Deno.exit(1);
}

// Initialize Redis client
const redis = new RedisClient(UPSTASH_URL, UPSTASH_TOKEN);

// Create router
const handleRequest = createRouter(redis, BASE_URL, rateLimits);

// Start server
console.log(`🚀 Link Shrink V2 running on ${BASE_URL}`);
console.log(`📊 Endpoints:`);
console.log(`   POST ${BASE_URL}/api/shorten`);
console.log(`   GET  ${BASE_URL}/s/{shortId}`);
console.log(`⚡ Rate Limits:`);
console.log(`   /api/shorten: ${rateLimits.shorten.max} requests per ${rateLimits.shorten.windowSeconds}s`);
console.log(`   /s/{shortId}: ${rateLimits.redirect.max} requests per ${rateLimits.redirect.windowSeconds}s`);

Deno.serve({ port: parseInt(PORT) }, handleRequest);
