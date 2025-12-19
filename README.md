# Mini E-commerce API
done by Mohammad Tbakhi

**Tech**
- Node.js + TypeScript
- Express
- SQLite

## Requirements
- Node.js
- npm

## Install
```bash
npm install

Run (Development)
npm run dev

Health check:
GET /health → { "status": "ok" }

Database
A SQLite file is created automatically:
data.sqlite


Endpoints
Health
GET /health

Products
GET /products

GET /products/:id
POST /products (Admin only)
PATCH /products/:id/restock (Admin only)

Orders
POST /orders

-----------------------------------------

Example Requests
PowerShell (Windows)
1) Health
curl "http://localhost:3000/health"

2) Create a product (Admin)
curl -Method POST "http://localhost:3000/products" `
  -Headers @{ "Content-Type"="application/json"; "x-admin"="true" } `
  -Body '{"name":"Keyboard","price":25.5,"stock_quantity":5}'

3) Create another product (out of stock)
curl -Method POST "http://localhost:3000/products" `
  -Headers @{ "Content-Type"="application/json"; "x-admin"="true" } `
  -Body '{"name":"Mouse","price":10,"stock_quantity":0}'

4) List products (in-stock by default)
curl "http://localhost:3000/products"

5) List products including out-of-stock
curl "http://localhost:3000/products?includeOutOfStock=1"

6) Get product by id
curl "http://localhost:3000/products/1"

7) Restock product #1 (+10) (Admin)
curl -Method PATCH "http://localhost:3000/products/1/restock" `
  -Headers @{ "Content-Type"="application/json"; "x-admin"="true" } `
  -Body '{"amount":10}'

8) Place an order (buy 2 of product #1)
curl -Method POST "http://localhost:3000/orders" `
  -Headers @{ "Content-Type"="application/json" } `
  -Body '{"items":[{"productId":1,"quantity":2}]}'

9) Oversell test (should return 400 OUT_OF_STOCK)
curl -Method POST "http://localhost:3000/orders" `
  -Headers @{ "Content-Type"="application/json" } `
  -Body '{"items":[{"productId":1,"quantity":999}]}'

10) Admin test (missing admin header → 401)
curl -Method POST "http://localhost:3000/products" `
  -Headers @{ "Content-Type"="application/json" } `
  -Body '{"name":"Headset","price":35,"stock_quantity":2}'
