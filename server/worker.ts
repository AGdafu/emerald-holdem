import assets from "site-assets";
import {createTable,startHand,applyAction,legalActions,potTotal} from "../src/lib/poker/engine";
import type {PlayerAction, TableState} from "../src/lib/poker/types";

interface Player {token:string; name:string}
interface Room {players:Player[]; state:TableState|null; ready:string[]}
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const error=(message:string,status=400)=>json({error:message},status);
function view(code:string,revision:number,room:Room,index:number) {
  const s=room.state, id=String(index);
  const table=s && {
    seats:s.seats.map(p=>({...p,hole:p.id===id || (s.result && !p.folded && s.seats.every(seat=>!seat.folded)) ? p.hole : [null,null]})),
    street:s.street,board:s.board,currentBet:s.currentBet,toAct:s.toAct,pot:potTotal(s),log:s.log,handNumber:s.handNumber,
    result:!!s.result,button:s.button,legalActions:s.toAct===index && !s.result ? legalActions(s):null
  };
  return {code,revision,id,table,ready:room.ready.includes(id)};
}
function nickname(value:unknown,index:number) {
  return (typeof value==="string" && value.trim().slice(0,10)) || "玩家"+(index+1);
}
async function roomsApi(req:Request,db:any,code:string) {
  const now=Date.now(), cutoff=now-86400000;
  const body=req.method==="POST" ? await req.json() as any : {};
  if(req.method==="POST" && !body) return error("请求无效");
  if(!code && req.method==="POST") {
    const id=crypto.randomUUID().replace(/-/g,"").slice(0,8).toUpperCase();
    const token=crypto.randomUUID(),room:Room={players:[{token,name:nickname(body.name,0)}],state:null,ready:[]};
    await db.batch([db.prepare("DELETE FROM rooms WHERE updated < ?").bind(cutoff),
      db.prepare("INSERT INTO rooms(code,revision,updated,data) VALUES(?,0,?,?)").bind(id,now,JSON.stringify(room))]);
    return json({...view(id,0,room,0),token},201);
  }
  const row=await db.prepare("SELECT revision,data FROM rooms WHERE code=? AND updated>=?").bind(code,cutoff).first();
  if(!row) return error("房间已关闭或房间号有误",404);
  const room:Room=JSON.parse(row.data), rev=row.revision;
  const token=req.headers.get("Authorization")?.replace(/^Bearer /,"");
  let index=room.players.findIndex(p=>p.token===token);
  let newToken:string|undefined;
  if(req.method==="POST" && body.type==="join") {
    if(room.players.length===2) return error("这个房间已坐满",409);
    newToken=crypto.randomUUID(); index=1;
    room.players.push({token:newToken,name:nickname(body.name,1)});
    room.state=startHand(createTable({players:room.players.map((p,i)=>({id:String(i),name:p.name,isAI:false})),smallBlind:10,bigBlind:20,startingStack:1000,seed:crypto.getRandomValues(new Uint32Array(1))[0]}));
  } else {
    if(index<0) return error("请重新进入房间",403);
    if(req.method==="GET") return json(view(code,rev,room,index));
    if(req.method!=="POST") return error("请求无效",405);
    if(body.type==="leave"){
      await db.prepare("DELETE FROM rooms WHERE code=?").bind(code).run();
      return json({closed:true});
    }
    const s=room.state;
    if(!s || rev!==body.revision) return error("牌桌已更新，请重新操作",409);
    if(body.type==="next" && s.result && s.seats.every(p=>p.stack>0)){
      if(!room.ready.includes(String(index)))room.ready.push(String(index));
      if(room.ready.length===2){room.ready=[];room.state=startHand(s);}
    } else if(body.type==="action" && !s.result && s.toAct===index) {
      const a=body.action as PlayerAction, la=legalActions(s);
      if(!a || !(a.type==="fold" || a.type==="allin" || a.type==="check" && la.canCheck || a.type==="call" && la.canCall ||
        a.type==="bet" && la.canBet && Number.isSafeInteger(a.to) && a.to>=la.betMin && a.to<=la.betMax ||
        a.type==="raise" && la.canRaise && Number.isSafeInteger(a.to) && a.to>=la.raiseMin && a.to<=la.raiseMax)) return error("这个操作不符合当前下注规则");
      room.state=applyAction(s,a);
    } else return error("请等到你的回合",409);
  }
  const wrote=await db.prepare("UPDATE rooms SET data=?,revision=revision+1,updated=? WHERE code=? AND revision=?").bind(JSON.stringify(room),now,code,rev).run();
  if(!wrote.meta.changes)return error("牌桌已更新，请重新操作",409);
  return json({...view(code,rev+1,room,index),token:newToken});
}
export default {async fetch(request:Request,env:any){
  const path=new URL(request.url).pathname;
  const route=/^\/api\/rooms(?:\/([A-F0-9]{8}))?$/.exec(path);
  if(route) return roomsApi(request,env.DB,route[1]||"");
  const file=assets[path==="/online" || path==="/online/" ? "/" : path];
  if(!file)return new Response("Not found",{status:404});
  return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{"content-type":file[0],"cache-control":"no-cache"}});
}};
