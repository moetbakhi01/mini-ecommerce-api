import { Router } from "express";
import { db } from "../db.js";
import { AppError } from "../errors.js";

export const ordersRouter = Router();

type Item = { productId: number; quantity: number };
type ProductRow = { id: number; name: string; price: number; stock_quantity: number };

function asInt(v: unknown) {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) ? n : NaN;
}

function normalizeItems(raw: any[]): Item[] {
  const map = new Map<number, number>();

  raw.forEach((it, idx) => {
    const productId = asInt(it?.productId);
    const quantity = asInt(it?.quantity);

    if (!Number.isFinite(productId) || productId <= 0) {
      throw new AppError(400, "VALIDATION_ERROR", `items[${idx}].productId must be a positive integer`);
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new AppError(400, "VALIDATION_ERROR", `items[${idx}].quantity must be a positive integer`);
    }

    map.set(productId, (map.get(productId) ?? 0) + quantity);
  });

  return [...map.entries()].map(([productId, quantity]) => ({ productId, quantity }));
}

/* PLACE ORDER */
ordersRouter.post("/", (req, res) => {
  const itemsRaw = req.body?.items;

  if (!Array.isArray(itemsRaw) || itemsRaw.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "items must be a non-empty array");
  }

  const items = normalizeItems(itemsRaw);

  const tx = db.transaction((itemsTx: Item[]) => {
    const ids = itemsTx.map(x => x.productId);
    const placeholders = ids.map(() => "?").join(",");

    const products = db
      .prepare(`SELECT id, name, price, stock_quantity FROM products WHERE id IN (${placeholders})`)
      .all(...ids) as ProductRow[];

    if (products.length !== ids.length) {
      const found = new Set(products.map(p => p.id));
      const missing = ids.filter(id => !found.has(id));
      throw new AppError(400, "BAD_REQUEST", `Product(s) not found: ${missing.join(", ")}`);
    }

    const byId = new Map(products.map(p => [p.id, p]));

    for (const it of itemsTx) {
      const p = byId.get(it.productId)!;
      if (p.stock_quantity < it.quantity) {
        throw new AppError(
          400,
          "OUT_OF_STOCK",
          `Product "${p.name}" is out of stock (requested ${it.quantity}, available ${p.stock_quantity})`
        );
      }
    }

    const update = db.prepare(`
      UPDATE products
      SET stock_quantity = stock_quantity - ?
      WHERE id = ? AND stock_quantity >= ?
    `);

    for (const it of itemsTx) {
      const r = update.run(it.quantity, it.productId, it.quantity);
      if (r.changes !== 1) {
        const p = byId.get(it.productId)!;
        throw new AppError(400, "OUT_OF_STOCK", `Product "${p.name}" is out of stock`);
      }
    }

    const date = new Date().toISOString();
    let total = 0;

    const lines = itemsTx.map(it => {
      const p = byId.get(it.productId)!;
      const line_total = p.price * it.quantity;
      total += line_total;

      return {
        product_id: p.id,
        name: p.name,
        quantity: it.quantity,
        unit_price: p.price,
        line_total
      };
    });

    const orderInfo = db.prepare("INSERT INTO orders (total_price, date) VALUES (?, ?)").run(total, date);
    const orderId = Number(orderInfo.lastInsertRowid);

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price, line_total)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const l of lines) {
      insertItem.run(orderId, l.product_id, l.quantity, l.unit_price, l.line_total);
    }

    return { id: orderId, total_price: total, date, items: lines };
  });

  const order = tx(items);
  res.status(201).json({ order });
});
