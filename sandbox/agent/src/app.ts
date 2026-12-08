import express, { Request, Response, NextFunction } from "express";
import morgan from "morgan";
import fs from "fs";

const WORKING_DIR = process.env.WORKING_DIR ?? "/workspace";
const app = express();

app.use(morgan("dev"));

app.get("/", (_req: Request, res: Response) => {
  res.send("Hello Sandbox Agent!");
});

app.get(
  "/list-files",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const files = await fs.promises.readdir(WORKING_DIR);
      res.status(200).json({ files });
    } catch (err) {
      next(err);
    }
  },
);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

export default app;
