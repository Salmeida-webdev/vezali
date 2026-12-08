import { DELETE, GET, PATCH, POST } from "./api-route";

const handlers = { DELETE, GET, PATCH, POST } as const;

const worker = {
  fetch(request: Request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const method = request.method as keyof typeof handlers;
    const handler = handlers[method];
    if (!handler) {
      return new Response(JSON.stringify({ error: "Método não permitido." }), {
        status: 405,
        headers: { "Allow": "GET, POST, PATCH, DELETE", "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    return handler(request);
  },
};

export default worker;
