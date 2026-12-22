"use strict";

// Global B2B marketplace: internal listings, buyer RFQs and seller quotations.
// External exchanges are catalogued as discovery sources; API access is never
// represented as connected until credentials and a successful sync are configured.
const SOURCES = [
  { id:"alibaba", name:"Alibaba", region:"Global", url:"https://www.alibaba.com/", status:"manual_link_only", apiConnected:false },
  { id:"made-in-china", name:"Made-in-China", region:"China", url:"https://www.made-in-china.com/", status:"manual_link_only", apiConnected:false },
  { id:"global-sources", name:"Global Sources", region:"Global", url:"https://www.globalsources.com/", status:"manual_link_only", apiConnected:false },
  { id:"uzex", name:"O‘zbekiston Respublika tovar-xomashyo birjasi", region:"Uzbekistan", url:"https://uzex.uz/", status:"manual_link_only", apiConnected:false }
];

async function handle(req,res,url,ctx) {
  const {pool,user,read,out,member}=ctx, p=url.pathname, m=req.method;
  if(m==="GET" && p==="/api/v1/marketplace/sources")
    return out(res,200,{ok:true,sources:SOURCES,note:"Bu katalogdagi tashqi birjalar API orqali ulanmagan. Rasmiy API yoki hamkorlik ruxsati olingandan keyin alohida connector yoqiladi."}),true;

  if(m==="GET" && p==="/api/v1/marketplace/search") {
    const q=String(url.searchParams.get("q")||"").trim().slice(0,120);
    const kind=url.searchParams.get("kind");
    const category=String(url.searchParams.get("category")||"").slice(0,80);
    const country=String(url.searchParams.get("country")||"").slice(0,80);
    const currency=String(url.searchParams.get("currency")||"").slice(0,8);
    const params=[]; let where=["l.status='active'"];
    if(q){params.push("%"+q+"%");where.push("(l.title ILIKE $"+params.length+" OR l.description ILIKE $"+params.length+" OR b.name ILIKE $"+params.length+")");}
    if(kind==="product"||kind==="service"){params.push(kind);where.push("l.kind=$"+params.length);}
    if(category){params.push(category);where.push("l.category=$"+params.length);}
    if(country){params.push(country);where.push("l.country=$"+params.length);}
    if(currency){params.push(currency);where.push("l.currency=$"+params.length);}
    params.push(Math.min(Math.max(Number(url.searchParams.get("limit"))||40,1),100));
    const sql="SELECT l.id,l.kind,l.title,l.description,l.price,l.currency,l.category,l.country,l.moq,l.unit,l.lead_time_days,l.incoterm,l.seller_verified,b.name seller,l.created_at FROM listings l JOIN businesses b ON b.id=l.business_id WHERE "+where.join(" AND ")+" ORDER BY l.created_at DESC LIMIT $"+params.length;
    const result=await pool.query(sql,params);
    return out(res,200,{ok:true,listings:result.rows,count:result.rowCount,filters:{q,kind:kind||null,category,country,currency}}),true;
  }

  if(m==="POST" && p==="/api/v1/marketplace/requests") {
    const b=await read(req), businessId=String(b.businessId||"");
    const role=await member(user.id,businessId);
    const title=String(b.title||"").trim(), description=String(b.description||"").trim();
    const quantity=Number(b.quantity), unit=String(b.unit||"dona").slice(0,24);
    if(!role||!["owner","manager"].includes(role.role)) return out(res,403,{ok:false,error:"Faqat biznes egasi yoki menejer xarid so‘rovi yarata oladi."}),true;
    if(title.length<3||description.length<10||!Number.isFinite(quantity)||quantity<=0) return out(res,400,{ok:false,error:"Mahsulot nomi, kamida 10 belgili tavsif va musbat miqdor kiriting."}),true;
    const r=await pool.query("INSERT INTO marketplace_requests(buyer_user_id,business_id,title,description,quantity,unit,target_country,delivery_country,budget,currency,deadline,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'open') RETURNING *",
      [user.id,businessId,title.slice(0,180),description.slice(0,4000),quantity,unit,String(b.targetCountry||"").slice(0,80),String(b.deliveryCountry||"").slice(0,80),b.budget==null||b.budget===""?null:(Number.isFinite(Number(b.budget))?Math.max(0,Number(b.budget)):null),String(b.currency||"USD").slice(0,8),b.deadline||null]);
    return out(res,201,{ok:true,request:r.rows[0],message:"Xarid so‘rovi BIZNES AI ichidagi sotuvchilarga ochildi. Tashqi birjalarga avtomatik yuborilmadi."}),true;
  }

  if(m==="GET" && p==="/api/v1/marketplace/requests/open") {
    const r=await pool.query("SELECT r.id,r.title,r.description,r.quantity,r.unit,r.target_country,r.delivery_country,r.budget,r.currency,r.deadline,r.created_at,b.name buyer_business FROM marketplace_requests r JOIN businesses b ON b.id=r.business_id WHERE r.status='open' AND r.buyer_user_id<>$1 ORDER BY r.created_at DESC LIMIT 100",[user.id]);
    return out(res,200,{ok:true,requests:r.rows}),true;
  }

  if(m==="GET" && p==="/api/v1/marketplace/requests/my") {
    const r=await pool.query("SELECT r.*,b.name buyer_business,(SELECT count(*) FROM marketplace_quotes q WHERE q.request_id=r.id) quote_count FROM marketplace_requests r JOIN businesses b ON b.id=r.business_id WHERE r.buyer_user_id=$1 ORDER BY r.created_at DESC LIMIT 100",[user.id]);
    const received=await pool.query("SELECT q.*,r.title request_title,r.quantity request_quantity,r.unit request_unit,b.name buyer_business FROM marketplace_quotes q JOIN marketplace_requests r ON r.id=q.request_id JOIN businesses b ON b.id=r.business_id WHERE q.seller_user_id=$1 ORDER BY q.created_at DESC LIMIT 100",[user.id]);
    return out(res,200,{ok:true,created:r.rows,received}),true;
  }

  if(m==="GET" && p.startsWith("/api/v1/marketplace/requests/") && p.endsWith("/quotes")) {
    const id=p.split("/")[5];
    const owner=await pool.query("SELECT id FROM marketplace_requests WHERE id=$1 AND buyer_user_id=$2",[id,user.id]);
    if(!owner.rowCount)return out(res,404,{ok:false,error:"Харид сўрови топилмади."}),true;
    const q=await pool.query("SELECT q.*,b.name seller_business FROM marketplace_quotes q JOIN businesses b ON b.id=q.seller_business_id WHERE q.request_id=$1 ORDER BY q.unit_price ASC,q.created_at ASC",[id]);
    return out(res,200,{ok:true,quotes:q.rows}),true;
  }

  if(m==="POST" && p==="/api/v1/marketplace/quotes") {
    const b=await read(req), requestId=String(b.requestId||""), businessId=String(b.businessId||"");
    const role=await member(user.id,businessId), price=Number(b.unitPrice);
    if(!role||!["owner","manager"].includes(role.role)) return out(res,403,{ok:false,error:"Таклиф юбориш ҳуқуқи йўқ."}),true;
    if(!Number.isFinite(price)||price<0) return out(res,400,{ok:false,error:"Бирлик нархи нотўғри."}),true;
    const reqRow=await pool.query("SELECT id,buyer_user_id,business_id,status FROM marketplace_requests WHERE id=$1",[requestId]);
    if(!reqRow.rows[0]||reqRow.rows[0].status!=="open") return out(res,404,{ok:false,error:"Очиқ харид сўрови топилмади."}),true;
    if(reqRow.rows[0].buyer_user_id===user.id||reqRow.rows[0].business_id===businessId) return out(res,400,{ok:false,error:"Ўз бизнесингиз харид сўровига таклиф юбора олмайсиз."}),true;
    const quote=await pool.query("INSERT INTO marketplace_quotes(request_id,seller_user_id,seller_business_id,unit_price,currency,minimum_order,lead_time_days,incoterm,notes,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'submitted') ON CONFLICT(request_id,seller_business_id) DO UPDATE SET unit_price=EXCLUDED.unit_price,currency=EXCLUDED.currency,minimum_order=EXCLUDED.minimum_order,lead_time_days=EXCLUDED.lead_time_days,incoterm=EXCLUDED.incoterm,notes=EXCLUDED.notes,status='submitted',updated_at=now() RETURNING *",
      [requestId,user.id,businessId,price,String(b.currency||"USD").slice(0,8),Math.max(0,Number(b.minimumOrder)||0),Math.max(0,Math.floor(Number(b.leadTimeDays)||0)),String(b.incoterm||"").slice(0,20),String(b.notes||"").slice(0,2000)]);
    return out(res,201,{ok:true,quote:quote.rows[0],message:"Тижорат таклифи харидорга юборилди. Бу ҳали шартнома ёки тўлов эмас."}),true;
  }

  if(m==="POST" && p==="/api/v1/marketplace/quotes/decision") {
    const b=await read(req), id=String(b.quoteId||""), decision=b.decision;
    if(!["accepted","rejected"].includes(decision)) return out(res,400,{ok:false,error:"Қарор accepted ёки rejected бўлиши керак."}),true;
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const q=await client.query("UPDATE marketplace_quotes q SET status=$1,updated_at=now() FROM marketplace_requests r WHERE q.request_id=r.id AND q.id=$2 AND r.buyer_user_id=$3 RETURNING q.*",[decision,id,user.id]);
      if(!q.rowCount){await client.query("ROLLBACK");return out(res,404,{ok:false,error:"Таклиф топилмади ёки сиз харидор эмассиз."}),true;}
      if(decision==="accepted"){
        await client.query("UPDATE marketplace_quotes SET status='rejected',updated_at=now() WHERE request_id=$1 AND id<>$2 AND status='submitted'",[q.rows[0].request_id,id]);
        await client.query("UPDATE marketplace_requests SET status='closed' WHERE id=$1",[q.rows[0].request_id]);
      }
      await client.query("COMMIT");
      return out(res,200,{ok:true,quote:q.rows[0],message:decision==="accepted"?"Таклиф танланди ва сўров ёпилди. Тўлов ёки шартнома автоматик бажарилмайди.":"Таклиф рад этилди."}),true;
    }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  }
  return false;
}
module.exports={handle,SOURCES};
