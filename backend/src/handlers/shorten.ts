// Shorten URL handler

import { RedisClient } from "../lib/redis.ts";
import { encodeBase62 } from "../utils/base62.ts";

export async function handleShorten(
    request: Request,
    redis: RedisClient,
    baseUrl: string
): Promise<Response> {
    try {
        const body = await request.json();
        const longUrl = body.longUrl || body.url;

        if (!longUrl || typeof longUrl !== "string") {
            return new Response(
                JSON.stringify({ success: false, error: "Missing 'longUrl' field" }),
                { status: 400, headers: { "Content-Type": "application/json" } }
            );
        }

        // Validate URL
        try {
            new URL(longUrl);
        } catch {
            return new Response(
                JSON.stringify({ success: false, error: "Invalid URL format" }),
                { status: 400, headers: { "Content-Type": "application/json" } }
            );
        }

        // Increment counter and get new ID
        const counter = await redis.incr("counter");
        const shortId = encodeBase62(counter);

        // Store mapping
        await redis.set(`short:${shortId}`, longUrl);

        const shortUrl = `${baseUrl}/s/${shortId}`;

        return new Response(
            JSON.stringify({ success: true, data: shortUrl, shortId }),
            {
                status: 200,
                headers: { "Content-Type": "application/json" },
            }
        );
    } catch (error) {
        console.error("Error in handleShorten:", error);
        return new Response(
            JSON.stringify({ success: false, error: "Internal server error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
        );
    }
}
