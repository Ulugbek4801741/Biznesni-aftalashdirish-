const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const platform = require("./platform");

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


const PROVIDERS = {
  openai: { name: "ChatGPT / OpenAI", env: "OPENAI_API_KEY", model: process.env.OPENAI_MODEL || "gpt-4o-mini" },
  gemini: { name: "Google Gemini", env: "GEMINI_API_KEY", model: process.env.GEMINI_MODEL || "gemini-2.0-flash" },
  claude: { name: "Anthropic Claude", env: "ANTHROPIC_API_KEY", model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514" },
  deepseek: { name: "DeepSeek", env: "DEEPSEEK_API_KEY", model: process.env.DEEPSEEK_MODEL || "deepseek-chat" },
  ollama: { name: "Ollama", env: "OLLAMA_BASE_URL", model: process.env.OLLAMA_MODEL || "llama3.2" }
};
function providerStatus() {
  return Object.entries(PROVIDERS).map(([id,p]) => ({ id, name:p.name, model:p.model, configured:Boolean(process.env[p.env]), credentialName:p.env, kind:id === "ollama" ? "local_or_private_endpoint" : "server_side_api_key" }));
}
async function callProvider(id, prompt) {
  const p=PROVIDERS[id]; if(!p) throw new Error("Noma’lum AI provayder");
  const key=process.env[p.env]; if(!key) throw new Error(p.name+" ulanmagan. Render Environment’da "+p.env+" maxfiy qiymatini sozlang.");
  const timeout=AbortSignal.timeout(45000); let response,data,answer="";
  if(id==="openai" || id==="deepseek") {
    const endpoint=id==="openai"?"https://api.openai.com/v1/chat/completions":"https://api.deepseek.com/chat/completions";
    response=await fetch(endpoint,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.2}),signal:timeout});
    data=await response.json().catch(()=>({})); answer=data.choices?.[0]?.message?.content||"";
  } else if(id==="gemini") {
    const endpoint="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(p.model)+":generateContent?key="+encodeURIComponent(key);
    response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]}),signal:timeout});
    data=await response.json().catch(()=>({})); answer=data.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"";
  } else if(id==="claude") {
    response=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model:p.model,max_tokens:1200,messages:[{role:"user",content:prompt}]}),signal:timeout});
    data=await response.json().catch(()=>({})); answer=data.content?.filter(x=>x.type==="text").map(x=>x.text).join("")||"";
  } else {
    const base=key.replace(/\/+$/,"");
    response=await fetch(base+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:p.model,stream:false,messages:[{role:"user",content:prompt}]}),signal:timeout});
    data=await response.json().catch(()=>({})); answer=data.message?.content||"";
  }
  if(!response.ok) throw new Error(data.error?.message||data.error||data.message||("Provayder HTTP "+response.status));
  if(!answer) throw new Error("Provayder javob qaytarmadi.");
  return {provider:id,model:p.model,reply:answer};
}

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
    if (await platform.handle(req, res, url)) return;
    if (req.method === "GET" && url.pathname === "/api/health") return send(res, 200, { ok: true, service: "BIZNES AI", version: "0.2.0", mode: "multi-tenant-platform", database: await platform.health() });
    if (req.method === "GET" && url.pathname === "/api/dashboard") return send(res, 200, dashboard());
    if (req.method === "GET" && url.pathname === "/api/providers/status") return send(res, 200, { ok:true, providers:providerStatus() });
    if (req.method === "POST" && url.pathname === "/api/providers/chat") {
      const b=await readBody(req), id=String(b.provider||""), prompt=String(b.message||"").trim();
      if(!prompt || prompt.length>12000) return send(res,400,{ok:false,error:"Xabar 1–12000 belgi bo‘lishi kerak."});
      const result=await callProvider(id,prompt); return send(res,200,{ok:true,...result});
    }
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
    if (req.method === "POST" && url.pathname === "/api/assistant") {
      const b = await readBody(req);
      const message = String(b.message || "").trim();
      if (!message || message.length > 2000) return send(res, 400, { error: "Savol 1–2000 belgi bo‘lishi kerak." });
      const q = message.toLocaleLowerCase("uz");
      let reply = "Bu hozircha BIZNES AI prototip yordamchisi. Men demo ishlab chiqarish rejasini ko‘rsataman, ammo haqiqiy korxona/bank/ERP ma’lumotlariga ulanmaganman. Aniq tahlil uchun avval korxona ma’lumotlari va ruxsatli integratsiyalar kerak.";
      if (/moliya|pul|xarajat|foyda|hisob|bank/.test(q)) reply = "Moliya moduli uchun bank/ERP ma’lumotlari ruxsatli API orqali ulanadi. Kirim-chiqim, pul oqimi, qarz va budjet tahlil qilinadi. Hozir bu prototipda bank integratsiyasi yo‘q; pul o‘tkazish bajarilmaydi.";
      else if (/zavod|ishlab chiqarish|xomashyo|ombor/.test(q)) reply = "Hozirgi demo 30 kunlik ishlab chiqarish va xomashyo ehtiyojini hisoblaydi. Haqiqiy reja uchun mahsulot retsepti, ombor qoldig‘i, buyurtmalar va quvvat ma’lumotlarini kiritish, keyin ERP/MES/PLC integratsiyasi kerak.";
      else if (/ulash|integratsiya|connect|api/.test(q)) reply = "Ulash markazida 10 ta global platforma ko‘rsatilgan. Hozir ular faqat rasmiy sayt havolalari; OAuth/API ulanishi hali sozlanmagan. Har bir xizmat uchun rasmiy API, hisob egasi roziligi va test sinxronlash talab qilinadi.";
      else if (/xarid|uskuna|yetkazib beruvchi|supplier/.test(q)) reply = "AI yetkazib beruvchilarni solishtirish va O‘zbekistonga yetkazib berish tannarxini hisoblash uchun texnik talab, kotirovka, tashish, sug‘urta, bojxona, soliq va montaj xarajatlarini yig‘ishi kerak. Hozir real supplier qidiruvi va buyurtma berish ulanmagan.";
      return send(res, 200, { ok: true, mode: "prototype-rule-based", reply, liveAIConnected: false });
    }
    if (req.method === "POST" && url.pathname === "/api/plans") {
      const plan = makePlan(30);
      const record = { id: "plan-" + Date.now(), ...plan, status: "draft_pending_approval" };
      state.productionPlans.push(record);
      return send(res, 201, { ok: true, plan: record, message: "Reja qoralama sifatida saqlandi. Tasdiqsiz ishlab chiqarish yoki xarid boshlanmaydi." });
    }
    if (req.method === "GET" && (url.pathname === "/engine" || url.pathname === "/engine/")) {
      const html = fs.readFileSync(path.join(PUBLIC_DIR, "engine.html"), "utf8");
      return send(res, 200, html, "text/html; charset=utf-8");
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
