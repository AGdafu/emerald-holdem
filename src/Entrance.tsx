import {useState} from "react";
import {levels,type Difficulty} from "./lib/poker/difficulty";
import PokerTable from "./components/poker/PokerTable";
import PokerTutorial from "./components/poker/PokerTutorial";

export function Stage({children}:{children:React.ReactNode}){
  return <main className="club"><section className="salon">
    <div className="salon-art" aria-hidden="true"><div className="rail"/><div className="spread">
    <i className="back-card"/><div className="ace"><b>A</b><span>♠</span></div>
    <img className="chip one" src="/poker-skins/chips/red-ceramic.svg" alt=""/><img className="chip two" src="/poker-skins/chips/black-clay.svg" alt=""/></div></div>
    <div className="salon-panel">{children}</div>
  </section></main>;
}
export default function Entrance(){
  const [mode,setMode]=useState("home");
  const [difficulty,setDifficulty]=useState<Difficulty>("beginner");
  if(mode==="ai")return <PokerTable difficulty={difficulty}/>;
  if(mode==="tutorial")return <PokerTutorial onBack={()=>setMode("home")} onStartGame={()=>setMode("difficulty")}/>;
  if(mode==="difficulty")return <Stage><button className="back" onClick={()=>setMode("home")}>返回首页</button><h1>选择难度</h1><div className="choices">{(Object.keys(levels) as Difficulty[]).map(k=><button className="choice" key={k} onClick={()=>{setDifficulty(k);setMode("ai")}}><span><strong>{levels[k].label}</strong><small>{levels[k].hint}</small></span><em>{levels[k].stack} 筹码</em></button>)}</div></Stage>;
  return <Stage><p className="wordmark" lang="en">TEXAS HOLD’EM</p><h1>德州扑克</h1><div className="choices">
    <a className="choice featured" href="/online"><span><strong>联机对战</strong><small>开一张双人桌，邀请好友入座</small></span><i aria-hidden="true">♠</i></a>
    <button className="choice" onClick={()=>setMode("difficulty")}><span><strong>人机对战</strong><small>自选难度，挑战 1–5 位对手</small></span><i aria-hidden="true">♣</i></button>
    <button className="choice" onClick={()=>setMode("tutorial")}><span><strong>新手教程</strong><small>从盲注到摊牌，亲手走完一局</small></span><i aria-hidden="true">♦</i></button>
  </div></Stage>;
}
