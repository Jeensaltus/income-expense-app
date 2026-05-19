import {
  getDb,
  handleOptions,
  methodNotAllowed,
  sendError,
  setCors,
  type ApiRequest,
  type ApiResponse,
} from "./githubDb.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (handleOptions(req, res)) return;
  setCors(res);

  try {
    if (req.method === "GET") {
      const db = await getDb();
      res.status(200).json(db.admin);
      return;
    }

    methodNotAllowed(res);
  } catch (error) {
    sendError(res, error);
  }
}
