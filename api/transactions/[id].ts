import {
  getRouteId,
  handleOptions,
  methodNotAllowed,
  mutateDb,
  sendError,
  setCors,
  type ApiRequest,
  type ApiResponse,
} from "../githubDb.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (handleOptions(req, res)) return;
  setCors(res);

  try {
    if (req.method === "DELETE") {
      const id = getRouteId(req);
      await mutateDb(
        (db) => {
          db.transactions = db.transactions.filter((transaction) => transaction.id !== id);
        },
        `Delete transaction ${id}`,
      );

      res.status(200).json({});
      return;
    }

    methodNotAllowed(res);
  } catch (error) {
    sendError(res, error);
  }
}
