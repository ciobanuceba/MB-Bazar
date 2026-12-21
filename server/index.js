import express from "express";
import http from "node:http";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

const app = express();
app.use(express.json({limit:"16kb"}));
const server = http.createServer(app);
const wss = new WebSocketServer({noServer:true});
const sessions = new Map(); // short-lived in-memory pairing sessions; no device data is persisted
const clean = (s) => typeof s === "string" && /^[A-F0-9]{8}$/.test(s) ? s : null;

app.get("/health", (_req,res) => res.json({ok:true,service:"X6887 Smart Manager Bridge"}));
app.post("/api/pair", (_req,res) => {
  const code = randomBytes(4).toString("hex").toUpperCase();
  sessions.set(code,{device:null,browser:null,createdAt:Date.now()});
  setTimeout(()=>{ const s=sessions.get(code); if(s && Date.now()-s.createdAt>15*60*1000){s.device?.close();s.browser?.close();sessions.delete(code);} },15*60*1000+1000);
  res.json({code,expiresInSeconds:900});
});
server.on("upgrade",(req,socket,head)=>{
  const url=new URL(req.url,"http://localhost");
  const role=url.pathname==="/device"?"device":url.pathname==="/web"?"browser":null;
  const code=clean(url.searchParams.get("code"));
  const session=code?sessions.get(code):null;
  if(!role || !session || Date.now()-session.createdAt>15*60*1000){socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");socket.destroy();return;}
  wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,role,session));
});
wss.on("connection",(ws,role,session)=>{
  if(role==="device"){session.device?.close();session.device=ws;} else {session.browser?.close();session.browser=ws;}
  const send=(target,obj)=>{if(target?.readyState===WebSocket.OPEN)target.send(JSON.stringify(obj));};
  send(role==="device"?session.browser:session.device,{type:role==="device"?"device_connected":"browser_connected"});
  ws.on("message",raw=>{
    let msg; try{msg=JSON.parse(raw.toString())}catch{return;}
    if(!msg || typeof msg!=="object")return;
    if(role==="browser"){
      const allowed=new Set(["device_info","open_developer_options","open_app_settings","open_wifi_settings","open_bluetooth_settings"]);
      if(msg.type==="command" && allowed.has(msg.action))send(session.device,{type:"command",id:String(msg.id||""),action:msg.action});
    } else if(msg.type==="result" || msg.type==="device_info"){
      send(session.browser,msg);
    }
  });
  ws.on("close",()=>{if(role==="device"&&session.device===ws)session.device=null;if(role==="browser"&&session.browser===ws)session.browser=null;});
});
const port=process.env.PORT||10000;
server.listen(port,"0.0.0.0",()=>console.log("X6887 bridge listening on "+port));