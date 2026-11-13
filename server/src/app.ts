import express from "express";
import cors from "cors";
import recipesRouter from "./routes/recipes";
import authRouter from "./routes/auth";

const app = express();

app.use(cors());
app.use(express.json());

// Quick check that the server is alive. Monitoring will use this later.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/recipes", recipesRouter);
app.use("/api/auth", authRouter);

export default app;