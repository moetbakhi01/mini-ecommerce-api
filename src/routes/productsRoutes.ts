import { Router } from "express";
import { db } from "../db.js";
import { AppError } from "../errors.js";

export const productsRouter = Router();

function requireAdmin(reqHeader?: string) {
  if (String(reqHeader ?? "").toLowerCase() !== "true") {
    throw new AppError(401, "ADMIN_ONLY", "Admin only: set header x-admin: true");
  }
}

function asNumber(v: unknown) {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  return NaN;
}

/* GET ALL PRODUCTS (GET) */
productsRouter.get("/", (req, res) => {
  const includeOutOfStock = String(req.query.includeOutOfStock ?? "") === "1";
  const where = includeOutOfStock ? "" : "WHERE stock_quantity > 0";

  const products = db
    .prepare(`SELECT * FROM products ${where} ORDER BY id ASC`)
    .all();

  res.json({ products });
});


/* GET PRODUCT BY ID (GET)  */
productsRouter.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, "VALIDATION_ERROR", "Invalid product id");

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!product) throw new AppError(404, "NOT_FOUND", "Product not found");

  res.json({ product });
});

/* CREATE PRODUCT (ADMIN/POST) */
productsRouter.post("/", (req, res) => {
  requireAdmin(req.header("x-admin") ?? undefined);

  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const price = asNumber(body.price);
  const stock = asNumber(body.stock_quantity);

  if (!name) throw new AppError(400, "VALIDATION_ERROR", "name is required");
  if (!Number.isFinite(price) || price <= 0) throw new AppError(400, "VALIDATION_ERROR", "price must be > 0");
  if (!Number.isInteger(stock) || stock < 0) {
    throw new AppError(400, "VALIDATION_ERROR", "stock_quantity must be an integer >= 0");
  }

  const info = db
    .prepare("INSERT INTO products (name, price, stock_quantity) VALUES (?, ?, ?)")
    .run(name, price, stock);

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({ product });
});


/* RESTOCK FOR TESTS (ADMIN/PATCH) */
productsRouter.patch("/:id/restock", (req, res) => {
  requireAdmin(req.header("x-admin") ?? undefined);

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid product id");
  }

  const amount = Number(req.body?.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError(400, "VALIDATION_ERROR", "amount must be a positive integer");
  }

  // Update stock
  const r = db
    .prepare("UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?")
    .run(amount, id);

  if (r.changes !== 1) {
    throw new AppError(404, "NOT_FOUND", "Product not found");
  }

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  res.status(200).json({ product });
});

