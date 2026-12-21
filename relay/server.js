import express from "express";
import crypto from "node:crypto";
const app=express(); app.use(express.json({limit:"16kb"}));\napp.use((req,res,next)=>{res.setHeader("Access-Control-Allow-Origin","https://x6887-smart-system-manager.onrender.com");res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");if(req.method==="OPTIONS")return res.sendStatus(204);next()});
const devices=new Map(), codes=new Map();
const clean=s=>String(s||"").replace(/[^0-9]/g,"").slice(0,6);
app.get("/healthz",(_,res)=>res.json({ok:true,service:"x6887-relay"}));
app.post("/api/pair/create",(req,res)=>{\n let code; do{code=String(Math.floor(100000+Math.random()*900000))}while(codes.has(code)); const token=crypto.randomBytes(24).toString("hex"); codes.set(code,{token,expires:Date.now()+5*60*1000}); res.json({code,expiresIn:300});\n});\napp.post("/api/pair/start",(req,res)=>{
 const code=clean(req.body?.code), deviceId=String(req.body?.deviceId||"").slice(0,80);
 if(code.length!==6||!deviceId)return res.status(400).json({error:"code and deviceId required"});
 const now=Date.now(); for(const [k,v] of codes)if(v.expires<now)codes.delete(k);
 if(codes.has(code))return res.status(409).json({error:"code already in use"});
 const token=crypto.randomBytes(24).toString("hex");
 codes.set(code,{deviceId,token,expires:now+5*60*1000});
 res.json({token,expiresIn:300});
});
app.post("/api/pair/claim",(req,res)=>{
 const code=clean(req.body?.code), entry=codes.get(code);
 if(!entry||entry.expires<Date.now())return res.status(404).json({error:"pairing code expired or invalid"});
 codes.delete(code); devices.set(entry.token,{deviceId:entry.deviceId,queue:[],lastSeen:Date.now()});
 res.json({token:entry.token,deviceId:entry.deviceId});
});
function auth(req,res,next){const token=String(req.header("authorization")||"").replace(/^Bearer /,"");const d=devices.get(token);if(!d)return res.status(401).json({error:"unauthorized"});d.lastSeen=Date.now();req.device=d;req.token=token;next()}
app.post("/api/device/poll",auth,(req,res)=>{const q=req.device.queue.splice(0,5);res.json({commands:q})});
app.post("/api/device/result",auth,(req,res)=>{req.device.lastResult={id:req.body?.id,status:req.body?.status,detail:String(req.body?.detail||"").slice(0,300),at:Date.now()};res.json({ok:true})});
app.post("/api/command",(req,res)=>{
 const code=clean(req.body?.code), action=String(req.body?.action||"");
 const allowed=["OPEN_DEVELOPER_SETTINGS","OPEN_APP_SETTINGS","OPEN_BLUETOOTH_SETTINGS","OPEN_WIFI_SETTINGS"];
 if(!codes.has("linked:"+code))return res.status(404).json({error:"device not connected"});
 const token=codes.get("linked:"+code); const d=devices.get(token);
 if(!d)return res.status(404).json({error:"device offline"});
 if(!allowed.includes(action))return res.status(400).json({error:"action not allowed"});
 const id=crypto.randomUUID();d.queue.push({id,action});res.json({ok:true,id});
});
app.get("/api/status",(req,res)=>{
 const code=clean(req.query.code),token=codes.get("linked:"+code),d=token&&devices.get(token);
 res.json({connected:!!d,lastSeen:d?.lastSeen||null,lastResult:d?.lastResult||null});
});
app.post("/api/link",(req,res)=>{
 const code=clean(req.body?.code),token=String(req.body?.token||"");
 const d=devices.get(token);if(!d)return res.status(401).json({error:"invalid device token"});
 codes.set("linked:"+code,token);res.json({ok:true});
});
app.get("/",(_,res)=>res.send("X6887 relay online"));
const port=process.env.PORT||10000;app.listen(port,"0.0.0.0",()=>console.log("relay listening",port));