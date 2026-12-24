"use strict";
const crypto=require("node:crypto");
let initialized=false, initializing=null;

const ddl=[
  "CREATE TABLE IF NOT EXISTS engine_tasks (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE, created_by UUID NOT NULL REFERENCES users(id), task_type TEXT NOT NULL, title TEXT NOT NULL, provider TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', instruction TEXT NOT NULL, result TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())",
  "CREATE INDEX IF NOT EXISTS idx_engine_tasks_business_created ON engine_tasks(business_id,created_at DESC)",
  "CREATE TABLE IF NOT EXISTS engine_audit (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users(id), task_id UUID REFERENCES engine_tasks(id) ON DELETE SET NULL, event TEXT NOT NULL, details JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())",
  "CREATE INDEX IF NOT EXISTS idx_engine_audit_business_created ON engine_audit(business_id,created_at DESC)"
];

async function ensure(pool){
  if(initialized)return;
  if(!initializing)initializing=(async()=>{for(const sql of ddl)await pool.query(sql);initialized=true})().catch(e=>{initializing=null;throw e});
  await initializing;
}
function out(res,status,data){
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(data));
}
async function read(req){
  let raw="";
  for await(const chunk of req){raw+=chunk;if(raw.length>30000)throw Error("So‘rov hajmi juda katta.");}
  try{return raw?JSON.parse(raw):{}}catch{throw Error("JSON formati noto‘g‘ri.");}
}
async function membership(pool,userId,businessId){
  const q=await pool.query("SELECT b.id,b.name,m.role FROM memberships m JOIN businesses b ON b.id=m.business_id WHERE m.user_id=$1 AND m.business_id=$2",[userId,businessId]);
  return q.rows[0]||null;
}
function decrypt(value){
  const key=Buffer.from(process.env.APP_ENCRYPTION_KEY||"","base64");
  if(key.length!==32)throw Error("AI kalitini ochish uchun APP_ENCRYPTION_KEY sozlanmagan.");
  const [iv,tag,data]=String(value).split(".");
  const decipher=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(iv,"base64"));
  decipher.setAuthTag(Buffer.from(tag,"base64"));
  return Buffer.concat([decipher.update(Buffer.from(data,"base64")),decipher.final()]).toString("utf8");
}
async function askProvider(provider,model,key,prompt){
  const signal=AbortSignal.timeout(45000);
  let response,data,answer="";
  if(provider==="openai"||provider==="deepseek"){
    const endpoint=provider==="openai"?"https://api.openai.com/v1/chat/completions":"https://api.deepseek.com/chat/completions";
    const selected=model&&model!=="default"?model:(provider==="openai"?"gpt-4o-mini":"deepseek-chat");
    response=await fetch(endpoint,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:selected,messages:[{role:"system",content:"Siz BIZNES AI tahlil yordamchisisiz. Faqat berilgan ma’lumotlarga asoslaning. Ma’lumot yetishmasa, buni aniq ayting. Foyda, narx, zaxira yoki bajarilgan amalni to‘qib chiqarmang. Faqat tahlil va tavsiya bering; pul o‘tkazish, xarid, shartnoma, reklama yoki ishlab chiqarishni boshlamang."},{role:"user",content:prompt}],temperature:0.2}),signal});
    data=await response.json().catch(()=>({}));answer=data.choices?.[0]?.message?.content||"";
  }else if(provider==="gemini"){
    const selected=model&&model!=="default"?model:"gemini-2.0-flash";
    const endpoint="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(selected)+":generateContent?key="+encodeURIComponent(key);
    response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({systemInstruction:{parts:[{text:"Siz BIZNES AI tahlil yordamchisisiz. Faqat berilgan ma’lumotlarga asoslaning. Ma’lumot yetishmasa, ayting. Raqam yoki bajarilgan amalni to‘qib chiqarmang. Faqat tahlil va tavsiya bering; moliyaviy yoki ishlab chiqarish amallarini bajarmang."}]},contents:[{parts:[{text:prompt}]}]}),signal});
    data=await response.json().catch(()=>({}));answer=data.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"";
  }else if(provider==="claude"){
    const selected=model&&model!=="default"?model:"claude-3-5-haiku-latest";
    response=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model:selected,max_tokens:1600,system:"Siz BIZNES AI tahlil yordamchisisiz. Faqat berilgan ma’lumotlarga asoslaning. Ma’lumot yetishmasa, ayting. Raqam yoki bajarilgan amalni to‘qib chiqarmang. Faqat tahlil va tavsiya bering; moliyaviy yoki ishlab chiqarish amallarini bajarmang.",messages:[{role:"user",content:prompt}]}),signal});
    data=await response.json().catch(()=>({}));answer=data.content?.filter(x=>x.type==="text").map(x=>x.text).join("")||"";
  }else{
    throw Error("Qo‘llab-quvvatlanmaydigan AI provayder.");
  }
  if(!response.ok)throw Error((data.error&&data.error.message)||data.message||("AI provayder HTTP "+response.status));
  if(!answer)throw Error("AI provayder bo‘sh javob qaytardi.");
  return {model:model||"default",answer};
}
const TASK_TYPES=new Set(["business_analysis","finance_review","inventory_forecast","production_plan","supplier_research","sales_strategy","general"]);
async function handle(req,res,url,ctx){
  const p=url.pathname,m=req.method;
  if(!p.startsWith("/api/v1/engine/"))return false;
  const {pool,user}=ctx;
  try{
    await ensure(pool);
    if(m==="GET"&&p==="/api/v1/engine/status"){
      const businessId=String(url.searchParams.get("businessId")||"");
      const access=await membership(pool,user.id,businessId);
      if(!access)return out(res,403,{ok:false,error:"Bu biznesga kirish ruxsati yo‘q."}),true;
      const [counts,recent,connections]=await Promise.all([
        pool.query("SELECT count(*)::int total,count(*) FILTER (WHERE created_at >= now()-interval '24 hours')::int last24h FROM engine_tasks WHERE business_id=$1",[businessId]),
        pool.query("SELECT id,task_type,title,provider,status,created_at FROM engine_tasks WHERE business_id=$1 ORDER BY created_at DESC LIMIT 8",[businessId]),
        pool.query("SELECT provider,model,updated_at FROM ai_connections WHERE user_id=$1 ORDER BY provider",[user.id])
      ]);
      return out(res,200,{ok:true,engine:"BIZNES AI Autonomous Engine",mode:"analysis_only",business:access,metrics:counts.rows[0],recentTasks:recent.rows,aiConnections:connections.rows,capabilities:["business_analysis","finance_review","inventory_forecast","production_plan","supplier_research","sales_strategy"],guardrails:["AI tavsiya beradi; real xarid, to‘lov, shartnoma yoki ishlab chiqarish amali bajarilmaydi.","Foyda va samaradorlik faqat tasdiqlangan ma’lumotlardan hisoblanadi.","Har bir topshiriq biznes ID bilan ajratiladi."]}),true;
    }
    if(m==="GET"&&p==="/api/v1/engine/tasks"){
      const businessId=String(url.searchParams.get("businessId")||"");
      if(!await membership(pool,user.id,businessId))return out(res,403,{ok:false,error:"Bu biznesga kirish ruxsati yo‘q."}),true;
      const q=await pool.query("SELECT id,task_type,title,provider,status,instruction,result,created_at FROM engine_tasks WHERE business_id=$1 ORDER BY created_at DESC LIMIT 50",[businessId]);
      return out(res,200,{ok:true,tasks:q.rows}),true;
    }
    if(m==="POST"&&p==="/api/v1/engine/run"){
      const b=await read(req),businessId=String(b.businessId||""),taskType=String(b.taskType||"general"),provider=String(b.provider||""),instruction=String(b.instruction||"").trim();
      const access=await membership(pool,user.id,businessId);
      if(!access)return out(res,403,{ok:false,error:"Bu biznesga kirish ruxsati yo‘q."}),true;
      if(!TASK_TYPES.has(taskType))return out(res,400,{ok:false,error:"Topshiriq turi noto‘g‘ri."}),true;
      if(!["openai","gemini","claude","deepseek"].includes(provider))return out(res,400,{ok:false,error:"Avval ChatGPT, Gemini, Claude yoki DeepSeek provayderini tanlang."}),true;
      if(instruction.length<5||instruction.length>10000)return out(res,400,{ok:false,error:"Vazifa matni 5–10000 belgi bo‘lishi kerak."}),true;
      const connection=await pool.query("SELECT model,secret_enc FROM ai_connections WHERE user_id=$1 AND provider=$2",[user.id,provider]);
      if(!connection.rows[0])return out(res,409,{ok:false,error:"Tanlangan AI foydalanuvchi hisobiga ulanmagan. Avval AI ulanishini sozlang."}),true;
      const prompt="Biznes: "+access.name+"\nVazifa turi: "+taskType+"\nFoydalanuvchi topshirig‘i: "+instruction+"\n\nJavobni o‘zbek tilida bering. Faktlar, taxminlar va tavsiyalarni alohida ajrating. Yetishmayotgan ma’lumotlarni sanang. Moliyaviy natijalarni uydirmang. Hech qanday tashqi amalni bajarganingizni da’vo qilmang.";
      const result=await askProvider(provider,connection.rows[0].model,decrypt(connection.rows[0].secret_enc),prompt);
      const title=String(b.title||instruction).trim().slice(0,180)||"AI tahlil";
      const saved=await pool.query("INSERT INTO engine_tasks(business_id,created_by,task_type,title,provider,status,instruction,result) VALUES($1,$2,$3,$4,$5,'completed',$6,$7) RETURNING id,task_type,title,provider,status,result,created_at",[businessId,user.id,taskType,title,provider,instruction,result.answer]);
      await pool.query("INSERT INTO engine_audit(business_id,user_id,task_id,event,details) VALUES($1,$2,$3,'ai_analysis_completed',$4::jsonb)",[businessId,user.id,saved.rows[0].id,JSON.stringify({provider,model:result.model,taskType})]);
      return out(res,200,{ok:true,task:saved.rows[0],execution:"ai_analysis_completed",externalActionsExecuted:false}),true;
    }
    return out(res,404,{ok:false,error:"Autonomous Engine endpoint topilmadi."}),true;
  }catch(error){
    console.error("Autonomous Engine:",error.message);
    return out(res, /APP_ENCRYPTION_KEY/.test(error.message)?503:502,{ok:false,error:error.message||"Autonomous Engine xatosi."}),true;
  }
}
module.exports={handle};
