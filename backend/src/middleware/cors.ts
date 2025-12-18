export function addCorsHeaders(headers: Headers): void {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
}

export function handleCorsPreFlight(): Response {
    const headers = new Headers();
    addCorsHeaders(headers);
    return new Response(null, { status: 204, headers });
}
