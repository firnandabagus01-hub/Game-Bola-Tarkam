import { useEffect, useRef, useState } from 'react';
import type { ArenaMatchResult, TrainingDrill } from './TarkamArena3D';

type Mode = 'quick' | 'tournament' | 'career' | 'derby' | 'training';
const clubs = ['PS Manggis','Putra Salak','Bambu United','Sawo FC','Melati Putih','Jati Perkasa','Kenanga Muda','Randu Raya'];
const key = 'bola-tarkam-mode-data-v1';
const modes: {id:Mode;name:string;desc:string;icon:string}[] = [
 {id:'quick',name:'Main Cepat',desc:'Langsung bertanding dengan pengaturan Arena 3D.',icon:'⚽'},
 {id:'tournament',name:'Turnamen Tarkam',desc:'Kompetisi sistem gugur dari babak awal sampai final.',icon:'🏆'},
 {id:'career',name:'Karier Tim Kampung',desc:'Bangun tim, kumpulkan hasil, dan kejar gelar juara.',icon:'🌱'},
 {id:'derby',name:'Derby Kampung',desc:'Pertandingan rivalitas antara dua desa.',icon:'🔥'},
 {id:'training',name:'Latihan',desc:'Asah operan, tendangan, dan menggiring bola.',icon:'🎯'}
];
type TrainingRecord = { drill:TrainingDrill; passed:boolean; value:number; playedAt:string };
type SeasonRecord = { season:number; points:number; wins:number; draws:number; losses:number };
type CareerPlayer = { id:string; name:string; role:string; rating:number; appearances:number };
type CareerData = { name:string; village:string; played:number; wins:number; draws:number; losses:number; goalsFor:number; goalsAgainst:number; season:number; seasonMatches:number; seasonPoints:number; seasonWins:number; seasonDraws:number; seasonLosses:number; schedule:string[]; scheduleIndex:number; seasonHistory:SeasonRecord[]; developmentPoints:number; squad:CareerPlayer[] };
type Data = { tournament:string[]; tournamentResults:ArenaMatchResult[]; trainingResults:TrainingRecord[]; career:CareerData|null; matchHistory:ArenaMatchResult[]; sessions:{passing:number;shooting:number;dribbling:number} };
const initial:Data={tournament:[],tournamentResults:[],trainingResults:[],career:null,matchHistory:[],sessions:{passing:0,shooting:0,dribbling:0}};
function nextFixture(clubs:string[],results:ArenaMatchResult[]):{teams:[string,string];replaceIndex:number|null;champion?:string}|null {
 let entrants=[...clubs], offset=0;
 while(entrants.length>1){
  const count=Math.floor(entrants.length/2), winners:string[]=[];
  for(let i=0;i<count;i++){
   const pair:[string,string]=[entrants[i*2],entrants[i*2+1]];
   const index=offset+i, result=results[index];
   if(!result) return {teams:pair,replaceIndex:null};
   if(result.score[0]===result.score[1]) return {teams:pair,replaceIndex:index};
   winners.push(result.score[0]>result.score[1]?result.teamNames[0]:result.teamNames[1]);
  }
  offset+=count; entrants=winners;
 }
 return entrants.length===1?{teams:[entrants[0],entrants[0]],replaceIndex:null,champion:entrants[0]}:null;
}
function load():Data { try { const v=JSON.parse(localStorage.getItem(key)||'null'); return v?{...initial,...v,tournamentResults:v.tournamentResults??[],trainingResults:v.trainingResults??[],matchHistory:v.matchHistory??[],career:v.career?{...v.career,draws:v.career.draws??0,losses:v.career.losses??0,goalsFor:v.career.goalsFor??0,goalsAgainst:v.career.goalsAgainst??0,season:v.career.season??1,seasonMatches:v.career.seasonMatches??0,seasonPoints:v.career.seasonPoints??0,seasonWins:v.career.seasonWins??0,seasonDraws:v.career.seasonDraws??0,seasonLosses:v.career.seasonLosses??0,schedule:v.career.schedule??clubs.filter(c=>c!==v.career.name).slice(0,6),scheduleIndex:v.career.scheduleIndex??v.career.played??0,seasonHistory:v.career.seasonHistory??[],developmentPoints:v.career.developmentPoints??0,squad:v.career.squad??[{id:'gk',name:'Rizky',role:'Kiper',rating:70,appearances:0},{id:'def',name:'Bima',role:'Bek',rating:70,appearances:0},{id:'mid',name:'Doni',role:'Gelandang',rating:70,appearances:0},{id:'wing',name:'Fajar',role:'Sayap',rating:70,appearances:0},{id:'str',name:'Agus',role:'Penyerang',rating:70,appearances:0}]}:null,sessions:{...initial.sessions,...v.sessions}}:initial; } catch { return initial; } }

export function GameModes({onOpenArena,matchResult,onConsumeMatchResult}:{onOpenArena:(teams?:[string,string],drill?:TrainingDrill,squad?:{name:string;rating:number}[])=>void;matchResult:ArenaMatchResult|null;onConsumeMatchResult:()=>void}) {
 const [mode,setMode]=useState<Mode>('quick');
 const [data,setData]=useState<Data>(()=>load());
 const [teamCount,setTeamCount]=useState(8);
 const [teamName,setTeamName]=useState('Bintang Kampung');
 const [village,setVillage]=useState('Kampung Manggis');
 const [home,setHome]=useState(clubs[0]);
 const [away,setAway]=useState(clubs[1]);
 const [message,setMessage]=useState('');
 const [activeTraining,setActiveTraining]=useState<TrainingDrill>('passing');
 const [selectedCareerPlayer,setSelectedCareerPlayer]=useState('gk');
 const processedResultRef=useRef<string>('');
 useEffect(()=>{
  if(!matchResult) return;
  const id=matchResult.playedAt;
  if(processedResultRef.current===id) return;
  processedResultRef.current=id;
  setData(d=>{
   const next={...d,matchHistory:[...d.matchHistory,matchResult]};
   if(mode==='career' && d.career){
     const teamIndex=matchResult.teamNames[0]===d.career.name?0:1;
     const scored=matchResult.score[teamIndex], conceded=matchResult.score[1-teamIndex];
     const won=scored>conceded, drawn=scored===conceded, lost=scored<conceded;
     const played=d.career.seasonMatches+1;
     const seasonWins=d.career.seasonWins+(won?1:0), seasonDraws=d.career.seasonDraws+(drawn?1:0), seasonLosses=d.career.seasonLosses+(lost?1:0);
     const seasonPoints=d.career.seasonPoints+(won?3:drawn?1:0);
     const complete=played>=d.career.schedule.length;
     const seasonHistory=complete?[{season:d.career.season,points:seasonPoints,wins:seasonWins,draws:seasonDraws,losses:seasonLosses},...d.career.seasonHistory].slice(0,10):d.career.seasonHistory;
     const nextSeason=d.career.season+(complete?1:0);
     const careerName=d.career.name;
     const nextSchedule=complete?clubs.filter(c=>c!==careerName).slice((nextSeason-1)%2,(nextSeason-1)%2+6):d.career.schedule;
     return {...next,career:{...d.career,played:d.career.played+1,wins:d.career.wins+(won?1:0),draws:d.career.draws+(drawn?1:0),losses:d.career.losses+(lost?1:0),goalsFor:d.career.goalsFor+scored,goalsAgainst:d.career.goalsAgainst+conceded,season:nextSeason,seasonMatches:complete?0:played,seasonPoints:complete?0:seasonPoints,seasonWins:complete?0:seasonWins,seasonDraws:complete?0:seasonDraws,seasonLosses:complete?0:seasonLosses,schedule:nextSchedule,scheduleIndex:complete?0:played,seasonHistory,developmentPoints:d.career.developmentPoints+(won?2:1),squad:d.career.squad.map(player=>({...player,appearances:player.appearances+1}))}};
   }
   if(mode==='training'){ const value=activeTraining==='passing'?matchResult.stats.passes:activeTraining==='shooting'?matchResult.stats.shots:matchResult.stats.dribbleMeters; const target=activeTraining==='passing'?5:activeTraining==='shooting'?3:10; const passed=value>=target; const record:TrainingRecord={drill:activeTraining,passed,value,playedAt:matchResult.playedAt}; return {...next,sessions:{...d.sessions,[activeTraining]:d.sessions[activeTraining]+1},trainingResults:[record,...(d.trainingResults??[])].slice(0,30)}; }
   if(mode==='tournament'){ const fixture=nextFixture(d.tournament,d.tournamentResults); if(fixture?.replaceIndex!==null && fixture?.replaceIndex!==undefined){ const updated=[...d.tournamentResults]; updated[fixture.replaceIndex]=matchResult; return {...next,tournamentResults:updated}; } return {...next,tournamentResults:[...d.tournamentResults,matchResult]}; }
   return next;
  });
  setMessage('Hasil pertandingan Arena berhasil dicatat.');
  onConsumeMatchResult();
 },[matchResult,mode,activeTraining,onConsumeMatchResult]);
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(data));}catch{}},[data]);
 const startTournament=()=>{setData((d)=>({...d,tournament:clubs.slice(0,teamCount),tournamentResults:[]}));setMessage('Bagan baru dibuat. Mainkan setiap laga; pemenang otomatis maju ke babak berikutnya.');};
 const createCareer=()=>{const name=teamName.trim()||'Bintang Kampung';setData((d)=>({...d,career:{name,village,played:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,season:1,seasonMatches:0,seasonPoints:0,seasonWins:0,seasonDraws:0,seasonLosses:0,schedule:clubs.filter(c=>c!==name).slice(0,6),scheduleIndex:0,seasonHistory:[],developmentPoints:0,squad:[{id:'gk',name:'Rizky',role:'Kiper',rating:70,appearances:0},{id:'def',name:'Bima',role:'Bek',rating:70,appearances:0},{id:'mid',name:'Doni',role:'Gelandang',rating:70,appearances:0},{id:'wing',name:'Fajar',role:'Sayap',rating:70,appearances:0},{id:'str',name:'Agus',role:'Penyerang',rating:70,appearances:0}]}}));setMessage('Karier dimulai. Enam laga tersedia pada musim pertama.');};
 return <section className="min-h-[calc(100vh-64px)] bg-[#11100F] px-4 py-7 text-[#F3EFE8] sm:px-8"><div className="mx-auto max-w-6xl">
  <p className="text-xs font-bold uppercase tracking-[.25em] text-[#D98A57]">Bola Tarkam 3D</p><h1 className="mt-2 font-display text-3xl font-bold">Pilih Mode Permainan</h1>
  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{modes.map((m)=><button key={m.id} onClick={()=>{setMode(m.id);setMessage('');}} className={'rounded-xl border p-4 text-left '+(mode===m.id?'border-[#D95333] bg-[#2B1C17]':'border-[#39332D] bg-[#1A1714]')}><span className="text-3xl">{m.icon}</span><b className="mt-3 block">{m.name}</b><span className="mt-1 block text-xs text-[#B9AEA1]">{m.desc}</span></button>)}</div>
  <div className="mt-6 rounded-2xl border border-[#39332D] bg-[#191613] p-5 sm:p-7">
  {mode==='quick'&&<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-2xl font-bold">Main Cepat</h2><p className="mt-1 text-sm text-[#B9AEA1]">Gunakan format, durasi, kesulitan, dan kontrol yang telah tersedia.</p></div><button onClick={()=>onOpenArena()} className="rounded-lg bg-[#D95333] px-6 py-3 font-bold">MASUK ARENA</button></div>}
  {mode==='tournament'&&<><h2 className="text-2xl font-bold">Turnamen Tarkam</h2><p className="mt-1 text-sm text-[#B9AEA1]">Pilih peserta untuk kompetisi sistem gugur.</p><div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-xs">Jumlah tim<select value={teamCount} onChange={e=>setTeamCount(Number(e.target.value))} className="mt-1 block rounded bg-[#29231D] p-2"><option value={4}>4 tim</option><option value={8}>8 tim</option></select></label><button onClick={startTournament} className="rounded bg-[#D95333] px-5 py-2.5 text-sm font-bold">BUAT BAGAN</button></div>{data.tournament.length>0&&<div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{data.tournament.map((c,i)=><div key={c} className="rounded border border-[#514335] bg-[#211C17] p-3"><small className="text-[#D98A57]">PESERTA {i+1}</small><p className="font-bold">{c}</p></div>)}</div>}<button onClick={()=>{const fixture=nextFixture(data.tournament,data.tournamentResults); if(fixture && !fixture.champion) onOpenArena(fixture.teams);}} disabled={!data.tournament.length || Boolean(nextFixture(data.tournament,data.tournamentResults)?.champion)} className="mt-4 rounded bg-[#D95333] px-5 py-2.5 text-sm font-bold disabled:opacity-40">MAIN LAGA TURNAMEN</button>{data.tournament.length>0&&<p className="mt-2 text-xs text-[#A89F94]">{nextFixture(data.tournament,data.tournamentResults)?.champion ? 'Juara: '+nextFixture(data.tournament,data.tournamentResults)?.champion : 'Laga berikutnya: '+(nextFixture(data.tournament,data.tournamentResults)?.teams.join(' vs ')??'')}</p>}<p className="mt-3 text-xs text-[#D9A77C]">Hasil Arena tersimpan: {data.tournamentResults.length} laga. Pemenang otomatis mengisi babak selanjutnya; laga seri harus diulang.</p></>}
  {mode==='career'&&<><h2 className="text-2xl font-bold">Karier Tim Kampung</h2>{data.career?<div className="mt-4 rounded border border-[#514335] p-4"><b className="text-xl">{data.career.name}</b><p className="text-sm text-[#A89F94]">{data.career.village}</p><p className="mt-3 text-sm font-bold text-[#F2C14E]">MUSIM {data.career.season} · {data.career.seasonMatches}/{data.career.schedule.length} LAGA</p><p className="mt-1 text-sm">Poin musim: {data.career.seasonPoints} · Menang {data.career.seasonWins} · Seri {data.career.seasonDraws} · Kalah {data.career.seasonLosses}</p><p className="mt-3 text-sm">Rekor karier · Main {data.career.played} · Menang {data.career.wins} · Seri {data.career.draws} · Kalah {data.career.losses}</p><p className="mt-1 text-sm">Gol {data.career.goalsFor} · Kebobolan {data.career.goalsAgainst}</p><p className="mt-4 text-xs uppercase tracking-wider text-[#D98A57]">Jadwal berikutnya</p><p className="mt-1 font-bold">{data.career.scheduleIndex%2===0?data.career.name+' vs '+data.career.schedule[data.career.scheduleIndex]:data.career.schedule[data.career.scheduleIndex]+' vs '+data.career.name}</p><button onClick={()=>{const career=data.career!;const rival=career.schedule[career.scheduleIndex];onOpenArena(career.scheduleIndex%2===0?[career.name,rival]:[rival,career.name]);}} disabled={!data.career.schedule[data.career.scheduleIndex]} className="mt-3 rounded bg-[#D95333] px-5 py-2.5 text-sm font-bold disabled:opacity-40">MAINKAN LAGA MUSIM</button><p className="mt-3 text-xs text-[#D9A77C]">Musim berisi enam laga. Poin: menang 3, seri 1, kalah 0. Jadwal kandang dan tandang bergantian; statistik dihitung dari sisi tim karier.</p>{data.career.seasonHistory.length>0&&<div className="mt-4"><p className="text-xs uppercase tracking-wider text-[#D98A57]">Riwayat musim</p>{data.career.seasonHistory.map(s=><p key={s.season} className="mt-1 text-xs">Musim {s.season}: {s.points} poin · {s.wins}M {s.draws}S {s.losses}K</p>)}</div>}<button onClick={()=>setData(d=>({...d,career:null}))} className="mt-3 border border-[#725044] px-3 py-2 text-xs">RESET KARIER</button></div>:<div className="mt-4 grid max-w-xl gap-3 sm:grid-cols-2"><label className="text-xs">Nama tim<input value={teamName} onChange={e=>setTeamName(e.target.value)} className="mt-1 w-full rounded bg-[#29231D] p-2 text-sm"/></label><label className="text-xs">Asal kampung<select value={village} onChange={e=>setVillage(e.target.value)} className="mt-1 w-full rounded bg-[#29231D] p-2 text-sm">{clubs.map(c=><option key={c}>Kampung {c.replace('PS ','').replace('Putra ','')}</option>)}</select></label><button onClick={createCareer} className="rounded bg-[#D95333] px-5 py-2.5 text-sm font-bold sm:col-span-2">MULAI KARIER</button></div>}</>}
  {mode==='derby'&&<><h2 className="text-2xl font-bold">Derby Kampung</h2><p className="mt-1 text-sm text-[#B9AEA1]">Pilih dua tim yang akan bertemu.</p><div className="mt-4 grid max-w-2xl gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end"><label className="text-xs">Tuan rumah<select value={home} onChange={e=>setHome(e.target.value)} className="mt-1 w-full rounded bg-[#29231D] p-3">{clubs.filter(c=>c!==away).map(c=><option key={c}>{c}</option>)}</select></label><b className="text-center text-xl text-[#D95333]">VS</b><label className="text-xs">Tim tamu<select value={away} onChange={e=>setAway(e.target.value)} className="mt-1 w-full rounded bg-[#29231D] p-3">{clubs.filter(c=>c!==home).map(c=><option key={c}>{c}</option>)}</select></label></div><p className="mt-4 rounded border border-[#514335] p-4 font-bold">{home} <span className="text-[#D95333]">vs</span> {away}</p><button onClick={()=>onOpenArena([home,away])} className="mt-3 rounded bg-[#D95333] px-5 py-2.5 text-sm font-bold">MULAI DERBY</button><p className="mt-2 text-xs text-[#D9A77C]">Pilihan rival sudah tersedia; identitas derby dan statistik rivalitas perlu diteruskan ke konfigurasi pertandingan.</p></>}
  {mode==='training'&&<><h2 className="text-2xl font-bold">Latihan di Lapangan 3D</h2><p className="mt-1 text-sm text-[#B9AEA1]">Pilih tantangan, lalu gunakan kontrol permainan yang sama seperti pertandingan.</p><div className="mt-5 grid gap-3 sm:grid-cols-3">{([{id:'passing',name:'Operan',desc:'Selesaikan 5 operan dengan mencari rekan setim.'},{id:'shooting',name:'Tendangan',desc:'Lakukan 3 tembakan ke arah gawang.'},{id:'dribbling',name:'Menggiring Bola',desc:'Bawa bola sambil bergerak sejauh 10 meter.'}] as const).map(d=><article key={d.id} className={'rounded border p-4 '+(activeTraining===d.id?'border-[#D95333] bg-[#2B1C17]':'border-[#514335] bg-[#211C17]')}><b>{d.name}</b><p className="mt-1 text-xs text-[#A89F94]">{d.desc}</p><p className="mt-3 text-xs text-[#D9A77C]">Sesi selesai: {data.sessions[d.id]}</p><button onClick={()=>setActiveTraining(d.id)} className="mt-3 w-full border border-[#725044] px-3 py-2 text-xs font-bold">{activeTraining===d.id?'DIPILIH':'PILIH LATIHAN'}</button></article>)}</div><button onClick={()=>onOpenArena([`LATIHAN ${activeTraining.toUpperCase()}`,'TARGET LATIHAN'],activeTraining)} className="mt-5 rounded bg-[#D95333] px-6 py-3 text-sm font-black">MULAI LATIHAN 3D</button><div className="mt-4 rounded border border-[#514335] bg-[#211C17] p-3"><p className="text-xs font-bold uppercase tracking-wider text-[#D98A57]">Hasil latihan terakhir</p>{data.trainingResults?.[0]?<><p className={'mt-1 text-sm font-bold '+(data.trainingResults[0].passed?'text-[#8FE0B9]':'text-[#F2C14E]')}>{data.trainingResults[0].passed?'TARGET TERCAPAI':'TARGET BELUM TERCAPAI'} · {data.trainingResults[0].drill==='passing'?'Operan':data.trainingResults[0].drill==='shooting'?'Tendangan':'Menggiring bola'}</p><p className="mt-1 text-xs text-[#B9AEA1]">Hasil: {data.trainingResults[0].value.toFixed(data.trainingResults[0].drill==='dribbling'?1:0)} / {data.trainingResults[0].drill==='passing'?5:data.trainingResults[0].drill==='shooting'?3:10}{data.trainingResults[0].drill==='dribbling'?' m':''}</p></>:<p className="mt-1 text-xs text-[#A89F94]">Belum ada sesi selesai. Hasil akan dinilai saat peluit akhir.</p>}</div><p className="mt-3 text-xs text-[#D9A77C]">Target dinilai otomatis saat pertandingan berakhir. Sesi yang belum mencapai target tetap tersimpan sebagai percobaan.</p></>}
  </div>{message&&<p role="status" className="mt-4 rounded border border-[#6D523D] bg-[#241C15] p-3 text-sm text-[#E8C19A]">{message}</p>}
 </div></section>;
}
