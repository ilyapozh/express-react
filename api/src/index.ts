import express from "express";
import type { Request, Response } from "express";

import { logger, pinoHTTP } from "./middlewares/logger.js";

import { errorHandler } from "./middlewares/errorHandler.js";
import router from "./routes/user.js";
import { authorize } from "./middlewares/auth.js";

const app = express();

// Example: trust proxy if behind a load balancer
app.set("trust proxy", true);

app.use(pinoHTTP);

// Body parsing after logger so sizes can be measured if desired
app.use(express.json());

// Example routes
app.get("/healthz", (_req, res) => res.status(200).send("ok"));

app.get("/hello", (req, res) => {
  req.log.info({ msg: "Handling /hello" });
  res.json({ message: "Hello, world!", requestId: (req as any).id });
});

app.post("/echo", (req, res) => {
  req.log.debug({ body: req.body }, "Echoing body");
  res.json({ youPosted: req.body });
});

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  logger.info({ port: PORT }, `HTTP server listening on :${PORT}`);
});

app.get("/", (req: Request, res: Response) => {
  res.send("Hello from Express with TypeScript!");
});

app.use(router);

app.use(errorHandler);
