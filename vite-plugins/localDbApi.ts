import fs from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export function localDbApiPlugin(): Plugin {
  return {
    name: "local-db-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== "/local-api/transactions" || req.method !== "PUT") {
          next();
          return;
        }

        try {
          const raw = await readBody(req);
          const body = JSON.parse(raw) as { transactions?: unknown };
          if (!Array.isArray(body.transactions)) {
            sendJson(res, 400, { error: "Expected { transactions: [] }" });
            return;
          }

          const dbPath = path.resolve(server.config.root, "db.json");
          const db = JSON.parse(await fs.readFile(dbPath, "utf8")) as Record<string, unknown>;
          db.transactions = body.transactions;
          await fs.writeFile(dbPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");

          sendJson(res, 200, body.transactions);
        } catch (error) {
          sendJson(res, 500, { error: error instanceof Error ? error.message : "Import failed." });
        }
      });
    },
  };
}
