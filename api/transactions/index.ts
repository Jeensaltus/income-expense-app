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

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (handleOptions(req, res)) return;
  setCors(res);

  try {
    if (req.method === "GET") {
      const db = await getDb();
      res.status(200).json(db.transactions);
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
