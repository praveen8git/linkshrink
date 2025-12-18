// Health check handler

export function handleHealthCheck(): Response {
    return new Response(
        JSON.stringify({
            service: "Link Shrink",
            status: "healthy",
            version: "1.0.0",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
    );
}
