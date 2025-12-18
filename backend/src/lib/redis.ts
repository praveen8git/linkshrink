export class RedisClient {
    private url: string;
    private token: string;

    constructor(url: string, token: string) {
        this.url = url;
        this.token = token;
    }

    private async execute<T>(command: string[]): Promise<T> {
        const response = await fetch(this.url, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(command),
        });

        if (!response.ok) {
            throw new Error(`Redis error: ${response.statusText}`);
        }

        const data = await response.json();
        return data.result;
    }

    async incr(key: string): Promise<number> {
        return await this.execute(["INCR", key]);
    }

    async set(key: string, value: string): Promise<string> {
        return await this.execute(["SET", key, value]);
    }

    async get(key: string): Promise<string | null> {
        return await this.execute(["GET", key]);
    }

    /**
     * Check if a request should be rate limited using sliding window algorithm
     * @param key Redis key for this rate limit (e.g., "ratelimit:ip:127.0.0.1:shorten")
     * @param limit Maximum number of requests allowed in the window
     * @param windowSeconds Time window in seconds
     * @returns true if request is allowed, false if rate limited
     */
    async checkRateLimit(
        key: string,
        limit: number,
        windowSeconds: number
    ): Promise<boolean> {
        const now = Date.now();
        const windowStart = now - windowSeconds * 1000;

        // Remove old entries outside the window
        await this.execute(["ZREMRANGEBYSCORE", key, "0", windowStart.toString()]);

        // Count current entries in the window
        const count = await this.execute<number>(["ZCARD", key]);

        // If under limit, add new entry
        if (count < limit) {
            await this.execute(["ZADD", key, now.toString(), now.toString()]);
            // Set TTL to window duration + 1 second for cleanup
            await this.execute(["EXPIRE", key, (windowSeconds + 1).toString()]);
            return true;
        }

        return false;
    }
}
