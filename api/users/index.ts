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
      res.status(200).json(db.users);
      return;
    }

    if (req.method === "POST") {
      const body = await readJsonBody<JsonObject>(req);
      const user = await mutateDb(
        (db) => {
          const nextUser = {
            ...body,
            id: typeof body.id === "string" ? body.id : createId(),
          };
          db.users.push(nextUser);
          return nextUser;
        },
        `Add user ${String(body.username || "")}`.trim(),
      );

      res.status(201).json(user);
      return;
    }

    methodNotAllowed(res);
  } catch (error) {
    sendError(res, error);
  }
}
