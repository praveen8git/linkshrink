// Redirect handler

import { RedisClient } from "../lib/redis.ts";

export async function handleRedirect(
    shortId: string,
    redis: RedisClient
): Promise<Response> {
    try {
        const longUrl = await redis.get(`short:${shortId}`);

        if (!longUrl) {
            return new Response("Short URL not found", { status: 404 });
        }

        return new Response(null, {
            status: 302,
            headers: { Location: longUrl },
        });
    } catch (error) {
        console.error("Error in handleRedirect:", error);
        return new Response("Internal server error", { status: 500 });
    }
}
