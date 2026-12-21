const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");
const state = {
  materials: [
    { id: "mat-flour", name: "Un", unit: "kg", stock: 1200, safetyStock: 300, leadTimeDays: 7, supplier: "Asosiy yetkazib beruvchi", unitCost: 6500 },
    { id: "mat-pack", name: "Qadoq", unit: "dona", stock: 1800, safetyStock: 500, leadTimeDays: 10, supplier: "Qadoq servis", unitCost: 900 }
  ],
  products: [
    { id: "prod-bread", name: "Non", unit: "dona", dailyCapacity: 1000, materials: [{ materialId: "mat-flour", qty: 0.25 }, { materialId: "mat-pack", qty: 1 }] }
  ],
  orders: [
    { id: "ord-demo", productId: "prod-bread", quantity: 9000, dueDate: addDays(new Date(), 20).toISOString().slice(0, 10), status: "confirmed", preOrder: true }
  ],
  productionPlans: [],
  alerts: []
};

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
function send(res, status, payload, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
  res.end(type.startsWith("application/json") ? JSON.stringify(payload, null, 2) : payload);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 1_000_000) reject(new Error("So‘rov hajmi juda katta")); });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("JSON formati noto‘g‘ri")); }
    });
    req.on("error", reject);
  });
}
function makePlan(days = 30) {
  const horizon = Math.min(Math.max(Number(days) || 30, 1), 90);
  const today = new Date();
  const end = addDays(today, horizon);
  const forecast = state.products.map(product => {
    const orders = state.orders.filter(o => o.productId === product.id && o.status !== "cancelled" && new Date(o.dueDate) <= end);
    const orderedQty = orders.reduce((sum, o) => sum + Number(o.quantity || 0), 0);
    const dailyDemand = Math.ceil(orderedQty / horizon);
    const plannedQty = Math.min(orderedQty, product.dailyCapacity * horizon);
    const materialNeeds = product.materials.map(recipe => {
      const material = state.materials.find(m => m.id === recipe.materialId);
      if (!material) return { materialId: recipe.materialId, error: "Xomashyo topilmadi" };
      const required = plannedQty * recipe.qty;
      const projected = material.stock - required;
      const purchaseQty = Math.max(0, Math.ceil(required + material.safetyStock - material.stock));
      return {
        materialId: material.id, materialName: material.name, unit: material.unit,
        currentStock: material.stock, requiredQty: Number(required.toFixed(2)),
        safetyStock: material.safetyStock, projectedStock: Number(projected.toFixed(2)),
        purchaseQty, leadTimeDays: material.leadTimeDays, supplier: material.supplier,
        estimatedPurchaseCost: Math.round(purchaseQty * material.unitCost)
      };
    });
    return { productId: product.id, productName: product.name, orderedQty, dailyDemand, plannedQty, capacityForPeriod: product.dailyCapacity * horizon, capacityShortfall: Math.max(0, orderedQty - product.dailyCapacity * horizon), materialNeeds };
  });
  const alerts = [];
  for (const p of forecast) {
    if (p.capacityShortfall > 0) alerts.push({ level: "critical", type: "capacity", message: p.productName + ": quvvat yetishmaydi, " + p.capacityShortfall + " dona buyurtma sig‘maydi." });
    for (const m of p.materialNeeds) {
      if (m.purchaseQty > 0) alerts.push({ level: m.leadTimeDays >= horizon ? "critical" : "warning", type: "procurement", message: m.materialName + ": " + m.purchaseQty + " " + m.unit + " xarid qilish kerak. Yetkazish muddati " + m.leadTimeDays + " kun." });
    }
  }
  return {
    generatedAt: new Date().toISOString(), horizonDays: horizon,
    periodStart: today.toISOString().slice(0, 10), periodEnd: end.toISOString().slice(0, 10),
    products: forecast, alerts,
    totals: {
      confirmedOrders: state.orders.filter(o => o.status === "confirmed").length,
      procurementCostEstimate: forecast.flatMap(p => p.materialNeeds).reduce((s, m) => s + (m.estimatedPurchaseCost || 0), 0)
    },
    note: "Bu rejalashtirish tavsiyasi. Xarid, to‘lov va ishlab chiqarish majburiyati tasdiqlashdan keyin bajariladi."
  };
}
function dashboard() {
  const plan = makePlan(30);
  return {
    factoryStatus: "monitoring_demo",
    materials: state.materials,
    products: state.products,
    orders: state.orders,
    plan,
    safety: "Uskunalarni boshqarish yoki himoya blokirovkasini chetlab o‘tish funksiyasi yo‘q."
  };
}
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/api/health") return send(res, 200, { ok: true, service: "BIZNES AI Factory Planner", version: "0.1.0", mode: "prototype-memory-only" });
    if (req.method === "GET" && url.pathname === "/api/dashboard") return send(res, 200, dashboard());
    if (req.method === "GET" && url.pathname === "/api/plan") return send(res, 200, makePlan(url.searchParams.get("days") || 30));
    if (req.method === "POST" && url.pathname === "/api/materials") {
      const b = await readBody(req);
      if (!b.name || !b.unit || !Number.isFinite(Number(b.stock)) || Number(b.stock) < 0) return send(res, 400, { error: "name, unit va manfiy bo‘lmagan stock kerak" });
      const item = { id: "mat-" + Date.now(), name: String(b.name), unit: String(b.unit), stock: Number(b.stock), safetyStock: Math.max(0, Number(b.safetyStock || 0)), leadTimeDays: Math.max(0, Number(b.leadTimeDays || 0)), supplier: String(b.supplier || "Belgilanmagan"), unitCost: Math.max(0, Number(b.unitCost || 0)) };
      state.materials.push(item);
      return send(res, 201, { ok: true, material: item });
    }
    if (req.method === "POST" && url.pathname === "/api/orders") {
      const b = await readBody(req);
      const product = state.products.find(p => p.id === b.productId);
      if (!product || !Number.isFinite(Number(b.quantity)) || Number(b.quantity) <= 0 || !b.dueDate) return send(res, 400, { error: "Mavjud productId, musbat quantity va dueDate kerak" });
      const item = { id: "ord-" + Date.now(), productId: product.id, quantity: Number(b.quantity), dueDate: String(b.dueDate), status: "pending_approval", preOrder: Boolean(b.preOrder) };
      state.orders.push(item);
      return send(res, 201, { ok: true, order: item, message: "Buyurtma tasdiqlash kutilmoqda; u hali ishlab chiqarish majburiyati emas." });
    }
    if (req.method === "POST" && url.pathname === "/api/plans") {
      const plan = makePlan(30);
      const record = { id: "plan-" + Date.now(), ...plan, status: "draft_pending_approval" };
      state.productionPlans.push(record);
      return send(res, 201, { ok: true, plan: record, message: "Reja qoralama sifatida saqlandi. Tasdiqsiz ishlab chiqarish yoki xarid boshlanmaydi." });
    }
    if (req.method === "GET" && url.pathname === "/") {
      const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
      return send(res, 200, html, "text/html; charset=utf-8");
    }
    return send(res, 404, { error: "Endpoint topilmadi" });
  } catch (error) {
    return send(res, 400, { error: error.message || "So‘rovni bajarib bo‘lmadi" });
  }
});
server.listen(PORT, "0.0.0.0", () => console.log("BIZNES AI Factory Planner listening on " + PORT));
