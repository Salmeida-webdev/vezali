import { createServer, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { access, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("out");
const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"], [".json", "application/json; charset=utf-8"],
  [".png", "image/png"], [".webp", "image/webp"], [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"], [".woff2", "font/woff2"],
]);

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    if (pathname.startsWith("/api/")) {
      const api = new URL(process.env.VEZALI_API_ORIGIN ?? "http://127.0.0.1:8787");
      const proxyRequest = api.protocol === "https:" ? httpsRequest : httpRequest;
      const upstream = proxyRequest({
        protocol: api.protocol,
        hostname: api.hostname,
        port: api.port,
        method: request.method,
        path: request.url,
        headers: { ...request.headers, host: api.host },
      }, (upstreamResponse) => {
        response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
        upstreamResponse.pipe(response);
      });
      upstream.on("error", () => {
        if (!response.headersSent) response.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
        response.end(JSON.stringify({ error: "Inicie a API local em http://127.0.0.1:8787." }));
      });
      request.pipe(upstream);
      return;
    }
    const relative = path.normalize(pathname.replace(/^\/+/, ""));
    let file = path.resolve(root, !relative || relative === "." ? "index.html" : relative);
    if (file !== root && !file.startsWith(`${root}${path.sep}`)) throw new Error("Invalid path");
    try { await access(file); } catch { file = path.resolve(file, "index.html"); }
    if (file !== root && !file.startsWith(`${root}${path.sep}`)) throw new Error("Invalid path");
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": contentTypes.get(path.extname(file)) ?? "application/octet-stream",
      "Cache-Control": file.includes(`${path.sep}_next${path.sep}static${path.sep}`) ? "public, max-age=31536000, immutable" : "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Não encontrado.");
  }
});

const port = Number(process.env.PORT ?? 4173);
server.listen(port, "127.0.0.1", () => console.log(`Prévia local em http://127.0.0.1:${port}`));
