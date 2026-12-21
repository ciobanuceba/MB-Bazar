import express from "express";
import crypto from "node:crypto";
const app=express(); app.use(express.json({limit:"16kb"}));
app.use((req,res,next)=>{res.setHeader("Access-Control-Allow-Origin","https://x6887-smart-system-manager.onrender.com");res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");if(req.method==="OPTIONS")return res.sendStatus(204);next()});
const devices=new Map(),codes=new Map(); const clean=s=>String(s||"").replace(/[^0-9]/g,"").slice(0,6);
app.get("/healthz",(_,res)=>res.json({ok:true,service:"x6887-relay"}));
app.post("/api/pair/create",(_,res)=>{let c;do{c=String(crypto.randomInt(100000,1000000))}while(codes.has(c));codes.set(c,{expires:Date.now()+300000});res.json({code:c,expiresIn:300})});
app.post("/api/pair/start",(req,res)=>{const c=clean(req.body?.code),e=codes.get(c),deviceId=String(req.body?.deviceId||"android").slice(0,80);if(!e||e.expires<Date.now()||e.used)return res.status(400).json({error:"Invalid or expired code"});e.used=true;const token=crypto.randomBytes(32).toString("hex");devices.set(token,{deviceId,queue:[],lastSeen:Date.now()});e.token=token;res.json({token,deviceId})});
function auth(req,res,next){const t=String(req.header("authorization")||"").replace(/^Bearer /,""),d=devices.get(t);if(!d)return res.status(401).json({error:"unauthorized"});d.lastSeen=Date.now();req.device=d;next()}
app.post("/api/device/poll",auth,(req,res)=>res.json({commands:req.device.queue.splice(0,5)}));
app.post("/api/device/result",auth,(req,res)=>{req.device.lastResult={id:req.body?.id,status:req.body?.status,at:Date.now()};res.json({ok:true})});
app.post("/api/command",(req,res)=>{const c=clean(req.body?.code),e=codes.get(c),a=String(req.body?.action||""),allowed=["OPEN_DEVELOPER_SETTINGS","OPEN_APP_SETTINGS","OPEN_BLUETOOTH_SETTINGS","OPEN_WIFI_SETTINGS"];if(!e?.token||e.expires<Date.now())return res.status(404).json({error:"Device not paired"});const d=devices.get(e.token);if(!d)return res.status(404).json({error:"Device offline"});if(!allowed.includes(a))return res.status(400).json({error:"Action not allowed"});const id=crypto.randomUUID();d.queue.push({id,action:a});res.json({ok:true,id})});
app.get("/api/status",(req,res)=>{const e=codes.get(clean(req.query.code)),d=e?.token&&devices.get(e.token);res.json({connected:!!d&&Date.now()-d.lastSeen<30000,lastSeen:d?.lastSeen||null,lastResult:d?.lastResult||null})});
app.get("/",(_,res)=>res.send("X6887 relay online")); app.listen(process.env.PORT||10000,"0.0.0.0",()=>console.log("relay ready"));