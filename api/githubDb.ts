import { randomUUID } from "node:crypto";

export type ApiRequest = {
  method?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  url?: string;
  on?: (event: "data" | "end" | "error", callback: (chunk?: Buffer) => void) => void;
};

export type ApiResponse = {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
  end: (body?: string) => void;
};

export type JsonObject = Record<string, unknown>;

export type GitHubDb = {
  admin: JsonObject;
  users: JsonObject[];
  transactions: JsonObject[];
};

type GitHubFileResponse = {
  content: string;
  encoding: string;
  sha: string;
};

type DbFile = {
  db: GitHubDb;
  sha: string;
};

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new HttpError(500, `Missing environment variable: ${name}`);
  }
  return value;
}

function githubConfig() {
  return {
    token: env("GITHUB_TOKEN"),
    owner: env("GITHUB_OWNER"),
    repo: env("GITHUB_REPO"),
    branch: process.env.GITHUB_BRANCH || "main",
    path: process.env.GITHUB_DB_PATH || "db.json",
  };
}

function githubHeaders() {
  return {
    Authorization: `Bearer ${env("GITHUB_TOKEN")}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "vite-project-vercel-api",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function normalizeDb(value: unknown): GitHubDb {
  const db = (value && typeof value === "object" ? value : {}) as Partial<GitHubDb>;
  return {
    admin: db.admin && typeof db.admin === "object" ? db.admin : {},
    users: Array.isArray(db.users) ? db.users : [],
    transactions: Array.isArray(db.transactions) ? db.transactions : [],
  };
}

function fileUrl(): string {
  const config = githubConfig();
  const encodedPath = config.path.split("/").map(encodeURIComponent).join("/");
  return `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${encodedPath}`;
}

function encodeDb(db: GitHubDb): string {
  return Buffer.from(`${JSON.stringify(db, null, 2)}\n`, "utf8").toString("base64");
}

function decodeDb(content: string): GitHubDb {
  const json = Buffer.from(content.replace(/\n/g, ""), "base64").toString("utf8");
  return normalizeDb(JSON.parse(json));
}

async function readDbFile(): Promise<DbFile> {
  const config = githubConfig();
  const response = await fetch(`${fileUrl()}?ref=${encodeURIComponent(config.branch)}`, {
    headers: githubHeaders(),
  });

  if (!response.ok) {
    throw new HttpError(response.status, `GitHub read failed: ${await response.text()}`);
  }

  const file = (await response.json()) as GitHubFileResponse;
  if (file.encoding !== "base64") {
    throw new HttpError(500, "GitHub returned an unsupported file encoding.");
  }

  return { db: decodeDb(file.content), sha: file.sha };
}

async function writeDbFile(db: GitHubDb, sha: string, message: string): Promise<void> {
  const config = githubConfig();
  const response = await fetch(fileUrl(), {
    method: "PUT",
    headers: githubHeaders(),
    body: JSON.stringify({
      message,
      content: encodeDb(db),
      sha,
      branch: config.branch,
    }),
  });

  if (!response.ok) {
    throw new HttpError(response.status, `GitHub write failed: ${await response.text()}`);
  }
}

function isConflict(error: unknown): boolean {
  return error instanceof HttpError && error.status === 409;
}

export async function getDb(): Promise<GitHubDb> {
  const file = await readDbFile();
  return file.db;
}

export async function mutateDb<T>(
  mutator: (db: GitHubDb) => T,
  message: string,
  retries = 3,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const file = await readDbFile();
      const result = mutator(file.db);
      await writeDbFile(file.db, file.sha, message);
      return result;
    } catch (error) {
      lastError = error;
      if (!isConflict(error) || attempt === retries - 1) {
        break;
      }
    }
  }

  throw lastError;
}

export function createId(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12);
}

export async function readJsonBody<T = JsonObject>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === "object") {
    return req.body as T;
  }

  if (typeof req.body === "string") {
    return JSON.parse(req.body) as T;
  }

  const body = await new Promise<string>((resolve, reject) => {
    let raw = "";
    req.on?.("data", (chunk?: Buffer) => {
      raw += chunk?.toString() || "";
    });
    req.on?.("end", () => resolve(raw));
    req.on?.("error", reject);
  });

  return (body ? JSON.parse(body) : {}) as T;
}

export function getRouteId(req: ApiRequest): string {
  const queryId = req.query?.id;
  if (typeof queryId === "string") return queryId;
  if (Array.isArray(queryId) && queryId[0]) return queryId[0];

  const pathname = new URL(req.url || "", "https://example.com").pathname;
  const id = pathname.split("/").filter(Boolean).at(-1);
  if (!id) throw new HttpError(400, "Missing id.");
  return decodeURIComponent(id);
}

export function sendError(res: ApiResponse, error: unknown): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }

  const message = error instanceof Error ? error.message : "Unexpected server error.";
  res.status(500).json({ error: message });
}

export function setCors(res: ApiResponse): void {
  res.setHeader("Access-Control-Allow-Origin", process.env.CORS_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export function handleOptions(req: ApiRequest, res: ApiResponse): boolean {
  setCors(res);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

export function methodNotAllowed(res: ApiResponse): void {
  res.status(405).json({ error: "Method not allowed." });
}
