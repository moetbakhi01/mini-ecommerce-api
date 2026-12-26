import express, { Request, Response, NextFunction } from "express";
import { productsRouter } from "./routes/productsRoutes.js";
import { ordersRouter } from "./routes/ordersRoutes.js";
import { AppError } from "./errors.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/products", productsRouter);
app.use("/orders", ordersRouter);

app.use((_req, _res, next) => next(new AppError(404, "NOT_FOUND", "Route not found")));

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof SyntaxError) {
    return res.status(400).json({ error: { code: "INVALID_JSON", message: "Malformed JSON body" } });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, details: err.details ?? undefined }
    });
  }

  if (typeof err?.code === "string" && err.code === "SQLITE_CONSTRAINT_UNIQUE") {
    return res.status(400).json({
      error: { code: "DUPLICATE_PRODUCT", message: "Product name already exists" }
    });
  }

  console.error(err);
  return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Internal Server Error" } });
});


const PORT = Number(process.env.PORT ?? 3000);
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
