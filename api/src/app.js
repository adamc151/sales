import cors from "cors";
import express from "express";
import { authenticate } from "./auth.js";
import itemRoutes from "./routes/items.js";
import notificationRoutes from "./routes/notifications.js";
import teamMemberRoutes from "./routes/teamMembers.js";
import tillFloatRoutes from "./routes/tillFloat.js";
import userRoutes from "./routes/users.js";
import voucherRoutes from "./routes/vouchers.js";

export const createApp = ({ models, verifyToken }) => {
  const api = express.Router();

  api.use(authenticate({ models, verifyToken }));
  api.use(userRoutes(models));
  api.use(itemRoutes(models));
  api.use(teamMemberRoutes(models));
  api.use(notificationRoutes(models));
  api.use(tillFloatRoutes(models));
  api.use(voucherRoutes(models));

  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use("/api", api);

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    const status = err.status || 500;
    if (status >= 500) {
      console.error(err.stack);
    }
    res.status(status).json({ error: "Something went wrong" });
  });

  return app;
};
