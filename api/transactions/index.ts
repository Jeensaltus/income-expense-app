import {
  createId,
  getDb,
  handleOptions,
  methodNotAllowed,
  mutateDb,
  readJsonBody,
  sendError,
  setCors,
  type ApiRequest,
  type ApiResponse,
  type JsonObject,
} from "../githubDb.js";

function isTransaction(value: unknown): value is JsonObject {
  if (!value || typeof value !== "object") return false;

  const tx = value as JsonObject;
  return (
    typeof tx.id === "string" &&
    typeof tx.userId === "string" &&
    (tx.type === "income" || tx.type === "expense") &&
    typeof tx.amount === "number" &&
    Number.isFinite(tx.amount) &&
    typeof tx.note === "string" &&
    typeof tx.date === "string" &&
    typeof tx.createdAt === "string"
  );
}

function readTransactionsPayload(body: unknown): JsonObject[] {
  const transactions =
    body && typeof body === "object" && "transactions" in body
      ? (body as { transactions?: unknown }).transactions
      : body;

  if (!Array.isArray(transactions) || !transactions.every(isTransaction)) {
    throw new Error("Invalid transactions file.");
  }

  return transactions;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (handleOptions(req, res)) return;
  setCors(res);

  try {
    if (req.method === "GET") {
      const db = await getDb();
      res.status(200).json(db.transactions);
      return;
    }

    if (req.method === "PUT") {
      const body = await readJsonBody<unknown>(req);
      const transactions = readTransactionsPayload(body);
      await mutateDb(
        (db) => {
          db.transactions = transactions;
        },
        "Replace transactions",
      );

      res.status(200).json(transactions);
      return;
    }

    if (req.method === "POST") {
      const body = await readJsonBody<JsonObject>(req);
      const transaction = await mutateDb(
        (db) => {
          const nextTransaction = {
            ...body,
            id: typeof body.id === "string" ? body.id : createId(),
          };
          db.transactions.push(nextTransaction);
          return nextTransaction;
        },
        "Add transaction",
      );

      res.status(201).json(transaction);
      return;
    }

    methodNotAllowed(res);
  } catch (error) {
    sendError(res, error);
  }
}
