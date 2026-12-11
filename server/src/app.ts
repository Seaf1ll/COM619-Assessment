import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import recipesRouter from "./routes/recipes";
import authRouter from "./routes/auth";
import usersRouter from "./routes/users";
import interactionsRouter from "./routes/interactions";
import profileRouter from "./routes/profile";
import categoriesRouter from "./routes/categories";
import photosRouter from "./routes/photos";

const app = express();

// On Render the app sits behind a proxy. This makes the limiter see each
// visitor's real address and not the proxy's.
app.set("trust proxy", 1);

// Only these websites may call the API from a browser.
const allowedOrigins: (string | RegExp)[] = [
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/,
  ...(process.env.FRONTEND_ORIGIN?.split(",") ?? []),
];

app.use(cors({ origin: allowedOrigins }));

// Quick check that the server is alive. Monitoring uses this, so it sits
// above the limiters and can never be blocked.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Rate limits. The tests log in many times from one machine, so the
// limiters switch themselves off when NODE_ENV is "test".
const isTest = process.env.NODE_ENV === "test";
const fifteenMinutes = 15 * 60 * 1000;

// Every API route: stops one visitor flooding the server.
const apiLimiter = rateLimit({
  windowMs: fifteenMinutes,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { error: "Too many requests, please try again later" },
});

// Login and sign up: stops password guessing.
const authLimiter = rateLimit({
  windowMs: fifteenMinutes,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { error: "Too many attempts, please try again in 15 minutes" },
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

app.use(express.json());

app.use("/api/recipes", recipesRouter);
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api", interactionsRouter);
app.use("/api/users", profileRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/photos", photosRouter);

export default app;
