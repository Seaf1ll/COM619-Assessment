import express from "express";
import cors from "cors";
import recipesRouter from "./routes/recipes";
import authRouter from "./routes/auth";
import usersRouter from "./routes/users";
import interactionsRouter from "./routes/interactions";
import profileRouter from "./routes/profile";
import categoriesRouter from "./routes/categories";

const app = express();

app.use(cors());
app.use(express.json());

// Quick check that the server is alive. Monitoring will use this later.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/recipes", recipesRouter);
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api", interactionsRouter);
app.use("/api/users", profileRouter);
app.use("/api/categories", categoriesRouter);

export default app;
