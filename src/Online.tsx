import {useEffect,useState} from "react";
import {Stage} from "./Entrance";
import CardView from "./components/poker/CardView";
import { AppearanceButton, useAppearance } from "./components/poker/Appearance";
import { HoleCard } from "./components/poker/HoleCard";
import { CHIP_IMAGE } from "./components/poker/skins";
import HandGuide from "./components/poker/HandGuide";
import {TableFelt,FeltAmbience,SeatPod,ActionBar} from "./components/poker/tableParts";
import {evaluateBest,CATEGORY_LABEL} from "./lib/poker/handEval";
import type {Card} from "./lib/poker/cards";
import type {LegalActions,PlayerAction,SeatState} from "./lib/poker/types";

type Table={seats:(Omit<SeatState,"hole">&{hole:(Card|null)[]})[];street:string;board:Card[];currentBet:number;toAct:number;pot:number;log:string[];handNumber:number;button:number;result:boolean;legalActions:LegalActions|null};
type Snapshot={code:string;id:string;revision:number;table:Table|null;ready:boolean};
type Session={code:string;token:string};
const STREET_LABEL:Record<string,string>={preflop:"翻前",flop:"翻牌",turn:"转牌",river:"河牌",handComplete:"本手结束"};
const sessionKey="holdem-room";
async function api(code:string,token?:string,body?:object){
  const res=await fetch("/api/rooms"+(code?"/"+code:""),{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body?JSON.stringify(body):undefined});
  const data=await res.json();
  if(!res.ok)throw Object.assign(new Error(data.error||"暂时无法连接牌桌"),{status:res.status});
  return data;
}
export default function Online(){
  const appearance = useAppearance();
  const {cardSkin, chipSkin, tableSkin, flipMode} = appearance;
  const [peek, setPeek] = useState({hand:"",opened:0,known:0});
  const settings = <AppearanceButton appearance={appearance} />;
  const [name,setName]=useState(()=>localStorage.getItem("holdem-name")||"玩家1");
  const [join,setJoin]=useState("");
  const [session,setSession]=useState<Session|null>(()=>JSON.parse(sessionStorage.getItem(sessionKey)||"null"));
  const [snap,setSnap]=useState<Snapshot|null>(null);
  const [note,setNote]=useState(""),[busy,setBusy]=useState(false),[betSlider,setBetSlider]=useState(0);
  function reset(){sessionStorage.removeItem(sessionKey);setSession(null);setSnap(null);}
  function accept(value:Snapshot){setSnap(old=>old?.code===value.code && old.revision>=value.revision ? old:value);}
  useEffect(()=>{
    if(!session)return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      const reconnecting="正在重新连接牌桌…";
      try {
        const value=await api(session!.code,session!.token);
        if(live){
          accept(value);
          setNote(previous=>previous===reconnecting?"":previous);
        }
      } catch(e:any) {
        if(live && [403,404].includes(e.status)){setNote(e.message);reset();return;}
        if(live)setNote(reconnecting);
      }
      if(live)timer=setTimeout(poll,1200);
    }
    poll();return ()=>{live=false;clearTimeout(timer)};
  },[session]);
  const table=snap?.table,la=table?.legalActions;
  useEffect(()=>{if(la)setBetSlider(la.canBet?la.betMin:la.raiseMin)},[la]);
  async function enter(guest:boolean){
    if(busy)return;
    setNote("");setBusy(true);
    const typed=name.trim(), saved=typed==="玩家1"?"":typed;
    try{
      const data=await api(guest?join.trim().toUpperCase():"",undefined,{type:guest?"join":"create",name:saved});
      const auth={code:data.code,token:data.token};
      localStorage.setItem("holdem-name",typed||"玩家1");
      sessionStorage.setItem(sessionKey,JSON.stringify(auth));setSession(auth);accept(data);
    }catch(e:any){setNote(e.message)}finally{setBusy(false)}
  }
  async function send(type:string,action?:PlayerAction){
    if(!session || busy)return;
    setBusy(true);setNote("");
    try{const data=await api(session.code,session.token,{type,revision:snap?.revision,action});
      if(type==="leave"){reset();return;}accept(data);
    }catch(e:any){setNote(e.message);if(e.status===404 || e.status===403)reset()}finally{setBusy(false)}
  }
  if(!session)return <Stage><div className="mb-4 flex items-center justify-between"><a className="back !mb-0" href="/">返回首页</a>{settings}</div><h1>联机对战</h1>
    <label className="room-label" htmlFor="name">牌桌昵称</label><input className="field" id="name" maxLength={10} value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")enter(false)}}/>
    <button className="gold-button" disabled={busy} onClick={()=>enter(false)}>创建房间</button>
    <form onSubmit={e=>{e.preventDefault();enter(true)}}><label className="room-label" htmlFor="room">好友的房间号</label><div className="room-row"><input className="field" id="room" placeholder="8 位房间号" value={join} maxLength={8} required pattern="[0-9a-fA-F]{8}" onChange={e=>setJoin(e.target.value.toUpperCase())}/><button className="room-button" disabled={busy}>加入</button></div></form>{note&&<p className="room-note" role="status">{note}</p>}</Stage>;
  const roomId=session.code;
  if(!table || !snap)return <Stage><div className="mb-4 flex justify-end">{settings}</div><h1>{snap?"等待好友":"正在连接"}</h1><p>把房间号发给好友，即可同桌。</p><p className="room-code">{roomId}</p>
    <div className="room-row"><button className="room-button" onClick={async()=>{try{await navigator.clipboard.writeText(roomId);setNote("已复制房间号")}catch{setNote("可选中上方房间号复制")}}}>复制房间号</button><button className="room-button" disabled={busy} onClick={()=>send("leave")}>退出房间</button></div><p role="status" className="room-note">{note}</p></Stage>;
  const myId=snap.id,mySeat=table.seats[Number(myId)],oppSeat=table.seats[1-Number(myId)];
  const heroPod=mySeat,oppPod=oppSeat,isMyTurn=!!la,isHandComplete=table.result,toActId=table.seats[table.toAct]?.id;
  const hole=mySeat.hole.filter((c):c is Card=>c!==null);
  const hand = roomId + ":" + table.handNumber;
  const known = peek.hand===hand ? peek.known : 0;
  const opened = peek.hand===hand ? peek.opened : 0;
  const canRead = flipMode==="open" || known===3 || isHandComplete;
  const liveLabel=canRead && hole.length===2 && table.board.length>=3 ? CATEGORY_LABEL[evaluateBest([...hole,...table.board]).category]:null;
  const doAction=(a:PlayerAction)=>send("action",a);
  const over=isHandComplete && table.seats.some(s=>s.stack===0);

    return (
      <div
        className={`pk-type pk-theme-${tableSkin} relative flex h-dvh flex-col items-center gap-2 overflow-hidden px-3 py-3 text-zinc-100 sm:gap-3 sm:px-4`}
        style={appearance.style}
      >
        <FeltAmbience />

        {/* 顶栏 */}
        <header className="relative z-40 flex w-full max-w-5xl shrink-0 items-center justify-between gap-2">
          <button onClick={()=>send("leave")} className="rounded-full bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20">离开牌桌</button>
          <h1 className="text-base font-semibold tracking-tight sm:text-lg">德州扑克 · 联机</h1>
          {settings}
          <div className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-zinc-300">
            房间 <span className="font-semibold tracking-widest text-amber-300">{roomId}</span>
          </div>
        </header>

        <div className="relative z-10 -mt-1 shrink-0 text-xs text-zinc-400">
          第 <span className="font-semibold text-amber-300">{table.handNumber}</span> 手 · {STREET_LABEL[table.street] ?? table.street}
        </div>

        {/* 牌桌 */}
        <TableFelt>
          {/* 中央:底池 + 公共牌 */}
          <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2">
            {table.pot > 0 ? (
              <div key={table.pot} className="pk-pop rounded-full bg-black/45 px-4 py-1 text-sm shadow ring-1 ring-amber-300/30">
                <img src={CHIP_IMAGE[chipSkin]} alt="" className="mr-1 inline-block h-5 w-5"/>底池 <span className="font-semibold text-amber-300">{table.pot}</span>
              </div>
            ) : null}
            <div className="flex gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => {
                const c = table.board[i];
                return c ? (
                  <CardView key={i} card={c} size="md" skin={cardSkin} deal delayMs={i * 30} />
                ) : (
                  <div key={i} className="h-[4.8rem] w-[3.4rem] rounded-lg border border-white/10 bg-black/15" />
                );
              })}
            </div>
          </div>

          {/* 对手座位(上) */}
          {oppPod && (
            <div className="absolute z-20 -translate-x-1/2 -translate-y-1/2" style={{ left: "50%", top: "12%" }}>
              <SeatPod cardSkin={cardSkin} chipSkin={chipSkin==="red"?"blue":"red"} seat={oppPod} isHero={false} active={!isHandComplete && toActId === oppSeat?.id} isDealer={table.button===Number(oppSeat.id)} />
            </div>
          )}

          {/* 我的座位(下) */}
          {heroPod && (
            <div className="absolute z-20 -translate-x-1/2 -translate-y-1/2" style={{ left: "50%", top: "84%" }}>
              <SeatPod cardSkin={cardSkin} chipSkin={chipSkin} handCards={hole.map((card,i) => (
                <HoleCard key={hand+"-"+i+"-"+flipMode} card={card} index={i} cardSkin={cardSkin} flipMode={flipMode}
                  shown={flipMode==="open" || Boolean((flipMode==="peel"?opened:known) & (1<<i))}
                  onReveal={show => setPeek(prev => {
                    const bit=1<<i;
                    const previousOpen=prev.hand===hand ? prev.opened : 0;
                    const previousKnown=prev.hand===hand ? prev.known : 0;
                    return {hand, opened:show ? previousOpen|bit : previousOpen&~bit, known:show ? previousKnown|bit : previousKnown};
                  })} />
              ))} seat={heroPod} isHero active={!isHandComplete && toActId === myId} isDealer={table.button===Number(myId)} />
            </div>
          )}
        </TableFelt>

        {/* 操作区 */}
        <div className="relative z-10 flex w-full max-w-3xl shrink-0 flex-col gap-2">
          {/* 实时牌型提示（与人机版一致） */}
          {!isHandComplete && (
            <div className="flex items-center justify-center gap-2 text-sm">
              <span className="text-zinc-400">你的牌型：</span>
              {liveLabel ? (
                <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 font-semibold text-amber-200">
                  {liveLabel}
                </span>
              ) : (
                <span className="text-zinc-500">{canRead ? "翻牌后显示" : "查看两张底牌后显示"}</span>
              )}
            </div>
          )}

          {isHandComplete ? (
            <div className="flex flex-col items-center gap-3 rounded-xl bg-zinc-900/90 p-4 ring-1 ring-white/5">
              {table.log.length > 0 && (
                <div className="text-center text-sm text-zinc-300">
                  {table.log.slice(-3).map((l, i) => <div key={i}>{l}</div>)}
                </div>
              )}
              <button
                disabled={busy || (!over && snap.ready)} onClick={()=>send(over?"leave":"next")}
                className="rounded-lg bg-emerald-600 px-6 py-2 font-medium shadow hover:bg-emerald-500"
              >
                {over ? (mySeat.stack>0 ? "你赢了 · 返回联机大厅" : "本场结束 · 返回联机大厅") : snap.ready ? "等待对手确认" : "继续下一手"}
              </button>
            </div>
          ) : isMyTurn && la ? (
            <ActionBar
              la={la}
              betTo={betSlider}
              setBetTo={setBetSlider}
              pot={table.pot}
              currentBet={table.currentBet}
              onFold={() => doAction({ type: "fold" })}
              onCheck={() => doAction({ type: "check" })}
              onCall={() => doAction({ type: "call" })}
              onBet={() => doAction({ type: la.canBet ? "bet" : "raise", to: betSlider })}
              onAllIn={() => doAction({ type: "allin" })}
            />
          ) : (
            <div className="py-3 text-center text-sm text-zinc-400">
              {oppSeat?.name ?? "对手"} 思考中…
            </div>
          )}

          {note && <div className="text-center text-xs text-zinc-400">{note}</div>}

          {/* 牌局记录（与人机版一致） */}
          {table.log.length > 0 && (
            <details className="rounded-lg bg-zinc-900/60 px-3 py-2 text-xs text-zinc-400">
              <summary className="cursor-pointer select-none">牌局记录</summary>
              <div className="mt-2 flex flex-col gap-0.5">
                {table.log.slice(-14).map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </details>
          )}
        </div>

        {/* 牌型速查悬浮按钮（与人机版一致） */}
        <HandGuide />
      </div>
    );
}
