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
          const deletedUser = db.users.find((user) => user.id === id);
          const deletedUserName =
            typeof deletedUser?.name === "string" && deletedUser.name
              ? deletedUser.name
              : typeof deletedUser?.username === "string"
                ? deletedUser.username
                : "";

          if (deletedUserName) {
            db.transactions = db.transactions.map((transaction) => {
              if (transaction.userId !== id || typeof transaction.userName === "string") {
                return transaction;
              }

              return { ...transaction, userName: deletedUserName };
            });
          }

          db.users = db.users.filter((user) => user.id !== id);
        },
        `Delete user ${id}`,
      );

      res.status(200).json({});
      return;
    }

    methodNotAllowed(res);
  } catch (error) {
    sendError(res, error);
  }
}
