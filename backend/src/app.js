import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import groupRoutes from "./routes/group.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import settlementRoutes from "./routes/settlement.routes.js";
import balanceRoutes from "./routes/balance.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import inviteRoutes from "./routes/invite.routes.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Server is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/groups/:groupId/expenses", expenseRoutes);
app.use("/api/groups/:groupId/settlements", settlementRoutes);
app.use("/api", balanceRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", inviteRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
