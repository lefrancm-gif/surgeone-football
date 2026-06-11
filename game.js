/* =====================================================================
   SURGEONE FOOTBALL — Surgitec Robotics
   Jeu de football arcade 4v4 · robots SurgeOne · charte Surgitec
   ===================================================================== */
'use strict';

/* ----------------------------------------------------------------------
   PALETTE (charte Surgitec)
---------------------------------------------------------------------- */
const COL = {
  navy900:'#0B0F1C', navy800:'#12172A', navy700:'#1A2138', navy600:'#232C49',
  amber:'#F5A623', amberSoft:'#FAC65A', green:'#2ED8A0', white:'#FFFFFF',
  ice:'#E8F1FC', muted:'#8C9BBC',
};

/* ----------------------------------------------------------------------
   LANGUE DU COMMENTAIRE (FR / EN / BR)
---------------------------------------------------------------------- */
const PHRASES = {
  fr:{ label:'FR', voice:'fr',    goal:['Goal !','Goal! Goal!'],         save:'Arrêt !',    miss:'À côté !',  penalties:'Séance de tirs au but' },
  en:{ label:'EN', voice:'en',    goal:['Goal!','Goal! Goal!'],          save:'Saved!',     miss:'Missed!',   penalties:'Penalty shootout' },
  br:{ label:'BR', voice:'pt-BR', goal:['Goooool!','Gol! Gol! Gol!'],     save:'Defendeu!',  miss:'Perdeu!',   penalties:'Disputa de pênaltis' },
};
let SO_LANG = (()=>{ try{ return localStorage.getItem('so_lang')||'fr'; }catch(e){ return 'fr'; } })();
function setLang(l){ if(!PHRASES[l])return; SO_LANG=l; try{localStorage.setItem('so_lang',l);}catch(e){}
  document.querySelectorAll('#lang-seg button').forEach(b=>b.classList.toggle('on',b.dataset.v===l)); }

/* ----------------------------------------------------------------------
   VOLUMES (0..1, persistés) — effets sonores & commentaire vocal
---------------------------------------------------------------------- */
let SFX_VOL   = (()=>{ try{ const v=localStorage.getItem('so_sfx');   return v==null?0.8:+v; }catch(e){ return 0.8; } })();
let VOICE_VOL = (()=>{ try{ const v=localStorage.getItem('so_voice'); return v==null?1.0:+v; }catch(e){ return 1.0; } })();
let MUSIC_VOL = (()=>{ try{ const v=localStorage.getItem('so_music'); return v==null?0.35:+v; }catch(e){ return 0.35; } })();
let MUSIC_INTENSITY = 0;   // 0..1 : monte lors des occasions de but (musique plus épique)
let MUSIC_TRACK = (()=>{ try{ return localStorage.getItem('so_track')||'auto'; }catch(e){ return 'auto'; } })();
let AUTO_TRACK = 'epic';   // thème résolu selon le mode (option « Auto »)
function autoThemeFor(mode){ return ({exhibition:'groove', championship:'epic', cup:'drums', online:'electro'})[mode] || 'epic'; }
function setMusicTrack(t){ MUSIC_TRACK=t; try{localStorage.setItem('so_track',t);}catch(e){} if(typeof audio!=='undefined')audio.changeTrack(); }
function setSfxVol(v){   SFX_VOL=Math.max(0,Math.min(1,v));   try{localStorage.setItem('so_sfx',SFX_VOL);}catch(e){} if(typeof audio!=='undefined')audio.updateCrowd(); }
function setVoiceVol(v){ VOICE_VOL=Math.max(0,Math.min(1,v)); try{localStorage.setItem('so_voice',VOICE_VOL);}catch(e){} }
function setMusicVol(v){ MUSIC_VOL=Math.max(0,Math.min(1,v)); try{localStorage.setItem('so_music',MUSIC_VOL);}catch(e){} }

/* ----------------------------------------------------------------------
   VILLES / ÉQUIPES
---------------------------------------------------------------------- */
const CITIES = {
  montpellier:{ id:'montpellier', name:'Montpellier', short:'MTP', color:'#F26B21', color2:'#FFB27A', bonus:'Accélération' },
  amiens:     { id:'amiens',      name:'Amiens',      short:'AMI', color:'#2F80ED', color2:'#8FC0FF', bonus:'Précision de passe' },
  paris:      { id:'paris',       name:'Paris',       short:'PAR', color:'#C0143C', color2:'#FF7090', bonus:'Puissance de tir' },
};
const CITY_LIST = Object.values(CITIES);

/* ----------------------------------------------------------------------
   MODÈLES DE ROBOTS SURGEONE (roster)
   stats 1..10 : speed, power, control, defense
---------------------------------------------------------------------- */
const MODELS = [
  { id:'lame9',    name:'SurgeOne Lame-9',   role:'Attaquant',  speed:8, power:9, control:6, defense:3, special:'striker' },
  { id:'vector',   name:'SurgeOne Vector',   role:'Meneur',     speed:7, power:6, control:9, defense:4, special:'playmaker' },
  { id:'bastion',  name:'SurgeOne Bastion',  role:'Défenseur',  speed:5, power:7, control:6, defense:9, special:'defender' },
  { id:'dash',     name:'SurgeOne Dash',     role:'Ailier',     speed:10,power:5, control:7, defense:4, special:'sprinter' },
  { id:'custos',   name:'SurgeOne Custos',   role:'Gardien',    speed:6, power:8, control:7, defense:8, special:'keeper' },
  { id:'axe7',     name:'SurgeOne Axe-7',    role:'Pivot',      speed:6, power:8, control:7, defense:6, special:'pivot' },
  { id:'sentinel', name:'SurgeOne Sentinel', role:'Sweeper',    speed:7, power:6, control:7, defense:8, special:'defender' },
  { id:'equilibre',name:'SurgeOne Équilibre',role:'Polyvalent', speed:7, power:7, control:7, defense:7, special:'allround' },
];
const modelById = id => MODELS.find(m=>m.id===id);

/* effectif officiel de chaque ville (5 robots : 4 de champ + gardien en dernier) */
const SQUAD_SIZE = 5;
const CITY_SQUADS = {
  montpellier:['dash','lame9','vector','equilibre','custos'],
  amiens:     ['vector','dash','equilibre','sentinel','custos'],
  paris:      ['lame9','axe7','bastion','sentinel','custos'],
};

const SPECIAL_LABELS = {
  striker:'Tir Laser', playmaker:'Passe Chirurgicale', defender:'Champ Stérile',
  sprinter:'Dash Opératoire', keeper:'Bras Télescopique', pivot:'Frappe Pivot',
  allround:'Surcharge',
};

/* ----------------------------------------------------------------------
   NAVIGATION ÉCRANS
---------------------------------------------------------------------- */
const screens = {};
document.querySelectorAll('.screen').forEach(s=>screens[s.id.replace('screen-','')]=s);
function show(name){
  Object.values(screens).forEach(s=>s.classList.remove('active'));
  screens[name].classList.add('active');
}
document.querySelectorAll('[data-goto]').forEach(b=>{
  b.addEventListener('click',()=>{ const t=b.dataset.goto; if(t==='menu'){stopMatch(); if(typeof netLeave==='function')netLeave();} buildScreen(t); show(t); audio.resume(); });
});

function buildScreen(name){
  if(name==='exhibition') buildExhibition();
  if(name==='championship') buildChampionship();
  if(name==='cup') buildCup();
  if(name==='online') buildOnline();
}

/* =====================================================================
   AUDIO (WebAudio léger)
   ===================================================================== */
const audio = (()=>{
  let ctx=null;
  function ensure(){ if(!ctx){ try{ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){} } return ctx; }
  function resume(){ const c=ensure(); if(c&&c.state==='suspended') c.resume(); }
  function tone(freq,dur,type='sine',vol=.18,slideTo){
    if(SFX_VOL<=0) return;
    const c=ensure(); if(!c) return;
    const o=c.createOscillator(),g=c.createGain();
    o.type=type; o.frequency.value=freq;
    if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo,c.currentTime+dur);
    g.gain.value=vol*SFX_VOL; g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime+dur);
  }
  function noise(dur,vol=.2){
    if(SFX_VOL<=0) return;
    const c=ensure(); if(!c) return;
    const buf=c.createBuffer(1,c.sampleRate*dur,c.sampleRate); const d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length);
    const s=c.createBufferSource(); s.buffer=buf; const g=c.createGain(); g.gain.value=vol*SFX_VOL;
    s.connect(g).connect(c.destination); s.start();
  }
  // ---- ambiance foule (boucle filtrée) ----
  let crowdSrc=null, crowdGain=null;
  function startCrowd(){
    const c=ensure(); if(!c||crowdSrc) return;
    const buf=c.createBuffer(1,c.sampleRate*2.5,c.sampleRate); const d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(0.6+0.4*Math.sin(i*0.0009));
    const s=c.createBufferSource(); s.buffer=buf; s.loop=true;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=780; lp.Q.value=0.6;
    const g=c.createGain(); g.gain.value=0.07*SFX_VOL;
    s.connect(lp).connect(g).connect(c.destination); s.start();
    crowdSrc=s; crowdGain=g;
  }
  function updateCrowd(){ if(crowdGain) crowdGain.gain.value=0.07*SFX_VOL; }
  function stopCrowd(){ if(crowdSrc){ try{crowdSrc.stop();}catch(e){} crowdSrc=null; crowdGain=null; } }
  function crowdCheer(){ const c=ensure(); if(!c||!crowdGain)return;
    const t0=c.currentTime; crowdGain.gain.cancelScheduledValues(t0);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value,t0);
    crowdGain.gain.linearRampToValueAtTime(0.26*SFX_VOL,t0+0.2);
    crowdGain.gain.linearRampToValueAtTime(0.07*SFX_VOL,t0+2.6); }
  // ---- musique de fond ÉPIQUE (thème héroïque type sport-anime) ----
  const NT={C2:65.41,D2:73.42,E2:82.41,F2:87.31,G2:98,A2:110,B2:123.47,
    C3:130.81,D3:146.83,E3:164.81,F3:174.61,G3:196,A3:220,B3:246.94,
    C4:261.63,D4:293.66,E4:329.63,F4:349.23,G4:392,A4:440,B4:493.88,
    C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99,A5:880,B5:987.77,C6:1046.5};
  // ==== plusieurs variantes (thèmes) de musique ====
  const TRACKS={
    epic:{ tempo:215, lead:'sawtooth', shimmer:true,
      LEAD:['G4','-','C5','-','E5','-','G5','E5','D5','-','C5','-','E5','-','-','-','F5','-','E5','D5','C5','-','D5','E5','G5','-','C6','-','B5','G5','-','-'],
      HARM:['E4','-','G4','-','C5','-','E5','C5','B4','-','G4','-','C5','-','-','-','D5','-','C5','B4','G4','-','B4','C5','E5','-','G5','-','G5','E5','-','-'],
      BASS:['C3','-','C3','-','A2','-','A2','-','F2','-','F2','-','G2','-','G2','-','F2','-','F2','-','C3','-','C3','-','G2','-','G2','-','C3','-','C3','-'],
      PAD:['C3','C3','C3','C3','A2','A2','A2','A2','F2','F2','F2','F2','G2','G2','G2','G2','F2','F2','F2','F2','C3','C3','C3','C3','G2','G2','G2','G2','C3','C3','C3','C3'] },
    retro:{ tempo:165, lead:'square', shimmer:false,
      LEAD:['C5','E5','G5','E5','C5','E5','G5','C6','B5','G5','E5','G5','-','G5','-','-','A5','F5','A5','C6','G5','E5','C5','D5','E5','G5','E5','C5','G4','-','-','-'],
      HARM:['E4','G4','C5','G4','E4','G4','C5','E5','G5','E5','C5','E5','-','E5','-','-','F4','A4','F5','A5','E5','C5','G4','B4','C5','E5','C5','G4','E4','-','-','-'],
      BASS:['C3','-','C3','-','G2','-','G2','-','A2','-','A2','-','F2','-','F2','-','F2','-','F2','-','C3','-','C3','-','G2','-','G2','-','C3','-','-','-'],
      PAD:['C3','C3','C3','C3','G2','G2','G2','G2','A2','A2','A2','A2','F2','F2','F2','F2','F2','F2','F2','F2','C3','C3','C3','C3','G2','G2','G2','G2','C3','C3','C3','C3'] },
    groove:{ tempo:200, lead:'triangle', shimmer:false,
      LEAD:['A4','-','C5','-','D5','E5','-','D5','C5','-','A4','-','-','G4','A4','-','A4','-','C5','D5','E5','-','G5','E5','D5','-','C5','A4','-','-','-','-'],
      HARM:['E4','-','A4','-','B4','C5','-','B4','A4','-','E4','-','-','D4','E4','-','E4','-','A4','B4','C5','-','E5','C5','B4','-','A4','E4','-','-','-','-'],
      BASS:['A2','A2','-','E2','-','A2','-','E2','F2','F2','-','C3','-','F2','-','C3','G2','G2','-','D3','-','G2','-','D3','A2','A2','-','E2','-','A2','-','-'],
      PAD:['A2','A2','A2','A2','A2','A2','A2','A2','F2','F2','F2','F2','F2','F2','F2','F2','G2','G2','G2','G2','G2','G2','G2','G2','A2','A2','A2','A2','A2','A2','A2','A2'] },
    // tambours de stade : percussion taiko + cuivres espacés (épique)
    drums:{ tempo:225, lead:'sawtooth', shimmer:false,
      DRUMS:['K','-','-','k','S','-','k','-','K','-','k','-','S','-','k','k','K','-','-','k','S','-','k','-','K','k','K','k','S','k','S','k'],
      LEAD:['C4','-','-','-','-','-','G4','-','C4','-','-','-','-','-','E4','-','F4','-','-','-','-','-','G4','-','C5','-','-','-','-','-','G4','-'],
      HARM:['G3','-','-','-','-','-','-','-','G3','-','-','-','-','-','-','-','A3','-','-','-','-','-','-','-','G3','-','-','-','-','-','-','-'],
      BASS:['C2','-','-','-','G2','-','-','-','C2','-','-','-','F2','-','-','-','C2','-','-','-','G2','-','-','-','C2','-','-','-','F2','-','G2','-'],
      PAD:['C2','C2','C2','C2','G2','G2','G2','G2','C2','C2','C2','C2','F2','F2','F2','F2','C2','C2','C2','C2','G2','G2','G2','G2','C2','C2','C2','C2','F2','F2','G2','G2'] },
    // électro : four-on-the-floor + arpège brillant
    electro:{ tempo:150, lead:'square', shimmer:true,
      DRUMS:['K','-','H','-','K','S','H','-','K','-','H','-','K','S','H','-','K','-','H','-','K','S','H','-','K','-','H','-','K','S','H','-'],
      LEAD:['A4','C5','E5','A5','-','E5','C5','E5','F4','A4','C5','F5','-','C5','A4','C5','G4','B4','D5','G5','-','D5','B4','D5','A4','C5','E5','A5','-','G5','E5','C5'],
      HARM:['E4','-','A4','-','C5','-','E5','-','C4','-','F4','-','A4','-','C5','-','D4','-','G4','-','B4','-','D5','-','E4','-','A4','-','C5','-','E5','-'],
      BASS:['A2','A2','A2','A2','A2','A2','A2','A2','F2','F2','F2','F2','F2','F2','F2','F2','G2','G2','G2','G2','G2','G2','G2','G2','A2','A2','E2','E2','A2','A2','A2','A2'],
      PAD:['A2','A2','A2','A2','A2','A2','A2','A2','F2','F2','F2','F2','F2','F2','F2','F2','G2','G2','G2','G2','G2','G2','G2','G2','A2','A2','A2','A2','A2','A2','A2','A2'] },
    // chill lo-fi : doux et posé
    chill:{ tempo:290, lead:'triangle', shimmer:false,
      DRUMS:['k','-','-','H','-','-','k','-','k','-','-','H','-','H','-','-','k','-','-','H','-','-','k','-','k','-','H','-','-','H','-','-'],
      LEAD:['E5','-','-','D5','-','C5','-','-','D5','-','-','-','C5','-','A4','-','C5','-','-','B4','-','A4','-','-','G4','-','-','-','A4','-','-','-'],
      HARM:['C5','-','-','A4','-','G4','-','-','A4','-','-','-','G4','-','E4','-','G4','-','-','F4','-','E4','-','-','D4','-','-','-','E4','-','-','-'],
      BASS:['A2','-','-','-','F2','-','-','-','C3','-','-','-','G2','-','-','-','A2','-','-','-','F2','-','-','-','C3','-','-','-','E2','-','-','-'],
      PAD:['A2','A2','A2','A2','F2','F2','F2','F2','C3','C3','C3','C3','G2','G2','G2','G2','A2','A2','A2','A2','F2','F2','F2','F2','C3','C3','C3','C3','E2','E2','E2','E2'] },
  };
  let curT=TRACKS.epic;
  function pickTrack(){
    if(MUSIC_TRACK==='rnd'){ const k=['epic','retro','groove','drums','electro','chill']; curT=TRACKS[k[(Math.random()*k.length)|0]]; }
    else if(MUSIC_TRACK==='auto'){ curT=TRACKS[AUTO_TRACK]||TRACKS.epic; }   // selon le mode
    else curT=TRACKS[MUSIC_TRACK]||TRACKS.epic; }
  // ---- batterie ----
  function musicKick(vol){ const c=ensure(); if(!c||MUSIC_VOL<=0)return; const o=c.createOscillator(),g=c.createGain();
    o.type='sine'; o.frequency.setValueAtTime(150,c.currentTime); o.frequency.exponentialRampToValueAtTime(45,c.currentTime+0.12);
    g.gain.setValueAtTime(vol*MUSIC_VOL,c.currentTime); g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+0.2);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime+0.22); }
  function musicNz(dur,vol,hp){ const c=ensure(); if(!c||MUSIC_VOL<=0)return; const n=Math.floor(c.sampleRate*dur),buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n); const s=c.createBufferSource(); s.buffer=buf; const g=c.createGain(); g.gain.value=vol*MUSIC_VOL; let node=s;
    if(hp){ const f=c.createBiquadFilter(); f.type='highpass'; f.frequency.value=hp; node.connect(f); node=f; }
    node.connect(g).connect(c.destination); s.start(); }
  function musicDrum(ch){ if(ch==='K')musicKick(0.55); else if(ch==='k')musicKick(0.32); else if(ch==='S')musicNz(0.13,0.22,1200); else if(ch==='H')musicNz(0.03,0.1,6500); }
  let musicOn=false, musicTimer=null, musicStep=0, padOsc=null, padGain=null;
  function musicTone(f,dur,type,vol,attack){ if(MUSIC_VOL<=0||!f)return; const c=ensure(); if(!c)return;
    const o=c.createOscillator(),g=c.createGain(); o.type=type; o.frequency.value=f;
    const t0=c.currentTime, v=vol*MUSIC_VOL;
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(v,t0+(attack||0.03));
    g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(t0+dur); }
  function musicLead(f,dur,vol,type){ if(MUSIC_VOL<=0||!f)return; const c=ensure(); if(!c)return;
    const o=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();
    o.type=type||'sawtooth'; o.frequency.value=f; lp.type='lowpass'; lp.frequency.value=1200+1800*MUSIC_INTENSITY; lp.Q.value=0.6;
    const t0=c.currentTime, v=vol*MUSIC_VOL*(0.65+0.6*MUSIC_INTENSITY);
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(v,t0+0.04); g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
    o.connect(lp).connect(g).connect(c.destination); o.start(); o.stop(t0+dur); }
  function startPad(){ const c=ensure(); if(!c||padOsc)return;
    padOsc=c.createOscillator(); padOsc.type='sawtooth'; padOsc.frequency.value=NT.C2;
    padGain=c.createGain(); padGain.gain.value=0; const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=520;
    padOsc.connect(lp).connect(padGain).connect(c.destination); padOsc.start(); }
  function musicTick(){ if(!musicOn)return; const T=curT, i=musicStep%T.LEAD.length;
    const m=T.LEAD[i]; if(m&&m!=='-'){ musicLead(NT[m],0.5,0.05,T.lead); if(T.shimmer) musicTone(NT[m]*2,0.4,'triangle',0.02*(0.5+MUSIC_INTENSITY),0.04); }
    const h=T.HARM[i]; if(h&&h!=='-') musicLead(NT[h],0.45,0.03,T.lead);
    const b=T.BASS[i]; if(b&&b!=='-') musicTone(NT[b],0.5, T.lead==='square'?'sawtooth':'sine',0.07,0.03);
    if(T.DRUMS){ const dch=T.DRUMS[i%T.DRUMS.length]; if(dch&&dch!=='-') musicDrum(dch); }   // percussions
    else if(i%8===0) musicTone(NT[T.BASS[i]&&T.BASS[i]!=='-'?T.BASS[i]:'C3'],0.2,'square',0.05*(0.6+MUSIC_INTENSITY),0.01);
    if(padOsc&&padGain){ const c=ensure(); padOsc.frequency.linearRampToValueAtTime(NT[T.PAD[i]],c.currentTime+0.3);
      padGain.gain.linearRampToValueAtTime((0.018+0.02*MUSIC_INTENSITY)*MUSIC_VOL,c.currentTime+0.3); }
    musicStep++; musicTimer=setTimeout(musicTick,T.tempo); }
  function startMusic(){ if(musicOn)return; pickTrack(); musicOn=true; musicStep=0; startPad(); musicTick(); }
  function stopMusic(){ musicOn=false; if(musicTimer){clearTimeout(musicTimer);musicTimer=null;}
    if(padGain){ const c=ensure(); if(c)padGain.gain.linearRampToValueAtTime(0.0001,c.currentTime+0.3); }
    if(padOsc){ try{padOsc.stop(ensure().currentTime+0.4);}catch(e){} padOsc=null; padGain=null; } }
  function changeTrack(){ pickTrack(); musicStep=0; }   // applique le thème immédiatement
  return {
    resume, startCrowd, stopCrowd, updateCrowd, crowdCheer, startMusic, stopMusic, changeTrack,
    kick(){ noise(.08,.25); tone(180,.1,'square',.12,90); },
    pass(){ tone(420,.09,'triangle',.12); },
    tackle(){ noise(.12,.22); },
    whistle(){ tone(2100,.18,'sine',.14,2400); setTimeout(()=>tone(2200,.14,'sine',.12),120); },
    goal(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.4,'sawtooth',.14),i*90)); },
    special(){ tone(300,.3,'sawtooth',.16,1200); },
    slowmo(){ tone(680,.7,'sine',.13,150); },   // pitch descendant = effet ralenti
    whistleEnd(){ tone(2000,.5,'sine',.13,1600); },
    // synthèse vocale générique (langue choisie)
    say(text,voiceCode,rate,pitch){
      try{
        if(VOICE_VOL<=0) return;
        const synth=window.speechSynthesis; if(!synth) return;
        const u=new SpeechSynthesisUtterance(text);
        const vs=synth.getVoices();
        const re=new RegExp('^'+(voiceCode||'fr').replace('-','[-_]?'),'i');
        const v=vs.find(x=>re.test(x.lang));
        if(v)u.voice=v; u.lang=v?v.lang:(voiceCode||'fr');
        u.rate=rate||1; u.pitch=pitch||1.3; u.volume=VOICE_VOL;
        synth.speak(u);
      }catch(e){}
    },
    // commentaire de but dans la langue choisie
    shout(){
      const p=PHRASES[SO_LANG]||PHRASES.fr;
      try{ window.speechSynthesis&&window.speechSynthesis.cancel(); }catch(e){}
      this.say(p.goal[0], p.voice, 0.7, 1.5);
      setTimeout(()=>audio.say(p.goal[1], p.voice, 1.12, 1.6), 950);
    },
    impact(){ noise(.05,.4); tone(120,.12,'square',.18,60); },  // frappe sèche
    ui(){ tone(660,.05,'sine',.08); },
  };
})();

/* =====================================================================
   ÉLÉMENTS UI HELPERS
   ===================================================================== */
function emblem(team){
  const e=document.createElement('div'); e.className='team-emblem';
  e.style.background=`linear-gradient(150deg,${team.color},${team.color2})`;
  e.textContent=team.short?team.short[0]:team.name[0];
  return e;
}
function teamCard(team,onClick,big){
  const c=document.createElement('div'); c.className='team-card';
  const em=emblem(team);
  const meta=document.createElement('div'); meta.className='team-meta';
  meta.innerHTML=`<b>${team.name}</b><small>${team.bonus||'Club personnalisé'}</small>`;
  c.append(em,meta);
  c.addEventListener('click',()=>{audio.ui();onClick(c);});
  return c;
}

/* mini-thumb robot pour les listes */
function robotThumb(model,color){
  const c=document.createElement('canvas'); c.width=48;c.height=48; c.className='robot-thumb';
  const g=c.getContext('2d');
  drawRobotIcon(g,24,28,15,color||COL.green,model);
  return c;
}

/* =====================================================================
   MATCH AMICAL — SETUP
   ===================================================================== */
let exSel={ a:'montpellier', b:'amiens', humans:1, duration:120, diff:1 };
function buildExhibition(){
  const A=document.getElementById('ex-team-a'), B=document.getElementById('ex-team-b');
  A.innerHTML='';B.innerHTML='';
  CITY_LIST.forEach(t=>{
    const ca=teamCard(t,()=>{exSel.a=t.id;markSel(A,ca);if(exSel.b===t.id){/*ok*/}});
    if(t.id===exSel.a)ca.classList.add('sel'); A.appendChild(ca);
    const cb=teamCard(t,()=>{exSel.b=t.id;markSel(B,cb);});
    if(t.id===exSel.b)cb.classList.add('sel'); B.appendChild(cb);
  });
  wireSeg('ex-humans',v=>exSel.humans=+v,exSel.humans);
  wireSeg('ex-duration',v=>exSel.duration=+v,exSel.duration);
  wireSeg('ex-diff',v=>exSel.diff=+v,exSel.diff);
}
function markSel(box,card){[...box.children].forEach(c=>c.classList.remove('sel'));card.classList.add('sel');}
function wireSeg(id,cb,cur){
  const seg=document.getElementById(id);
  [...seg.children].forEach(btn=>{
    btn.classList.toggle('on',+btn.dataset.v===cur);
    btn.onclick=()=>{[...seg.children].forEach(b=>b.classList.remove('on'));btn.classList.add('on');cb(btn.dataset.v);audio.ui();};
  });
}
document.getElementById('ex-start').onclick=()=>{
  if(exSel.a===exSel.b){ alert('Choisis deux villes différentes.'); return; }
  startMatch({
    teamA:cityTeam(exSel.a), teamB:cityTeam(exSel.b),
    humans:exSel.humans, halfLen:exSel.duration, diff:exSel.diff,
    context:{mode:'exhibition'},
  });
};

/* construit un objet équipe jouable depuis une ville */
function cityTeam(id){
  const c=CITIES[id];
  return { id, name:c.name, short:c.short, color:c.color, color2:c.color2, bonus:c.bonus,
           squad:CITY_SQUADS[id].map(modelById) };
}

/* =====================================================================
   CHAMPIONNAT — création d'équipe + saison
   ===================================================================== */
const CLUB_COLORS=['#2ED8A0','#F5A623','#9B5DE5','#00BBF9','#F15BB5','#FEE440','#E63946','#43AA8B'];
let champClub={ name:'SurgeOne United', color:CLUB_COLORS[0], squad:[] };
function buildChampionship(){
  champClub.squad=[];
  document.getElementById('champ-name').value=champClub.name;
  // couleurs
  const cr=document.getElementById('champ-colors'); cr.innerHTML='';
  CLUB_COLORS.forEach(col=>{
    const s=document.createElement('div'); s.className='color-swatch'; s.style.background=col;
    if(col===champClub.color)s.classList.add('sel');
    s.onclick=()=>{champClub.color=col;[...cr.children].forEach(x=>x.classList.remove('sel'));s.classList.add('sel');refreshChampRoster();audio.ui();};
    cr.appendChild(s);
  });
  refreshChampRoster();
  document.getElementById('champ-name').oninput=e=>champClub.name=e.target.value||'Club';
  document.getElementById('champ-start').onclick=startSeason;
}
function refreshChampRoster(){
  const roster=document.getElementById('champ-roster'); roster.innerHTML='';
  MODELS.forEach(m=>{
    const card=document.createElement('div'); card.className='robot-card';
    if(champClub.squad.includes(m.id))card.classList.add('sel');
    card.appendChild(robotThumb(m,champClub.color));
    const info=document.createElement('div'); info.className='robot-info';
    info.innerHTML=`<b>${m.name.replace('SurgeOne ','')}</b><small>${m.role} · ${SPECIAL_LABELS[m.special]}</small>`+statBars(m);
    card.appendChild(info);
    card.onclick=()=>{
      const i=champClub.squad.indexOf(m.id);
      if(i>=0)champClub.squad.splice(i,1);
      else if(champClub.squad.length<SQUAD_SIZE)champClub.squad.push(m.id);
      else return;
      audio.ui(); refreshChampRoster(); refreshChampSquad();
    };
    roster.appendChild(card);
  });
  refreshChampSquad();
}
function statBars(m){
  const bar=(v)=>`<div class="sbar"><i style="width:${v*10}%"></i></div>`;
  return `<div class="stat-bars" title="VIT/PUI/CTRL/DEF">${bar(m.speed)}${bar(m.power)}${bar(m.control)}${bar(m.defense)}</div>`;
}
function refreshChampSquad(){
  const box=document.getElementById('champ-squad'); box.innerHTML='';
  document.getElementById('champ-count').textContent=champClub.squad.length;
  for(let i=0;i<SQUAD_SIZE;i++){
    const slot=document.createElement('div'); slot.className='slot';
    const id=champClub.squad[i];
    if(id){ const m=modelById(id); slot.classList.add('filled');
      slot.appendChild(robotThumb(m,champClub.color));
      const sp=document.createElement('span'); sp.style.marginLeft='8px';
      sp.innerHTML=`<b>${m.name.replace('SurgeOne ','')}</b><br><small style="color:var(--muted)">${m.role}</small>`;
      slot.appendChild(sp);
      slot.onclick=()=>{champClub.squad.splice(i,1);audio.ui();refreshChampRoster();};
    } else slot.textContent='Emplacement '+(i+1);
    box.appendChild(slot);
  }
  document.getElementById('champ-start').disabled=champClub.squad.length!==SQUAD_SIZE;
}
function customTeam(){
  return { id:'me', name:champClub.name, short:champClub.name.slice(0,3).toUpperCase(),
           color:champClub.color, color2:'#ffffff',
           squad:champClub.squad.map(modelById), isMe:true };
}

/* =====================================================================
   COUPE — sélection ville
   ===================================================================== */
let cupPick=null;
function buildCup(){
  cupPick=null;
  const box=document.getElementById('cup-teams'); box.innerHTML='';
  CITY_LIST.forEach(t=>{
    const c=teamCard(t,()=>{cupPick=t.id;markSel(box,c);document.getElementById('cup-start').disabled=false;},true);
    box.appendChild(c);
  });
  document.getElementById('cup-bracket').innerHTML='<p class="hint">3 villes · mini-tournoi toutes-rondes · le meilleur soulève la coupe.</p>';
  document.getElementById('cup-start').disabled=true;
  document.getElementById('cup-start').onclick=()=>{ if(cupPick) startCup(cupPick); };
}

/* =====================================================================
   GESTION TOURNOI / SAISON
   ===================================================================== */
let season=null; // {teams:[], fixtures:[], idx, mode, myId}
function roundRobin(ids){ // simple toutes-rondes (1 fois)
  const fx=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)fx.push([ids[i],ids[j]]);
  return fx;
}
function startSeason(){
  const me=customTeam();
  const teams={ me, ...Object.fromEntries(CITY_LIST.map(c=>[c.id,cityTeam(c.id)])) };
  const ids=Object.keys(teams);
  season={ mode:'championship', title:'Championnat SurgeOne', teams,
           table:Object.fromEntries(ids.map(id=>[id,{P:0,G:0,N:0,Pe:0,bp:0,bc:0,pts:0}])),
           fixtures:shuffle(roundRobin(ids)), idx:0, myId:'me' };
  showTable();
}
function startCup(cityId){
  const teams=Object.fromEntries(CITY_LIST.map(c=>[c.id,cityTeam(c.id)]));
  const ids=Object.keys(teams);
  season={ mode:'cup', title:'Coupe des Villes', teams,
           table:Object.fromEntries(ids.map(id=>[id,{P:0,G:0,N:0,Pe:0,bp:0,bc:0,pts:0}])),
           fixtures:roundRobin(ids), idx:0, myId:cityId };
  showTable();
}
function shuffle(a){ for(let i=a.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]];} return a; }

function showTable(){
  show('table');
  document.getElementById('table-title').textContent=season.title;
  renderStandings();
  renderFixtures();
  const next=nextMyFixture();
  const btn=document.getElementById('table-next');
  if(season.idx>=season.fixtures.length){
    // tournoi fini
    const champ=standingsSorted()[0];
    btn.textContent='Terminer';
    btn.onclick=()=>{ show('menu'); };
    document.getElementById('table-title').textContent=
      (champ.id===season.myId?'🏆 Tu remportes ':'Vainqueur : ')+season.teams[champ.id].name+' !';
  } else {
    btn.textContent= next!=null ? 'Jouer mon match' : 'Simuler la journée';
    btn.onclick=playOrSim;
  }
}
function standingsSorted(){
  return Object.keys(season.table).map(id=>({id,...season.table[id]}))
    .sort((a,b)=>b.pts-a.pts||(b.bp-b.bc)-(a.bp-a.bc)||b.bp-a.bp);
}
function renderStandings(){
  const box=document.getElementById('table-body'); box.innerHTML='';
  document.getElementById('bracket-body').innerHTML='';
  const head=document.createElement('div'); head.className='row head';
  head.innerHTML='<span>#</span><span style="text-align:left">Club</span><span>J</span><span>G</span><span>N</span><span>P</span><span>Diff</span><span>Pts</span>';
  box.appendChild(head);
  standingsSorted().forEach((r,i)=>{
    const t=season.teams[r.id];
    const row=document.createElement('div'); row.className='row'+(r.id===season.myId?' me':'');
    const diff=(r.bp-r.bc>=0?'+':'')+(r.bp-r.bc);
    row.innerHTML=`<span>${i+1}</span>
      <span class="nm"><span class="mini" style="background:linear-gradient(150deg,${t.color},${t.color2})"></span>${t.name}</span>
      <span>${r.P}</span><span>${r.G}</span><span>${r.N}</span><span>${r.Pe}</span><span>${diff}</span><span class="pts">${r.pts}</span>`;
    box.appendChild(row);
  });
}
function renderFixtures(){
  const box=document.getElementById('bracket-body');
  const upcoming=season.fixtures.slice(season.idx,season.idx+3);
  if(!upcoming.length) return;
  const lab=document.createElement('div'); lab.className='label'; lab.textContent='Prochains matchs'; box.appendChild(lab);
  upcoming.forEach(([a,b])=>{
    const ta=season.teams[a],tb=season.teams[b];
    const tie=document.createElement('div'); tie.className='tie';
    tie.innerHTML=`<span class="side"><span class="mini" style="background:${ta.color}"></span>${ta.name}</span>
      <span class="sc">vs</span>
      <span class="side">${tb.name}<span class="mini" style="background:${tb.color}"></span></span>`;
    box.appendChild(tie);
  });
}
function nextMyFixture(){
  for(let i=season.idx;i<season.fixtures.length;i++){
    if(season.fixtures[i].includes(season.myId)) return i;
  }
  return null;
}
function playOrSim(){
  const fx=season.fixtures[season.idx];
  if(fx.includes(season.myId)){
    const meIsA=fx[0]===season.myId;
    const oppId=meIsA?fx[1]:fx[0];
    startMatch({
      teamA:season.teams[fx[0]], teamB:season.teams[fx[1]],
      humans:1, halfLen:120, diff:1.05,
      context:{mode:season.mode, fixtureIdx:season.idx},
    });
  } else {
    // simuler ce match puis avancer
    const [a,b]=fx; simMatch(a,b); season.idx++;
    // continuer à simuler/jouer jusqu'au prochain match du joueur ou fin
    advanceUntilMine();
    showTable();
  }
}
function advanceUntilMine(){
  while(season.idx<season.fixtures.length && !season.fixtures[season.idx].includes(season.myId)){
    const [a,b]=season.fixtures[season.idx]; simMatch(a,b); season.idx++;
  }
}
function teamStrength(t){ return t.squad.reduce((s,m)=>s+m.speed+m.power+m.control+m.defense,0)/t.squad.length; }
function simMatch(aId,bId){
  const sa=teamStrength(season.teams[aId]), sb=teamStrength(season.teams[bId]);
  const ga=Math.max(0,Math.round((sa/sb)*1.3 + (Math.random()*3-1.4)));
  const gb=Math.max(0,Math.round((sb/sa)*1.3 + (Math.random()*3-1.4)));
  recordResult(aId,bId,ga,gb);
}
function recordResult(aId,bId,ga,gb,soWinner){
  const A=season.table[aId],B=season.table[bId];
  A.P++;B.P++; A.bp+=ga;A.bc+=gb; B.bp+=gb;B.bc+=ga;
  if(ga>gb){A.G++;B.Pe++;A.pts+=3;}
  else if(gb>ga){B.G++;A.Pe++;B.pts+=3;}
  else if(soWinner){ // nul puis départage aux tirs au but
    if(soWinner===aId){A.G++;B.Pe++;A.pts+=3;} else {B.G++;A.Pe++;B.pts+=3;}
  } else {A.N++;B.N++;A.pts++;B.pts++;}
}

/* =====================================================================
   MOTEUR DE MATCH
   ===================================================================== */
const canvas=document.getElementById('field'), ctx=canvas.getContext('2d');
const W=canvas.width, H=canvas.height, M=50;             // marges terrain (réduites = terrain plus grand)
const PITCH={x:M,y:M,w:W-2*M,h:H-2*M};
const GOAL_H=Math.round(H*0.25), GOAL_TOP=H/2-GOAL_H/2, GOAL_BOT=H/2+GOAL_H/2;

let G=null;          // état du match courant
let raf=null;

function startMatch(cfg){
  show('match');
  AUTO_TRACK = autoThemeFor(cfg.context && cfg.context.mode);   // musique « Auto » selon le mode
  audio.resume(); audio.startCrowd(); audio.startMusic();
  G = newMatchState(cfg);
  setupHUD();
  setupChatForMatch();           // chat en ligne (affiché seulement en mode online)
  // construire la scène 3D si activée (hors invité en ligne)
  if(RENDER3D && three3DAvailable() && cfg.online!=='guest'){ try{ build3DForMatch(); }catch(e){ console.warn('3D off',e); RENDER3D=false; } }
  // décompte
  G.phase='kickoff'; G.countdown=3.0;
  if(raf) cancelAnimationFrame(raf);
  lastT=performance.now();
  raf=requestAnimationFrame(loop);
}
function stopMatch(){
  if(raf){cancelAnimationFrame(raf);raf=null;} G=null;
  audio.stopCrowd(); audio.stopMusic();
  const nb=document.getElementById('net-badge'); if(nb)nb.classList.remove('show');
  if(R3.on) set3DActive(false); dispose3DMatch();
}

function newMatchState(cfg){
  const st={
    cfg, teamA:cfg.teamA, teamB:cfg.teamB,
    humans:cfg.humans, diff:cfg.diff, halfLen:cfg.halfLen,
    scoreA:0, scoreB:0, half:1, clock:cfg.halfLen,
    phase:'kickoff', countdown:3, paused:false,
    bots:[], ball:null, particles:[], shake:0,
    // joueur(s) contrôlé(s)
    ctrlA:0, ctrlB:0,
    msgTimer:0,
    // ralenti / caméra
    slowmoT:0, slowScale:0.25, slowmoCd:0, flashWhite:0,
    camZoom:1, camFx:W/2, camFy:H/2,
    // impact (hit-stop) + replay
    hitstop:0, history:[], rep:null,
    // mode en ligne : 'host' | 'guest' | null
    online:cfg.online||null,
  };
  // créer robots
  st.bots = [
    ...makeSquad(cfg.teamA,'A'),
    ...makeSquad(cfg.teamB,'B'),
  ];
  // couleurs "kit" : A garde sa couleur, B prend une couleur opposée si trop proche
  const kitA=cfg.teamA.color, kitB=teamContrast(cfg.teamA.color, cfg.teamB.color);
  st.kitA=kitA; st.kitB=kitB;
  st.bots.forEach(b=> b.kit = b.side==='A'?kitA:kitB);
  st.ball = { x:W/2, y:H/2, vx:0, vy:0, z:0, vz:0, r:11, owner:null, kickLock:0, spin:0, trail:[] };
  // difficulté : module la vitesse + le gardien de l'équipe IA adverse (côté B) en solo
  if(cfg.humans<2){
    const sm = 1 + (cfg.diff-1)*0.5;          // 0.75→0.875 · 1→1.0 · 1.3→1.15
    const kp = 0.55 + (cfg.diff-0.75)*0.78;   // gardien B : 0.75→0.55 (faible) · 1.3→0.98 (costaud)
    teamBots(st,'B').forEach(b=>{ b.speedMul=sm; if(b.role==='keeper')b.kpMul=kp; });
  }
  st.cele=null;
  resetPositions(st,'A');
  return st;
}
/* profil d'IA dérivé du niveau de difficulté (s'applique à l'adversaire) */
function aiProfile(d){
  return {
    steer:   0.020*d,                                  // vivacité de déplacement
    actMul:  d,                                        // décisions plus fréquentes si élevé
    aim:     d>=1.25?9 : d<=0.8?46 : 24,               // dispersion de visée (px) — petit = précis
    tackle:  (d-1)*0.20,                               // bonus de récupération
    keeper:  d>=1.25?0.034 : d<=0.8?0.019 : 0.026,     // réactivité gardien
    press:   d>=1.25?74 : d<=0.8?50 : 62,              // distance de pressing
  };
}
/* lignes/couloirs de formation (5 joueurs : 2 att, 1 mil, 1 déf, 1 gardien) */
const FORMATION=[
  { role:'fwd', line:0.64, lane:0.28 },   // attaquant gauche, avancé
  { role:'fwd', line:0.58, lane:0.72 },   // attaquant droite, avancé
  { role:'mid', line:0.44, lane:0.50 },   // milieu, centre
  { role:'def', line:0.27, lane:0.40 },   // défenseur, recul
  { role:'keeper', line:0.06, lane:0.50 },// gardien
];
function makeSquad(team,side){
  return team.squad.map((m,i)=>{
    const f=FORMATION[Math.min(i,FORMATION.length-1)];
    return {
      side, team, model:m, idx:i,
      x:0,y:0,vx:0,vy:0, r:24, facing: side==='A'?0:Math.PI,
      role:f.role, lineFrac:f.line, laneY:f.lane,
      cooldown:0, stamina:1, special:0, actCd:0, // jauges
      stunned:0, buff:0, buffType:null, passHold:0,
      sprintMode:false, slowMode:false, speedMul:1, kickAnim:0,
      armPhase:Math.random()*6,
    };
  });
}
function teamBots(st,side){ return st.bots.filter(b=>b.side===side); }

/* placement type "coup d'envoi" — kickSide a la balle */
function resetPositions(st,kickSide){
  const place=(b)=>{
    const A=b.side==='A';
    const dir = A?1:-1;
    const ownGoalX = A ? PITCH.x : PITCH.x+PITCH.w;
    // position de formation au repos (ballon au centre)
    b.x = ownGoalX + dir*b.lineFrac*PITCH.w*0.92;
    b.y = PITCH.y + b.laneY*PITCH.h;
    if(b.role==='keeper'){ b.x=ownGoalX+dir*46; b.y=H/2; }
    b.vx=b.vy=0; b.facing=A?0:Math.PI;
  };
  st.bots.forEach(place);
  // celui qui engage proche du centre
  const kk=teamBots(st,kickSide)[1]||teamBots(st,kickSide)[0];
  kk.x=W/2 - (kickSide==='A'?40:-40); kk.y=H/2;
  st.ball.x=W/2;st.ball.y=H/2;st.ball.vx=st.ball.vy=0;st.ball.owner=null;st.ball.kickLock=18;
  // joueur contrôlé = robot de champ le plus proche de la balle
  st.ctrlA=nearestFieldIdx(st,'A'); st.ctrlB=nearestFieldIdx(st,'B');
}
function nearestFieldIdx(st,side){
  const list=teamBots(st,side); let best=0,bd=1e9;
  list.forEach((b,i)=>{ if(b.role==='keeper')return; const d=dist(b,st.ball); if(d<bd){bd=d;best=i;} });
  return best;
}

/* ---------------------------------------------------------------- HUD */
function setupHUD(){
  document.getElementById('hud-name-a').textContent=G.teamA.name;
  document.getElementById('hud-name-b').textContent=G.teamB.name;
  document.getElementById('hud-dot-a').style.color=G.kitA||G.teamA.color;
  document.getElementById('hud-dot-b').style.color=G.kitB||G.teamB.color;
  document.getElementById('ctrl-hint').innerHTML =
    G.humans===2
      ? 'J1 ZQSD · Espace tir · J passe · K tacle/switch &nbsp;|&nbsp; J2 Flèches · . tir · , passe · M tacle &nbsp;|&nbsp; 🎮 2 manettes'
      : '⌨️ Espace tir · J passe(maintien=longue) · H lob · V dribble · K tacle/changer · Maj sprint · C lent · L spécial'
       +'<br>🎮 B/◯ tir · A/✕ passe · LB/L1 lob · RB/R1 dribble · X/▢ tacle/changer · RT/R2 sprint · LT/L2 lent · Y/△ spécial';
  updateHUD();
}
function updateHUD(){
  document.getElementById('hud-score').textContent=`${G.scoreA} — ${G.scoreB}`;
  const m=Math.floor(G.clock/60), s=Math.floor(G.clock%60);
  document.getElementById('hud-timer').textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  document.getElementById('hud-half').textContent=G.half===1?'1ʳᵉ mi-temps':'2ᵉ mi-temps';
  const cb=teamBots(G,'A')[G.ctrlA];
  document.getElementById('m-stamina').style.width=(cb?cb.stamina*100:100)+'%';
  document.getElementById('m-special').style.width=(cb?cb.special*100:0)+'%';
}

/* =====================================================================
   INPUT — clavier + manettes
   ===================================================================== */
const keys={};
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  // pendant la saisie du chat : ne pas piloter le jeu
  if(document.activeElement && document.activeElement.id==='chat-input'){
    if(e.key==='Enter'){ e.preventDefault(); chatSubmit(); }
    else if(e.key==='Escape'){ e.preventDefault(); chatCloseInput(); }
    return;
  }
  // raccourcis chat en match en ligne
  const inOnlineMatch = G&&G.online && document.getElementById('screen-match').classList.contains('active');
  if(inOnlineMatch){
    if(e.key==='Enter'){ e.preventDefault(); chatOpenInput(); return; }
    if(/^[1-8]$/.test(e.key)){ e.preventDefault(); sendQuickChat(+e.key-1); return; }
  }
  keys[k]=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' ','tab'].includes(k))e.preventDefault();
  if(e.key==='Escape') togglePause();
});
window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);

const KEYSET={
  p1:{ up:['z','w','arrowup'],down:['s','arrowdown'],left:['q','a','arrowleft'],right:['d','arrowright'],
       shoot:[' '], pass:['j'], lob:['h'], tackle:['k'], sprint:['shift'], slow:['c'], special:['l'], feint:['v'] },
  p2:{ up:['arrowup'],down:['arrowdown'],left:['arrowleft'],right:['arrowright'],
       shoot:['.'], pass:[','], lob:['p'], tackle:['m'], sprint:['/'], slow:['\\'], special:['n'], feint:['o'] },
};
// quand 1 seul joueur, p1 utilise aussi les flèches (incluses ci-dessus)
// Passe : appui court = passe courte · maintien = passe longue · touche Lob = centre lobé

function readKeySet(set){
  const any=arr=>arr.some(k=>keys[k]);
  let mx=0,my=0;
  if(any(set.left))mx-=1; if(any(set.right))mx+=1; if(any(set.up))my-=1; if(any(set.down))my+=1;
  return { mx,my, shoot:any(set.shoot), pass:any(set.pass), lob:any(set.lob), tackle:any(set.tackle),
           sprint:any(set.sprint), slow:any(set.slow), special:any(set.special), feint:any(set.feint) };
}

/* manettes */
function readPad(index){
  const pads=navigator.getGamepads?navigator.getGamepads():[];
  const gp=pads[index]; if(!gp) return null;
  const dz=v=>Math.abs(v)<0.18?0:v;
  const b=i=>gp.buttons[i]&&gp.buttons[i].pressed;
  const trig=i=>b(i)||(gp.buttons[i]&&gp.buttons[i].value>0.4);
  return {
    mx:dz(gp.axes[0]||0), my:dz(gp.axes[1]||0),
    pass:b(0), shoot:b(1), tackle:b(2), special:b(3),
    lob:b(4),            // LB / L1 : centre lobé
    feint:b(5),          // RB / R1 : dribble (passement de jambe)
    slow:trig(6),        // LT / L2 : course lente
    sprint:trig(7),      // RT / R2 : sprint
    pauseBtn:b(9),
    connected:true,
  };
}
function padCount(){ const pads=navigator.getGamepads?navigator.getGamepads():[]; return [...pads].filter(p=>p).length; }

window.addEventListener('gamepadconnected',updatePadStatus);
window.addEventListener('gamepaddisconnected',updatePadStatus);
function updatePadStatus(){
  const el=document.getElementById('pad-status'); if(!el)return;
  const n=padCount();
  if(n>0){ el.classList.add('ok'); el.textContent=`✓ ${n} manette(s) détectée(s) — prêt à jouer.`; }
  else { el.classList.remove('ok'); el.textContent='Aucune manette détectée — branche-la et appuie sur un bouton.'; }
}

/* fusionne clavier + manette pour un joueur ; gère les fronts (edge) */
const edge={};
function playerInput(playerNo){
  // playerNo 1 -> pad0 + clavier p1 ; playerNo 2 -> pad1 + clavier p2
  const padIdx = playerNo===1?0:1;
  const pad=readPad(padIdx);
  const kb=readKeySet(playerNo===1?KEYSET.p1:KEYSET.p2);
  const inp={
    mx: pad&&(pad.mx||pad.my)?pad.mx:kb.mx,
    my: pad&&(pad.mx||pad.my)?pad.my:kb.my,
    shoot: kb.shoot||(pad&&pad.shoot),
    pass: kb.pass||(pad&&pad.pass),
    lob: kb.lob||(pad&&pad.lob),
    tackle: kb.tackle||(pad&&pad.tackle),
    sprint: kb.sprint||(pad&&pad.sprint),
    slow: kb.slow||(pad&&pad.slow),
    special: kb.special||(pad&&pad.special),
    feint: kb.feint||(pad&&pad.feint),
  };
  // edges
  const key='p'+playerNo, prev=edge[key]||{};
  inp.shootPressed = inp.shoot && !prev.shoot;
  inp.shootReleased= !inp.shoot && prev.shoot;
  inp.passPressed  = inp.pass && !prev.pass;
  inp.passReleased = !inp.pass && prev.pass;
  inp.lobPressed   = inp.lob && !prev.lob;
  inp.tacklePressed= inp.tackle && !prev.tackle;
  inp.specialPressed=inp.special && !prev.special;
  inp.feintPressed = inp.feint && !prev.feint;
  edge[key]={shoot:inp.shoot,pass:inp.pass,lob:inp.lob,tackle:inp.tackle,special:inp.special,feint:inp.feint};
  if(pad&&pad.pauseBtn && !prev.pause){ togglePause(); }
  if(edge[key]) edge[key].pause=pad&&pad.pauseBtn;
  return inp;
}

/* =====================================================================
   BOUCLE PRINCIPALE
   ===================================================================== */
let lastT=0;
function loop(t){
  const real=Math.min(0.05,(t-lastT)/1000); lastT=t;
  if(G){
    pollPadChat();             // D-pad manette = chambrages rapides (online)
    // INVITÉ en ligne : pas de simulation, on envoie ses commandes et on affiche l'état reçu
    if(G.online==='guest'){ netSendInput(); render(); raf=requestAnimationFrame(loop); return; }
    // hit-stop : court gel d'impact (sim figée, rendu continu)
    if(G.hitstop>0){ G.hitstop-=real; if(G.online==='host')netSendSnap(); render(); raf=requestAnimationFrame(loop); return; }
    // gestion du ralenti (timers en temps réel)
    let scale=1;
    if(G.slowmoT>0){ G.slowmoT-=real; scale=G.slowScale; if(G.slowmoT<=0){G.slowmoT=0;G.slowmoCd=1.6;} }
    else if(G.slowmoCd>0){ G.slowmoCd-=real; }
    if(!G.paused) step(real*scale);
    if(G.online==='host') netSendSnap();
    render();
  }
  raf=requestAnimationFrame(loop);
}
/* déclenche le ralenti si le ballon file vers une cage */
function checkGoalSlowmo(){
  if(G.slowmoT>0 || G.slowmoCd>0) return;
  const b=G.ball; if(Math.hypot(b.vx,b.vy)<6 || b.z>=90) return;
  const inY = b.y>GOAL_TOP-12 && b.y<GOAL_BOT+12;
  if(!inY) return;
  const nearR=(PITCH.x+PITCH.w)-b.x, nearL=b.x-PITCH.x;
  if((b.vx>4 && nearR<150) || (b.vx<-4 && nearL<150)){
    G.slowmoT=1.1; G.slowScale=0.24; audio.slowmo();
  }
}

function step(dt){
  if(G.phase==='shootout'){ shootoutStep(dt); return; }
  if(G.phase==='kickoff'){
    G.countdown-=dt;
    if(G.countdown<=0){ G.phase='play'; audio.whistle(); }
    return;
  }
  if(G.phase==='goal'){
    G.goalTimer-=dt;
    updateCelebration(dt);
    if(G.goalTimer<=0){
      G.bots.forEach(b=>b.celebrate=false); G.cele=null;
      // lancer le REPLAY de l'action si on a de quoi
      if(G.replayBuf && G.replayBuf.length>10){ G.rep={frames:G.replayBuf, i:0}; G.phase='replay'; }
      else { resetPositions(G, G.lastScorer==='A'?'B':'A'); G.phase='kickoff'; G.countdown=2; }
    }
    return;
  }
  if(G.phase==='replay'){
    const rep=G.rep;
    rep.i += dt*60*0.6;                         // lecture à ~0,6×
    // possibilité de passer le replay
    const skip=playerInput(1);
    if(skip.shootPressed||skip.passPressed||skip.tacklePressed||skip.specialPressed || rep.i>=rep.frames.length-1){
      G.rep=null; G.replayBuf=null;
      resetPositions(G, G.lastScorer==='A'?'B':'A'); G.phase='kickoff'; G.countdown=2;
    }
    updateParticles(dt);
    return;
  }
  if(G.phase==='end') { updateParticles(dt); return; }

  // horloge
  G.clock-=dt;
  if(G.clock<=0){
    G.clock=0;
    if(G.half===1){ // mi-temps
      G.half=2; G.clock=G.halfLen; resetPositions(G,'B'); G.phase='kickoff'; G.countdown=2; audio.whistle();
      flash('2ᵉ mi-temps');
    } else { endMatch(); return; }
  }

  // reset des modes de course (réactivés par contrôle/IA)
  G.bots.forEach(b=>{ b.sprintMode=false; b.slowMode=false; });

  // INPUTS joueurs humains
  const humanA = true;                                   // P1/hôte contrôle A
  const humanB = G.humans===2 || G.online==='host';      // B = P2 local OU invité distant

  // auto-switch : quand l'équipe n'a pas le ballon, prendre le robot le plus proche du ballon
  autoSwitch(G,'A');
  if(humanB) autoSwitch(G,'B');

  const inA = playerInput(1);
  const inB = G.online==='host' ? (net.remoteInput||EMPTY_INPUT)
            : (humanB?playerInput(2):null);

  // contrôle / switch
  controlTeam(G,'A',G.ctrlA,inA,dt);
  if(humanB) controlTeam(G,'B',G.ctrlB,inB,dt);

  // IA pour les robots non contrôlés
  G.bots.forEach(b=>{
    const isCtrlA = b.side==='A' && teamBots(G,'A')[G.ctrlA]===b && humanA;
    const isCtrlB = b.side==='B' && teamBots(G,'B')[G.ctrlB]===b && humanB;
    if(!isCtrlA && !isCtrlB) aiControl(G,b);
  });

  // ralenti si une frappe file vers la cage
  checkGoalSlowmo();

  // physique
  G.bots.forEach(b=>integrateBot(b,dt));
  integrateBall(dt);
  resolveBotCollisions();
  handleBallContacts(dt);

  // jauges
  G.bots.forEach(b=>{
    b.special=Math.min(1,b.special+dt*0.06);
    if(b.buff>0){b.buff-=dt; if(b.buff<=0)b.buffType=null;}
    if(b.stunned>0)b.stunned-=dt;
    if(b.cooldown>0)b.cooldown-=dt;
    if(b.actCd>0)b.actCd-=dt;
  });

  G.shake*=0.86;
  if(G.msgTimer>0)G.msgTimer-=dt;
  updateParticles(dt);
  updateHUD();

  // historique pour le replay (uniquement en jeu)
  if(G.phase==='play'){ G.history.push(makeSnapshot()); if(G.history.length>150)G.history.shift(); }

  // intensité musicale dynamique (monte près des cages / sur une frappe)
  const bx=(G.ball.x-PITCH.x)/PITCH.w;
  let inten = Math.max(0,(bx-0.6)/0.4, ((1-bx)-0.6)/0.4)*0.85;
  if(G.slowmoT>0) inten=1;
  const cb=teamBots(G,'A')[G.ctrlA]; if(cb&&cb.charge>0.1) inten=Math.max(inten,0.55+cb.charge*0.45);
  MUSIC_INTENSITY += (clamp(inten,0,1)-MUSIC_INTENSITY)*0.07;
}

/* instantané léger du terrain pour le replay */
function makeSnapshot(){
  const ctrlA=teamBots(G,'A')[G.ctrlA], ctrlB=teamBots(G,'B')[G.ctrlB];
  return {
    ball:{x:G.ball.x,y:G.ball.y,z:G.ball.z||0,spin:G.ball.spin,r:G.ball.r},
    bots:G.bots.map(b=>({x:b.x,y:b.y,facing:b.facing,armPhase:b.armPhase,team:b.team,role:b.role,idx:b.idx,r:b.r,
      buff:0,buffType:null,stunned:0,celebrate:false,ka:b.kickAnim||0,kit:b.kit,
      ctrl:(b===ctrlA)||(G.humans===2&&b===ctrlB)})),
  };
}

/* ---- contrôle d'un robot humain ---- */
function controlTeam(st,side,ctrlIdx,inp,dt){
  const list=teamBots(st,side);
  const bot=list[ctrlIdx]; if(!bot)return;
  // modes de course : sprint (rapide) ou lent (précis)
  const sprinting = inp.sprint && !inp.slow && bot.stamina>0.05;
  const slow = inp.slow && !inp.sprint;
  bot.sprintMode=sprinting; bot.slowMode=slow;
  // déplacement
  const len=Math.hypot(inp.mx,inp.my);
  const accel = bot.model.speed*0.020*(sprinting?2.5:slow?0.85:1.0);
  if(len>0.1){
    bot.vx+=(inp.mx/len)*accel;
    bot.vy+=(inp.my/len)*accel;
    // en mode lent, orientation plus réactive (meilleur contrôle)
    bot.facing=lerpAngle(bot.facing, Math.atan2(inp.my,inp.mx), slow?0.6:0.35);
  }
  if(sprinting && len>0.1) bot.stamina=Math.max(0,bot.stamina-0.006);
  else bot.stamina=Math.min(1,bot.stamina+0.004);

  // changer de robot (tacle si proche balle/adversaire porteur, sinon switch)
  if(inp.tacklePressed){
    const nearBall = dist(bot,st.ball)<104;
    const oppCarrierNear = st.ball.owner && st.ball.owner.side!==bot.side && dist(bot,st.ball)<124;
    if(nearBall || hasOwnership(bot) || oppCarrierNear) tackle(bot);
    else { switchControlled(st,side); audio.ui(); }
  }
  // DRIBBLE / passement de jambe (avec le ballon)
  if(inp.feintPressed && hasOwnership(bot)) doFeint(bot, inp.mx, inp.my);
  // PASSE : appui court = courte · maintien = longue (puissance selon durée)
  const canPass = hasOwnership(bot)||dist(bot,st.ball)<64;
  if(inp.pass) bot.passHold=(bot.passHold||0)+dt;
  if(inp.passReleased){
    const held=bot.passHold||0; bot.passHold=0;
    if(canPass){ if(held<0.22) doPassShort(bot); else doPassLong(bot, clamp(held/0.6,0,1)); }
  }
  // CENTRE LOBÉ (passe aérienne transversale)
  if(inp.lobPressed && canPass) doCross(bot);
  // TIR : maintien = puissance
  if(inp.shoot){ bot.charge=Math.min(1,(bot.charge||0)+0.03); }
  if(inp.shootReleased){
    const pw=0.45+ (bot.charge||0)*0.55; bot.charge=0;
    if(dist(bot,st.ball)<70||hasOwnership(bot)) doShoot(bot,pw,true); // tir dans la direction visée
  }
  // spécial
  if(inp.specialPressed && bot.special>=1){ useSpecial(bot); bot.special=0; }
}

function switchControlled(st,side){
  const list=teamBots(st,side);
  // choisir robot de champ le plus proche de la balle (≠ actuel)
  let best=-1,bd=1e9; const cur=side==='A'?st.ctrlA:st.ctrlB;
  list.forEach((b,i)=>{ if(b.role==='keeper'||i===cur)return; const d=dist(b,st.ball); if(d<bd){bd=d;best=i;} });
  if(best>=0){ if(side==='A')st.ctrlA=best; else st.ctrlB=best; }
}
/* auto-switch : si l'équipe ne possède pas le ballon et que le robot contrôlé
   est loin du ballon, basculer automatiquement sur le plus proche (comme FIFA) */
function autoSwitch(st,side){
  const ball=st.ball;
  if(ball.owner && ball.owner.side===side) return;      // on a le ballon : pas de switch auto
  if(st.pendingSwitchA && side==='A') return;            // un switch de passe est en attente
  const list=teamBots(st,side);
  const cur = side==='A'?st.ctrlA:st.ctrlB;
  const curBot=list[cur];
  if(curBot && dist(curBot,ball)<165) return;            // déjà assez proche
  let best=-1,bd=1e9;
  list.forEach((b,i)=>{ if(b.role==='keeper')return; const d=dist(b,ball); if(d<bd){bd=d;best=i;} });
  if(best>=0){ if(side==='A')st.ctrlA=best; else st.ctrlB=best; }
}

/* =====================================================================
   IA
   ===================================================================== */
/* position de formation dynamique : la ligne glisse vers le ballon,
   chaque robot garde son couloir (lane) → l'équipe reste répartie */
function formationHome(st,b){
  const A=b.side==='A', dir=A?1:-1;
  const ownGoalX = A?PITCH.x:PITCH.x+PITCH.w;
  const ball=st.ball;
  const teamOwns = ball.owner && ball.owner.side===b.side;
  // progression du ballon vers le but adverse (0 = notre but, 1 = but adverse)
  const ballAbs=(ball.x-PITCH.x)/PITCH.w; const prog=A?ballAbs:1-ballAbs;
  // glissement de la ligne : on monte en attaque, on recule en défense
  let frac=b.lineFrac + (teamOwns?0.10:-0.05) + (prog-0.5)*0.55;
  frac=clamp(frac,0.05,0.90);
  const hx = ownGoalX + dir*frac*PITCH.w;
  // couloir latéral : on garde fortement son couloir (moins attiré par le ballon → meilleure répartition)
  let baseY = PITCH.y + b.laneY*PITCH.h;
  const hy = clamp(baseY*0.82 + ball.y*0.18, PITCH.y+30, PITCH.y+PITCH.h-30);
  return {x:hx,y:hy};
}
/* force de séparation : s'éloigner des coéquipiers ET adversaires trop proches */
function separation(st,b,radius){
  let sx=0,sy=0;
  st.bots.forEach(m=>{
    if(m===b)return; const d=dist(m,b);
    if(d>0&&d<radius){ const w=(m.side===b.side?1.4:0.7); const f=(radius-d)/radius*w; sx+=(b.x-m.x)/d*f; sy+=(b.y-m.y)/d*f; }
  });
  b.vx+=sx*1.25; b.vy+=sy*1.25;
}

function aiControl(st,b){
  if(b.stunned>0)return;
  const diff = b.side==='A'? 1 : st.cfg.diff; // l'IA adverse suit la difficulté
  const P = aiProfile(diff);
  const ball=st.ball;
  const A = b.side==='A';
  const ownGoalX = A?PITCH.x:PITCH.x+PITCH.w;
  const targetGoalX = A?PITCH.x+PITCH.w:PITCH.x;

  // ---- GARDIEN ----
  if(b.role==='keeper'){
    const ballInBox = A ? ball.x<PITCH.x+170 : ball.x>PITCH.x+PITCH.w-170;
    // ligne de but, sort un peu si le ballon entre dans la surface
    const gx=ownGoalX+(A?1:-1)*(ballInBox?72:42);
    const ty=clamp(ball.y, GOAL_TOP+18, GOAL_BOT-18);
    steer(b, gx, ty, ballInBox?P.keeper*1.3:P.keeper);
    b.facing=lerpAngle(b.facing, Math.atan2(ball.y-b.y, ball.x-b.x), 0.2);
    // dégagement (cadencé)
    if(dist(b,ball)<64 && ball.z<24 && b.actCd<=0){ doPassLong(b,0.95); b.actCd=0.8; }
    return;
  }

  // un SEUL presseur par équipe : le plus proche du ballon
  const mates=teamBots(st,b.side).filter(x=>x.role!=='keeper');
  const presser=mates.reduce((a,c)=>dist(c,ball)<dist(a,ball)?c:a);
  const iPress = presser===b;
  const weOwn = ball.owner && ball.owner.side===b.side;
  const oppOwns = ball.owner && ball.owner.side!==b.side;

  if(iPress){
    if(hasOwnership(b)){
      // ---- PORTEUR : avancer, tirer, ou distribuer (décisions cadencées) ----
      const distGoal=Math.abs(targetGoalX-b.x);
      const goalCenterY=H/2;
      // se diriger vers le but en visant un coin
      const aimY=clamp(goalCenterY+(b.idx%2?-55:55), GOAL_TOP+25, GOAL_BOT-25);
      b.facing=lerpAngle(b.facing, Math.atan2(aimY-b.y, targetGoalX-b.x), 0.18);
      b.sprintMode = distGoal>PITCH.w*0.45 && b.stamina>0.2;
      steer(b, targetGoalX-(A?150:-150), clamp(b.y+(goalCenterY-b.y)*0.04,PITCH.y+40,PITCH.y+PITCH.h-40), 0.019*diff);
      // un adversaire est-il juste devant (presse) ?
      const pressed = G.bots.some(o=>o.side!==b.side && o.role!=='keeper' && dist(o,b)<P.press);
      const shootZone = distGoal<PITCH.w*0.40;             // zone de frappe large
      const closeZone = distGoal<PITCH.w*0.20;             // tout près : on tente même de l'aile
      const onWing = b.y<PITCH.y+PITCH.h*0.22 || b.y>PITCH.y+PITCH.h*0.78;
      const cd=x=>x/P.actMul;                              // décisions plus fréquentes si difficile
      if(b.actCd<=0){
        if(shootZone && (!onWing || closeZone)){
          // devant le but : on FRAPPE — cadence constante, précision selon difficulté
          doShoot(b, 0.78+Math.random()*0.22, false, P.aim); b.actCd=0.9;
        } else if(onWing && distGoal<PITCH.w*0.5){
          // sur l'aile, pas trop loin : centre
          if(Math.random()<0.45){ doCross(b); b.actCd=cd(1.1); } else b.actCd=cd(0.4);
        } else if(pressed){
          // sous pression hors zone : se dégager par une passe
          if(Math.random()<0.55){ (Math.random()<0.5?doPassShort:doPassLong)(b,0.7); b.actCd=cd(0.8); } else b.actCd=cd(0.3);
        } else {
          // sinon : on dribble vers le but (passe occasionnelle de relance)
          if(Math.random()<0.05){ doPassShort(b); b.actCd=cd(0.8); } else b.actCd=cd(0.35);
        }
      }
      if(b.special>=1 && shootZone && Math.random()<0.04){ useSpecial(b); b.special=0; }
    } else {
      // ---- RÉCUPÉRATION : foncer sur le ballon et tacler ----
      steer(b, ball.x, ball.y, 0.026*diff+0.004);
      b.facing=lerpAngle(b.facing, Math.atan2(ball.y-b.y, ball.x-b.x), 0.3);
      b.sprintMode = dist(b,ball)>180 && b.stamina>0.2;
      if(oppOwns && dist(b,ball)<58 && ball.z<22 && b.cooldown<=0){
        aiTackle(b, ball.owner, diff, P.tackle);
      }
    }
  } else {
    // ---- SANS BALLON : tenir la formation + se répartir ----
    const home=formationHome(st,b);
    let acc=0.017*diff;
    // 2e défenseur : si l'adversaire attaque dans notre moitié, venir couvrir
    if(oppOwns){
      const ballOurHalf = A ? ball.x<W/2 : ball.x>W/2;
      if(ballOurHalf && b.role!=='fwd'){
        // se placer entre le ballon et notre but (marquage de zone)
        home.x=(ball.x*0.5+ownGoalX*0.5); home.y=(ball.y*0.55+home.y*0.45); acc=0.020*diff;
      }
    } else if(weOwn){
      // offrir une solution : l'attaquant prend la profondeur
      if(b.role==='fwd'){ home.x=A?Math.min(targetGoalX-130, ball.x+230):Math.max(targetGoalX+130, ball.x-230); }
    }
    steer(b, home.x, home.y, acc*1.25);            // tenir sa position plus fermement
    b.facing=lerpAngle(b.facing, Math.atan2(ball.y-b.y, ball.x-b.x), 0.12);
    // ballon libre TRÈS proche seulement → éviter que tout le monde converge
    if(!ball.owner && dist(b,ball)<95 && ball.z<22) steer(b,ball.x,ball.y,0.022*diff);
  }
  // anti-agglutination (rayon élargi)
  separation(st,b,125);
}
/* tentative de tacle de l'IA : récupère selon défense vs contrôle */
function aiTackle(b,carrier,diff,bonus){
  b.cooldown=0.6;
  const win = (b.model.defense*diff) / (b.model.defense*diff + carrier.model.control) + 0.05 + (bonus||0);
  if(Math.random()<win){
    G.ball.owner=b; G.ball.kickLock=5; audio.tackle();
    carrier.stunned=0.35; spawnDust(G.ball.x,G.ball.y,COL.white);
  } else {
    // raté : petit contact, ballon légèrement dévié
    G.ball.vx+=(Math.random()-.5)*3; G.ball.vy+=(Math.random()-.5)*3;
  }
}
function steer(b,tx,ty,acc){
  const dx=tx-b.x,dy=ty-b.y,d=Math.hypot(dx,dy)||1;
  const sp=b.model.speed;
  b.vx+=dx/d*acc*sp; b.vy+=dy/d*acc*sp;
}

/* =====================================================================
   ACTIONS BALLON
   ===================================================================== */
function hasOwnership(b){ return G.ball.owner===b; }

/* choisit un coéquipier receveur. far=true privilégie l'avant lointain. */
function pickReceiver(b,far){
  const mates=teamBots(G,b.side).filter(x=>x!==b && x.role!=='keeper');
  const A=b.side==='A'; let best=null,score=-1e9;
  mates.forEach(m=>{
    const fwd=A? m.x-b.x : b.x-m.x;                 // >0 si devant
    const d=dist(b,m);
    const s = far ? fwd*2.0 - Math.abs(d-360)*0.5 - Math.abs(m.y-b.y)*0.1
                  : fwd*0.7 - Math.abs(d-180)*0.5 - Math.abs(m.y-b.y)*0.2;
    if(s>score){score=s;best=m;}
  });
  return best;
}
function forwardPoint(b,dx){
  const A=b.side==='A';
  return {x:clamp(b.x+(A?dx:-dx),PITCH.x+20,PITCH.x+PITCH.w-20), y:b.y};
}
function afterPass(b,t){ // auto-switch vers le receveur (joueur humain solo)
  if(b.side==='A' && t && !(G.humans===2)){ const i=teamBots(G,'A').indexOf(t); if(i>=0)G.pendingSwitchA={to:i,t:0.5}; }
}
/* passe au ras du sol */
function groundPassTo(b,tgt,power){
  const ball=G.ball; ball.lastKickX=b.x; ball.lastKickSide=b.side; b.kickAnim=0.8;
  const dx=tgt.x-ball.x,dy=tgt.y-ball.y,d=Math.hypot(dx,dy)||1;
  const acc=(b.team.bonus==='Précision de passe')?1.08:1;
  ball.vx=dx/d*power*acc; ball.vy=dy/d*power*acc; ball.z=0; ball.vz=0;
  ball.owner=null; ball.kickLock=10; ball.spin=(Math.random()-.5)*0.3;
  spawnDust(ball.x,ball.y,b.team.color); audio.pass();
}
/* passe aérienne (lob / centre) : le ballon décolle et retombe */
function lobPassTo(b,tgt,power){
  const ball=G.ball; ball.lastKickX=b.x; ball.lastKickSide=b.side; b.kickAnim=0.9;
  const dx=tgt.x-ball.x,dy=tgt.y-ball.y,d=Math.hypot(dx,dy)||1;
  ball.vx=dx/d*power*0.85; ball.vy=dy/d*power*0.85;
  ball.vz = 6.5 + d*0.012;        // impulsion verticale ∝ distance
  ball.z = 0.1; ball.owner=null; ball.kickLock=16; ball.spin=0;
  spawnDust(ball.x,ball.y,b.team.color); audio.pass();
}
/* PASSE COURTE */
function doPassShort(b){
  const t=pickReceiver(b,false)||forwardPoint(b,230);
  groundPassTo(b,t,Math.min(11,6+dist(b,t)*0.020));
  afterPass(b,t.role?t:null);
}
/* PASSE LONGUE (power 0..1) */
function doPassLong(b,power){
  const t=pickReceiver(b,true)||forwardPoint(b,640);
  groundPassTo(b,t,Math.min(18,11+(power||0.6)*5+dist(b,t)*0.012));
  afterPass(b,t.role?t:null);
}
/* CENTRE / PASSE LOBÉE TRANSVERSALE */
function doCross(b){
  const A=b.side==='A';
  const box={x:A?PITCH.x+PITCH.w-160:PITCH.x+160, y:H/2+(Math.random()*200-100)};
  const r=pickReceiver(b,true);
  const tgt=(r && Math.abs(r.x-box.x)<280)? r : box;
  lobPassTo(b,tgt,13);
  afterPass(b,tgt.role?tgt:null);
  flash('Centre !');
}
function doShoot(b,power,useFacing,spread){
  const ball=G.ball;
  ball.lastKickX=b.x; ball.lastKickSide=b.side;     // pour valider la distance du but
  b.kickAnim=1;                                      // geste de frappe
  const attackingRight=b.side==='A';
  const goalX= attackingRight?PITCH.x+PITCH.w+10:PITCH.x-10;
  let dx, dy;
  if(useFacing){ dx=Math.cos(b.facing); dy=Math.sin(b.facing); }  // visée joueur
  else {
    // IA : viser le coin opposé au gardien (dispersion = précision selon difficulté)
    const gk=G.bots.find(o=>o.side!==b.side && o.role==='keeper');
    const top = gk ? gk.y>H/2 : Math.random()<0.5;               // si gardien en bas, viser en haut
    const sp = spread==null?24:spread;
    const aimY = clamp((top?GOAL_TOP+26:GOAL_BOT-26) + (Math.random()*2-1)*sp, GOAL_TOP+14, GOAL_BOT-14);
    dx=goalX-ball.x; dy=aimY-ball.y;
  }
  // si très proche du robot, tirer dans le sens facing
  const d=Math.hypot(dx,dy)||1;
  let pw = (9 + b.model.power*0.9) * power;
  if(b.team.bonus==='Puissance de tir') pw*=1.12;
  if(b.buffType==='laser'){ pw*=1.6; dy*=0.3; }
  ball.vx=dx/d*pw; ball.vy=dy/d*pw; ball.z=0; ball.vz=0; ball.owner=null; ball.kickLock=12;
  ball.spin=(Math.random()-0.5)*0.4;
  // IMPACT de frappe : tremblé fort + court gel + étincelles + bruit sec
  G.shake=Math.min(26, pw*1.05);
  if(pw>13) G.hitstop=Math.max(G.hitstop, 0.05);
  spawnBurst(ball.x,ball.y,'#FFFFFF',10);
  spawnDust(ball.x,ball.y,b.team.color);
  audio.kick(); audio.impact();
  if(b.buffType==='laser')b.buffType=null;
}
function tackle(b){
  if(b.cooldown>0)return; b.cooldown=0.32; b.kickAnim=0.95;
  const ball=G.ball;
  // élan de tacle vers l'avant (plus franc → on comble la distance)
  b.vx+=Math.cos(b.facing)*6.0; b.vy+=Math.sin(b.facing)*6.0;
  spawnDust(b.x+Math.cos(b.facing)*b.r, b.y+Math.sin(b.facing)*b.r, COL.white);
  audio.tackle();
  // récupérer un ballon libre proche (portée élargie)
  if(!ball.owner && dist(b,ball)<92){ ball.owner=b; ball.kickLock=4; G.shake=4; return; }
  // tacler un adversaire porteur dans le rayon (élargi)
  G.bots.forEach(o=>{
    if(o.side===b.side) return;
    if(dist(o,b)<90){
      if(o.role!=='keeper'){ o.stunned=0.7; const a=Math.atan2(o.y-b.y,o.x-b.x); o.vx+=Math.cos(a)*5.5; o.vy+=Math.sin(a)*5.5; }
      if(ball.owner===o || dist(b,ball)<96){
        const win = ball.owner ? clamp(0.70 + (b.model.defense - ball.owner.model.control)*0.045, 0.42, 0.97) : 0.92;
        if(Math.random()<win){ ball.owner=b; ball.kickLock=6; G.shake=8; flash('Récupération !'); }   // récupéré !
        else { ball.owner=null; ball.vx+=Math.cos(b.facing)*6; ball.vy+=Math.sin(b.facing)*6; ball.kickLock=4; } // dégagé
      }
    }
  });
}
/* dribble / passement de jambe : crochet latéral qui peut berner un défenseur */
function doFeint(b,mx,my){
  if(b.cooldown>0 || !hasOwnership(b)) return; b.cooldown=0.45;
  // direction du crochet : selon l'input latéral, sinon côté aléatoire
  let sideSign;
  const il=Math.hypot(mx,my);
  if(il>0.3){ const cross=Math.cos(b.facing)*my - Math.sin(b.facing)*mx; sideSign=cross>0?1:-1; }
  else sideSign = Math.random()<0.5?-1:1;
  const perp=b.facing + sideSign*Math.PI/2;
  // burst diagonal avant + latéral
  b.vx += Math.cos(b.facing)*1.6 + Math.cos(perp)*3.4;
  b.vy += Math.sin(b.facing)*1.6 + Math.sin(perp)*3.4;
  // les défenseurs proches devant sont bernés (légère perte de repère)
  G.bots.forEach(o=>{ if(o.side===b.side || o.role==='keeper') return;
    const d=dist(o,b); if(d<78){ const ahead=(o.x-b.x)*Math.cos(b.facing)+(o.y-b.y)*Math.sin(b.facing);
      if(ahead>-15){ o.stunned=Math.max(o.stunned,0.45); o.vx*=0.4; o.vy*=0.4; } } });
  audio.pass(); spawnBurst(b.x,b.y,b.team.color,8); flash('Crochet !');
}
function useSpecial(b){
  audio.special();
  G.shake=10;
  spawnBurst(b.x,b.y,b.team.color,26);
  switch(b.model.special){
    case 'striker': b.buffType='laser'; b.buff=4; flash('TIR LASER chargé !'); break;
    case 'sprinter': b.buffType='dash'; b.buff=2.5; b.vx*=2.4; b.vy*=2.4; b.stamina=1; flash('DASH OPÉRATOIRE'); break;
    case 'defender':
      G.bots.forEach(o=>{ if(o.side!==b.side && dist(o,b)<150){ const a=Math.atan2(o.y-b.y,o.x-b.x); o.vx+=Math.cos(a)*9;o.vy+=Math.sin(a)*9;o.stunned=0.7; }});
      flash('CHAMP STÉRILE'); break;
    case 'playmaker': // passe longue parfaite
      doPassLong(b,1); flash('PASSE CHIRURGICALE'); break;
    case 'keeper': // grand dégagement
      if(dist(b,G.ball)<160){ doShoot(b,1.4); } flash('BRAS TÉLESCOPIQUE'); break;
    case 'pivot': if(dist(b,G.ball)<120) doShoot(b,1.3); flash('FRAPPE PIVOT'); break;
    default: b.buffType='dash'; b.buff=3; b.stamina=1; flash('SURCHARGE'); break;
  }
}

/* =====================================================================
   PHYSIQUE
   ===================================================================== */
function integrateBot(b,dt){
  const fr = b.stunned>0?0.9:(b.slowMode?0.78:0.84);
  b.vx*=fr; b.vy*=fr;
  const baseMax = (3.2 + b.model.speed*0.28) * (b.speedMul||1);
  const max = b.buffType==='dash'?7.6*(b.speedMul||1)
            : b.slowMode? baseMax*0.55
            : b.sprintMode? baseMax*1.45
            : baseMax;
  const sp=Math.hypot(b.vx,b.vy);
  if(sp>max){ b.vx=b.vx/sp*max; b.vy=b.vy/sp*max; }
  b.x+=b.vx; b.y+=b.vy;
  b.x=clamp(b.x,PITCH.x+b.r-12,PITCH.x+PITCH.w-b.r+12);
  b.y=clamp(b.y,PITCH.y+b.r-6,PITCH.y+PITCH.h-b.r+6);
  // anim bras + décroissance du geste de frappe
  b.armPhase+=dt*(2+sp*0.4);
  if(b.kickAnim>0) b.kickAnim=Math.max(0,b.kickAnim-dt*3.4);
  // facing lissé vers vélocité si bouge
  if(sp>0.6 && b.role!=='keeper'){ const f=Math.atan2(b.vy,b.vx); b.facing=lerpAngle(b.facing,f,0.25); }
  // switch en attente (après passe)
  if(b.side==='A'&&G.pendingSwitchA){ G.pendingSwitchA.t-=dt; if(G.pendingSwitchA.t<=0){G.ctrlA=G.pendingSwitchA.to;G.pendingSwitchA=null;} }
}
function integrateBall(dt){
  const ball=G.ball;
  if(ball.kickLock>0)ball.kickLock--;
  // ---- hauteur (z) : ballon aérien des lobs/centres ----
  if(ball.z>0 || ball.vz!==0){
    ball.z += ball.vz; ball.vz -= 0.62;          // gravité
    if(ball.z<=0){ ball.z=0; ball.vz = (ball.vz<-4)? -ball.vz*0.38 : 0; if(Math.abs(ball.vz)<1.4)ball.vz=0; }
  }
  const airborne = ball.z>20;

  // possession / dribble (seulement au sol)
  if(ball.kickLock<=0 && !airborne){
    let owner=ball.owner;
    let near=null,nd=ball.r+32;
    G.bots.forEach(b=>{ const d=dist(b,ball); if(d<nd){nd=d;near=b;} });
    // possession plus collante : on garde la balle même en dribblant vite
    if(near && (near===ball.owner || Math.hypot(ball.vx,ball.vy)<9)) owner=near;
    ball.owner=owner;
  } else ball.owner=null;

  if(ball.owner){
    const b=ball.owner;
    const reach = b.slowMode? b.r+6 : b.r+10;     // dribble plus serré en mode lent
    const tx=b.x+Math.cos(b.facing)*reach, ty=b.y+Math.sin(b.facing)*reach;
    ball.x+=(tx-ball.x)*0.4; ball.y+=(ty-ball.y)*0.4;
    ball.vx=b.vx; ball.vy=b.vy; ball.z=0; ball.vz=0;
  } else {
    const air = airborne?0.997:0.985;             // moins de frottement en l'air
    ball.vx*=air; ball.vy*=air; ball.x+=ball.vx; ball.y+=ball.vy;
  }
  ball.spin*=0.96;
  // traînée (pour le ralenti)
  if(!ball.trail)ball.trail=[];
  ball.trail.push({x:ball.x,y:ball.y,z:ball.z||0});
  if(ball.trail.length>11)ball.trail.shift();

  // murs haut/bas
  if(ball.y<PITCH.y+ball.r){ ball.y=PITCH.y+ball.r; ball.vy*=-0.8; }
  if(ball.y>PITCH.y+PITCH.h-ball.r){ ball.y=PITCH.y+PITCH.h-ball.r; ball.vy*=-0.8; }
  // ARRÊT DU GARDIEN (capte les tirs vers la cage) → marquer est plus dur
  keeperTry();
  // buts / murs gauche-droite (but valable même sur une retombée < hauteur de cage)
  const inGoalY = ball.y>GOAL_TOP && ball.y<GOAL_BOT;
  if(ball.x<PITCH.x+ball.r){
    if(inGoalY && ball.z<90){ tryGoal('B', PITCH.x); return; }
    ball.x=PITCH.x+ball.r; ball.vx*=-0.8;
  }
  if(ball.x>PITCH.x+PITCH.w-ball.r){
    if(inGoalY && ball.z<90){ tryGoal('A', PITCH.x+PITCH.w); return; }
    ball.x=PITCH.x+PITCH.w-ball.r; ball.vx*=-0.8;
  }
}
/* valide le but : refusé si le tir vient de trop loin (milieu de terrain) */
function tryGoal(side, goalX){
  const ball=G.ball, LIMIT=PITCH.w*0.46;
  if(ball.lastKickSide===side && ball.lastKickX!=null && Math.abs(goalX-ball.lastKickX)>LIMIT){
    goalKick(side); return;                      // frappe de trop loin → dégagement
  }
  scoreGoal(side);
}
function goalKick(scoringSide){
  const defSide=scoringSide==='A'?'B':'A';
  const gk=teamBots(G,defSide).find(b=>b.role==='keeper');
  const ball=G.ball; ball.vx=ball.vy=ball.vz=0; ball.z=0; ball.kickLock=14;
  if(gk){ ball.x=gk.x; ball.y=gk.y; ball.owner=gk; } else { ball.x=W/2; ball.y=H/2; }
  ball.lastKickSide=null; flash('Trop loin !'); audio.tackle();
}
/* le gardien tente l'arrêt si le ballon file vers sa cage */
function keeperTry(){
  const ball=G.ball; if(ball.owner) return;
  ['A','B'].forEach(side=>{
    const gk=teamBots(G,side).find(b=>b.role==='keeper'); if(!gk) return;
    const ownGoalX = side==='A'?PITCH.x:PITCH.x+PITCH.w;
    const toward = side==='A'? ball.vx<-1 : ball.vx>1;
    const sp=Math.hypot(ball.vx,ball.vy);
    if(toward && Math.abs(ball.x-ownGoalX)<300 && ball.z<55 && sp>2){
      const d=dist(gk,ball);
      // portée d'arrêt selon le placement, la défense ET la difficulté
      const reach = (gk.r + ball.r + 26 + gk.model.defense*2.8) * (gk.kpMul||1);
      if(d<reach){
        // bien placé (proche) → capte ; sinon → repousse (rebond, ça relance le jeu)
        if(d<reach*0.45){ ball.owner=gk; ball.vx=ball.vy=ball.vz=0; ball.z=0; ball.kickLock=10; audio.tackle(); flash('Arrêt !'); }
        else { const a=Math.atan2(ball.y-gk.y, ball.x-gk.x)+(Math.random()-0.5)*0.5; const pw=7+Math.random()*3;
               ball.vx=Math.cos(a)*pw; ball.vy=Math.sin(a)*pw; ball.kickLock=8; audio.tackle(); flash('Repoussé !'); }
      }
    }
  });
}
function resolveBotCollisions(){
  for(let i=0;i<G.bots.length;i++)for(let j=i+1;j<G.bots.length;j++){
    const a=G.bots[i],b=G.bots[j];
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=a.r+b.r;
    if(d>0&&d<min){
      const nx=dx/d,ny=dy/d,push=(min-d)/2;
      a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;
      const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(rel<0){ a.vx+=nx*rel*0.5;a.vy+=ny*rel*0.5;b.vx-=nx*rel*0.5;b.vy-=ny*rel*0.5; }
    }
  }
}
function handleBallContacts(dt){
  const ball=G.ball;
  if(ball.z>20) return;                 // ballon en l'air : pas de contact au sol
  G.bots.forEach(b=>{
    const dx=ball.x-b.x,dy=ball.y-b.y,d=Math.hypot(dx,dy);
    if(d<b.r+ball.r && ball.kickLock<=0 && ball.owner!==b){
      const nx=dx/(d||1),ny=dy/(d||1);
      ball.x=b.x+nx*(b.r+ball.r); ball.y=b.y+ny*(b.r+ball.r);
      ball.vx+=nx*2.2+b.vx*0.6; ball.vy+=ny*2.2+b.vy*0.6;
    }
  });
}

/* =====================================================================
   BUTS / FIN
   ===================================================================== */
function scoreGoal(side){
  if(side==='A')G.scoreA++; else G.scoreB++;
  G.lastScorer=side;
  G.phase='goal'; G.goalTimer=2.6;
  G.shake=30; G.flashWhite=1; G.hitstop=0.12;     // impact appuyé sur le but
  // garder un bref ralenti sur l'instant du but, puis cooldown
  G.slowmoT=Math.max(G.slowmoT,0.55); G.slowScale=0.22; G.slowmoCd=2.0;
  // mémoriser l'action pour le replay (les ~95 dernières frames)
  G.replayBuf = G.history.slice(-95);
  audio.goal(); audio.shout(); audio.crowdCheer(); MUSIC_INTENSITY=1;  // chœur + commentaire + clameur + montée musicale
  const team= side==='A'?G.teamA:G.teamB;
  // point de rassemblement de la fête (proche du ballon, dans le terrain)
  const cx=clamp(G.ball.x,PITCH.x+140,PITCH.x+PITCH.w-140);
  const cy=clamp(G.ball.y,PITCH.y+90,PITCH.y+PITCH.h-90);
  G.cele={ side, team, x:cx, y:cy, t:0, fxCd:0 };
  // explosion de confettis + salve de fusées au-dessus du but
  const gx = side==='A'? PITCH.x+PITCH.w*0.74 : PITCH.x+PITCH.w*0.26;
  spawnConfetti(side==='A'?PITCH.x+PITCH.w:PITCH.x, team.color);
  if(R3 && R3.on) burstConfetti(side);            // confettis 3D festifs
  for(let i=0;i<6;i++) spawnFirework(gx+(Math.random()*280-140), PITCH.y+50+Math.random()*170, team.color);
  const ov=document.getElementById('overlay-goal');
  const gt=ov.querySelector('.goal-text');
  gt.style.color=team.color; gt.style.textShadow=`0 0 46px ${team.color}, 0 0 14px #fff`;
  ov.querySelector('.goal-sub').textContent=team.name+' marque !';
  ov.classList.remove('show'); void ov.offsetWidth;   // relance l'animation
  ov.classList.add('show');
  setTimeout(()=>ov.classList.remove('show'),2600);
  updateHUD();
}
/* animation pendant la phase de but : robots qui fêtent + fusées en boucle */
function updateCelebration(dt){
  const c=G.cele;
  if(c){
    c.t+=dt; c.fxCd-=dt;
    if(c.fxCd<=0){
      c.fxCd=0.20;
      const gx=c.side==='A'?PITCH.x+PITCH.w*0.74:PITCH.x+PITCH.w*0.26;
      spawnFirework(gx+(Math.random()*320-160), PITCH.y+40+Math.random()*190, c.team.color);
    }
    G.bots.forEach(b=>{
      if(b.side===c.side && b.role!=='keeper'){
        steer(b, c.x, c.y, 0.018);   // se rassemblent autour du buteur
        b.celebrate=true; b.armPhase+=dt*16;
      } else { b.celebrate=false; b.vx*=0.82; b.vy*=0.82; }
      integrateBot(b,dt);
    });
  }
  G.shake*=0.9;
  if(G.flashWhite>0)G.flashWhite-=dt*2.2;
  updateParticles(dt);
}
function spawnFirework(x,y,teamColor){
  const palette=[COL.amber,COL.green,'#FF5D8F','#5DA8FF','#FFE14D',teamColor||COL.white];
  const col=palette[(Math.random()*palette.length)|0];
  const n=24+(Math.random()*16|0);
  for(let i=0;i<n;i++){
    const a=Math.random()*6.283, s=2+Math.random()*5.5;
    G.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,
      life:0.8+Math.random()*0.6, max:1.4,
      color:Math.random()<0.28?'#FFFFFF':col, r:2+Math.random()*2.6, grav:true});
  }
}
function endMatch(){
  audio.whistleEnd();
  if(G.scoreA===G.scoreB){
    if(G.online){ if(G.online==='host'&&net.conn) try{net.conn.send({t:'over'});}catch(e){} finishMatch(null,null); return; }
    startShootout(); return;   // hors-ligne : tirs au but
  }
  if(G.online==='host'&&net.conn) try{net.conn.send({t:'over'});}catch(e){}
  finishMatch(G.scoreA>G.scoreB?'A':'B', null);
}
/* affiche le résultat final (winnerSide = 'A'/'B' ; so = état tirs au but ou null) */
function finishMatch(winnerSide, so){
  G.phase='end';
  const ov=document.getElementById('overlay-result');
  const a=G.scoreA, b=G.scoreB, ctx=G.cfg.context;
  document.getElementById('result-title').textContent =
    winnerSide ? (winnerSide==='A'?G.teamA:G.teamB).name+' l\'emporte !' : 'Match nul';
  document.getElementById('result-score').textContent=`${G.teamA.name}  ${a} — ${b}  ${G.teamB.name}`;
  document.getElementById('result-extra').textContent =
    so ? `Tirs au but : ${so.pa} — ${so.pb}` : (G.online ? 'Match en ligne terminé' : (G.humans===2 ? 'Duel local terminé' : ''));
  const btn=document.getElementById('result-next');
  const online=G.online;
  ov.classList.add('show');
  btn.onclick=()=>{
    ov.classList.remove('show');
    const sa=a, sb=b, won=winnerSide; const fctx=ctx;
    stopMatch();
    if(online){ netLeave(); show('menu'); return; }
    if(fctx.mode==='exhibition'){ show('menu'); }
    else { // championnat / coupe : enregistrer + avancer
      const fx=season.fixtures[fctx.fixtureIdx];
      const winnerId = won==='A'?fx[0]:fx[1];
      recordResult(fx[0],fx[1],sa,sb, (sa===sb)?winnerId:null);
      season.idx=fctx.fixtureIdx+1;
      advanceUntilMine();
      showTable();
    }
  };
}

/* =====================================================================
   TIRS AU BUT (séance de pénaltys en cas d'égalité)
   ===================================================================== */
const SO_GEO = { GX:W/2, GLINE:152, GW:430, GTOP:74, SX:W/2, SY:H-150, REACH:80 };
function startShootout(){
  audio.whistle();
  const p=PHRASES[SO_LANG]||PHRASES.fr;
  G.phase='shootout';
  G.so={ pa:0, pb:0, takenA:0, takenB:0, turn:'A', kicksA:[], kicksB:[],
    sub:'intro', t:1.6, winner:null,
    ball:null, shooter:null, keeper:null,
    reticleX:SO_GEO.GX, reticleY:SO_GEO.GLINE-30, power:0.15, powerDir:1,
    keeperX:SO_GEO.GX, keeperTarget:SO_GEO.GX, resultText:'', resultColor:'#fff', _aiAim:null, aiFireT:0 };
  document.getElementById('ctrl-hint').textContent =
    'Tireur : viser (stick/flèches) · Tir = frapper  |  Gardien : se déplacer pour plonger';
  updateHUD();
  document.getElementById('hud-half').textContent='Tirs au but';
  document.getElementById('hud-timer').textContent='—';
  audio.say(p.penalties, p.voice, 1.0, 1.2);
}
function soBot(side, asKeeper){
  const team = side==='A'?G.teamA:G.teamB;
  const model = asKeeper ? (team.squad.find(m=>m.special==='keeper')||team.squad[team.squad.length-1]) : team.squad[0];
  return { team, model, role:asKeeper?'keeper':'fwd', idx:0, r:26,
           facing:asKeeper?Math.PI/2:-Math.PI/2, armPhase:0, buff:0, buffType:null, stunned:0, celebrate:false, x:0,y:0,vx:0,vy:0 };
}
function soSetupKick(){
  const so=G.so, att=so.turn, def=att==='A'?'B':'A';
  so.shooter=soBot(att,false); so.shooter.x=SO_GEO.SX; so.shooter.y=SO_GEO.SY+46; so.shooter.facing=-Math.PI/2;
  so.keeper=soBot(def,true);   so.keeper.x=SO_GEO.GX;  so.keeper.y=SO_GEO.GLINE+16; so.keeper.facing=Math.PI/2;
  so.keeperX=SO_GEO.GX; so.keeperTarget=SO_GEO.GX;
  so.ball={ x:SO_GEO.SX, y:SO_GEO.SY, z:0, vx:0, vy:0, spin:0, r:13, tx:0, ty:0 };
  so.reticleX=SO_GEO.GX; so.reticleY=SO_GEO.GLINE-32; so.power=0.15; so.powerDir=1;
  so._aiAim=null; so.aiFireT=0.6+Math.random()*0.8;
  so.sub='aim';
}
function soHumanAttacker(){ const t=G.so.turn; return t==='A' || (t==='B' && G.humans===2); }
function soAttackerNo(){ return G.so.turn==='A'?1:2; }
function soHumanKeeper(){ const d=G.so.turn==='A'?'B':'A'; return d==='A' || (d==='B' && G.humans===2); }
function soKeeperNo(){ return (G.so.turn==='A'?'B':'A')==='A'?1:2; }
function shootoutDecided(so){
  const remA=Math.max(0,5-so.takenA), remB=Math.max(0,5-so.takenB);
  if(so.takenA<5 || so.takenB<5){
    if(so.pa > so.pb+remB) return true;
    if(so.pb > so.pa+remA) return true;
    return false;
  }
  return so.takenA===so.takenB && so.pa!==so.pb;   // mort subite
}
function shootoutStep(dt){
  const so=G.so;
  G.shake*=0.86;
  if(so.sub==='intro'){ so.t-=dt; if(so.t<=0) soSetupKick(); return; }

  if(so.sub==='aim'){
    // jauge de puissance qui oscille
    so.power+=so.powerDir*dt*1.25; if(so.power>=1){so.power=1;so.powerDir=-1;} if(so.power<=0.15){so.power=0.15;so.powerDir=1;}
    // gardien humain : pré-placement
    if(soHumanKeeper()){ const ik=playerInput(soKeeperNo());
      so.keeperTarget=clamp(SO_GEO.GX+ik.mx*(SO_GEO.GW*0.5), SO_GEO.GX-SO_GEO.GW/2+26, SO_GEO.GX+SO_GEO.GW/2-26); }
    // tireur
    if(soHumanAttacker()){
      const ia=playerInput(soAttackerNo());
      so.reticleX=clamp(so.reticleX+ia.mx*7.5, SO_GEO.GX-SO_GEO.GW/2+20, SO_GEO.GX+SO_GEO.GW/2-20);
      so.reticleY=clamp(so.reticleY+ia.my*5.5, SO_GEO.GLINE-SO_GEO.GTOP+10, SO_GEO.GLINE-8);
      if(ia.shootPressed || ia.passPressed) soFire();
    } else {
      if(!so._aiAim){ const sgn=Math.random()<0.5?-1:1;
        so._aiAim={ x:SO_GEO.GX + sgn*SO_GEO.GW*(0.18+Math.random()*0.22) + (Math.random()*40-20),
                    y:SO_GEO.GLINE-SO_GEO.GTOP+12 + Math.random()*(SO_GEO.GTOP-18) }; }
      so.reticleX+=(so._aiAim.x-so.reticleX)*0.10; so.reticleY+=(so._aiAim.y-so.reticleY)*0.10;
      so.aiFireT-=dt; if(so.aiFireT<=0){ so.power=0.7+Math.random()*0.3; soFire(); }
    }
    so.keeperX += (so.keeperTarget-so.keeperX)*0.16;
    return;
  }

  if(so.sub==='fly'){
    const b=so.ball; b.x+=b.vx; b.y+=b.vy; b.spin+=0.35;
    so.keeperX += (so.keeperTarget-so.keeperX)*0.30;
    if(b.y<=SO_GEO.GLINE) soResolve();
    return;
  }
  if(so.sub==='result'){ so.t-=dt; if(so.t<=0) soNext(); return; }
  if(so.sub==='celebrate'){ so.t-=dt; updateParticles(dt); if(so.t<=0) soNext(); return; }
  if(so.sub==='done'){ so.t-=dt; updateParticles(dt); if(so.t<=0){ finishMatch(so.winner, so); } return; }
}
function soFire(){
  const so=G.so; if(so.sub!=='aim') return;
  if(!soHumanKeeper()){ // IA devine un côté
    const r=Math.random();
    const guess = r<0.34? SO_GEO.GX-SO_GEO.GW*0.30 : r<0.67? SO_GEO.GX : SO_GEO.GX+SO_GEO.GW*0.30;
    so.keeperTarget = clamp(guess+(Math.random()*70-35), SO_GEO.GX-SO_GEO.GW/2+26, SO_GEO.GX+SO_GEO.GW/2-26);
  }
  const tx=so.reticleX, ty=so.reticleY;
  const frames = 28 - so.power*9;                 // plus puissant = plus rapide
  so.ball.vx=(tx-so.ball.x)/frames; so.ball.vy=(ty-so.ball.y)/frames;
  so.ball.tx=tx; so.ball.ty=ty;
  so.sub='fly'; audio.kick(); audio.impact(); G.shake=12;
}
function soResolve(){
  const so=G.so, b=so.ball, p=PHRASES[SO_LANG]||PHRASES.fr;
  b.x=b.tx; b.y=SO_GEO.GLINE;
  const onTarget = b.tx>SO_GEO.GX-SO_GEO.GW/2+6 && b.tx<SO_GEO.GX+SO_GEO.GW/2-6 && b.ty>SO_GEO.GLINE-SO_GEO.GTOP+2;
  let scored=false, saved=false;
  if(onTarget){
    let reach=SO_GEO.REACH; if(b.ty < SO_GEO.GLINE-SO_GEO.GTOP*0.55) reach*=0.6;  // lucarne plus dure à sortir
    if(Math.abs(b.tx-so.keeperX)<reach){ saved=true; so.keeperTarget=b.tx; }
    else scored=true;
  }
  const att=so.turn;
  if(scored){
    if(att==='A')so.pa++; else so.pb++; (att==='A'?so.kicksA:so.kicksB).push(1);
    so.resultText='GOAL !'; so.resultColor=COL.green; audio.shout(); G.shake=16;
    spawnFirework(b.tx, SO_GEO.GLINE-20, (att==='A'?G.teamA:G.teamB).color);
  } else {
    (att==='A'?so.kicksA:so.kicksB).push(0);
    so.resultText = saved? p.save : p.miss; so.resultColor= saved?'#5DA8FF':'#FF6B6B';
    audio.say(saved?p.save:p.miss, p.voice, 1.05, 1.3); audio.tackle();
  }
  if(att==='A')so.takenA++; else so.takenB++;
  so.sub='result'; so.t=1.5;
}
function soNext(){
  const so=G.so;
  if(shootoutDecided(so)){
    so.winner = so.pa>so.pb?'A':'B';
    so.resultText = (so.winner==='A'?G.teamA:G.teamB).name+' !';
    so.resultColor = COL.amber;
    so.sub='done'; so.t=2.6;
    spawnConfetti(SO_GEO.GX, (so.winner==='A'?G.teamA:G.teamB).color);
    audio.goal(); audio.shout();
    return;
  }
  so.turn = so.turn==='A'?'B':'A';
  soSetupKick();
}

/* ---- rendu de la séance de tirs au but ---- */
function drawShootout(){
  const so=G.so;
  ctx.save();
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0E5A4E'); g.addColorStop(1,'#0A4A40');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  const sx=(Math.random()-.5)*G.shake, sy=(Math.random()-.5)*G.shake; ctx.translate(sx,sy);
  // surface + arc + point
  ctx.strokeStyle='rgba(232,241,252,0.65)'; ctx.lineWidth=3;
  ctx.strokeRect(SO_GEO.GX-300, SO_GEO.GLINE, 600, 340);
  ctx.beginPath(); ctx.arc(SO_GEO.GX, SO_GEO.GLINE+340, 90, Math.PI*1.18, Math.PI*1.82); ctx.stroke();
  ctx.fillStyle='#E8F1FC'; ctx.beginPath(); ctx.arc(SO_GEO.SX, SO_GEO.SY, 4, 0, 7); ctx.fill();
  drawSoGoal();
  if(so.keeper){ so.keeper.x=so.keeperX; drawRobot(so.keeper, false); }
  if(so.shooter) drawRobot(so.shooter, so.sub==='aim');
  if(so.ball && (so.sub==='fly'||so.sub==='aim')) drawBall(false, so.ball);
  // réticule + jauge de puissance (tireur humain en visée)
  if(so.sub==='aim' && soHumanAttacker()){ drawSoReticle(so); }
  // particules (fusées de but de penalty)
  drawParticles();
  ctx.restore();
  if(so.sub==='aim' && soHumanAttacker()) drawSoPowerBar(so);
  drawSoHUD(so);
}
function drawSoGoal(){
  const L=SO_GEO.GX-SO_GEO.GW/2, R=SO_GEO.GX+SO_GEO.GW/2, top=SO_GEO.GLINE-SO_GEO.GTOP, y=SO_GEO.GLINE;
  // filet
  ctx.strokeStyle='rgba(255,255,255,0.18)'; ctx.lineWidth=1;
  for(let x=L; x<=R; x+=16){ ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,y); ctx.stroke(); }
  for(let yy=top; yy<=y; yy+=14){ ctx.beginPath(); ctx.moveTo(L,yy); ctx.lineTo(R,yy); ctx.stroke(); }
  // poteaux + barre ambre
  ctx.strokeStyle=COL.amber; ctx.lineWidth=6; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(L,y); ctx.lineTo(L,top); ctx.lineTo(R,top); ctx.lineTo(R,y); ctx.stroke();
}
function drawSoReticle(so){
  ctx.save(); ctx.translate(so.reticleX, so.reticleY);
  ctx.strokeStyle=COL.amber; ctx.lineWidth=2.5; ctx.shadowColor='rgba(245,166,35,.8)'; ctx.shadowBlur=10;
  ctx.beginPath(); ctx.arc(0,0,13,0,7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-19,0);ctx.lineTo(-6,0); ctx.moveTo(6,0);ctx.lineTo(19,0);
  ctx.moveTo(0,-19);ctx.lineTo(0,-6); ctx.moveTo(0,6);ctx.lineTo(0,19); ctx.stroke();
  ctx.restore();
}
function drawSoPowerBar(so){
  const x=W-70, y=H/2-120, w=16, h=240;
  ctx.fillStyle='rgba(0,0,0,0.45)'; roundRectPath(x-2,y-2,w+4,h+4,6); ctx.fill();
  const ph=h*so.power;
  const grd=ctx.createLinearGradient(0,y+h,0,y); grd.addColorStop(0,'#2ED8A0'); grd.addColorStop(0.6,'#F5A623'); grd.addColorStop(1,'#FF5D5D');
  ctx.fillStyle=grd; roundRectPath(x,y+h-ph,w,ph,5); ctx.fill();
  ctx.fillStyle=COL.muted; ctx.font='600 12px Rajdhani, sans-serif'; ctx.textAlign='center';
  ctx.fillText('PUISSANCE', x+w/2, y+h+22);
}
function drawSoHUD(so){
  // titre
  ctx.fillStyle=COL.amber; ctx.font='900 24px Orbitron, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('TIRS AU BUT', W/2, 30);
  // pastilles de chaque équipe
  const drawDots=(kicks, cx, cy, color)=>{
    for(let i=0;i<5;i++){ const dx=cx+(i-2)*26;
      const v=kicks[i];
      ctx.beginPath(); ctx.arc(dx,cy,8,0,7);
      if(v===1){ ctx.fillStyle=color; ctx.fill(); }
      else if(v===0){ ctx.strokeStyle='#FF6B6B'; ctx.lineWidth=2.5; ctx.stroke();
        ctx.strokeStyle='#FF6B6B'; ctx.beginPath(); ctx.moveTo(dx-4,cy-4);ctx.lineTo(dx+4,cy+4);ctx.moveTo(dx+4,cy-4);ctx.lineTo(dx-4,cy+4);ctx.stroke(); }
      else { ctx.strokeStyle='rgba(255,255,255,0.3)'; ctx.lineWidth=2; ctx.stroke(); }
    }
  };
  ctx.fillStyle=COL.white; ctx.font='700 18px Orbitron'; ctx.textAlign='right';
  ctx.fillText(G.teamA.name, W/2-110, 64);
  drawDots(so.kicksA, W/2+20, 64, G.teamA.color);
  ctx.textAlign='right'; ctx.fillStyle=COL.white;
  ctx.fillText(G.teamB.name, W/2-110, 92);
  drawDots(so.kicksB, W/2+20, 92, G.teamB.color);
  // score chiffré
  ctx.textAlign='center'; ctx.fillStyle=COL.amber; ctx.font='900 30px Orbitron';
  ctx.fillText(so.pa+' - '+so.pb, W/2+200, 78);
  // indication de tour / résultat
  if(so.sub==='result'||so.sub==='done'){
    ctx.font='900 56px Orbitron'; ctx.fillStyle=so.resultColor;
    ctx.shadowColor=so.resultColor; ctx.shadowBlur=24; ctx.textAlign='center';
    ctx.fillText(so.resultText, W/2, SO_GEO.GLINE+200); ctx.shadowBlur=0;
  } else if(so.sub==='aim'){
    const attName=(so.turn==='A'?G.teamA:G.teamB).name;
    const role = soHumanAttacker()? 'À toi de tirer' : (soHumanKeeper()? 'Arrête le penalty !' : 'Au tour de '+attName);
    ctx.font='700 22px Rajdhani'; ctx.fillStyle=COL.ice; ctx.textAlign='center';
    ctx.fillText(role, W/2, SO_GEO.GLINE+200);
  }
}

/* =====================================================================
   PARTICULES / FX
   ===================================================================== */
function spawnDust(x,y,color){ for(let i=0;i<6;i++)G.particles.push({x,y,vx:(Math.random()-.5)*3,vy:(Math.random()-.5)*3,life:.4,max:.4,color,r:3}); }
function spawnBurst(x,y,color,n){ for(let i=0;i<n;i++){const a=Math.random()*6.28,s=2+Math.random()*4;G.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.7,max:.7,color,r:4});} }
function spawnConfetti(x,color){ for(let i=0;i<80;i++){G.particles.push({x:x+(Math.random()*200-100),y:H/2+(Math.random()*200-100),vx:(Math.random()-.5)*6,vy:(Math.random()-.5)*6-3,life:1.4,max:1.4,color:Math.random()<.5?color:COL.amber,r:3+Math.random()*4,grav:true});} }
function updateParticles(dt){
  for(let i=G.particles.length-1;i>=0;i--){const p=G.particles[i];
    p.x+=p.vx;p.y+=p.vy;if(p.grav)p.vy+=0.25;p.vx*=.97;p.vy*=.97;p.life-=dt;
    if(p.life<=0)G.particles.splice(i,1);}
}
function flash(text){ G.msg=text; G.msgTimer=1.6; }

/* =====================================================================
   PAUSE
   ===================================================================== */
function togglePause(){
  if(!G || G.phase==='end' || G.online) return;   // pas de pause en ligne
  G.paused=!G.paused;
  document.getElementById('overlay-pause').classList.toggle('show',G.paused);
}
document.getElementById('resume').onclick=()=>togglePause();
document.getElementById('quit-match').onclick=()=>{
  document.getElementById('overlay-pause').classList.remove('show');
  stopMatch();
  if(G && (G.cfg.context.mode==='championship'||G.cfg.context.mode==='cup')) showTable();
  else show('menu');
};

/* =====================================================================
   RENDU
   ===================================================================== */
function render(){
  if(G.online==='guest'){ if(R3.on)set3DActive(false); drawGuest(); return; }
  // 3D pour jeu/but/replay/tirs au but ; 2D = repli
  const p=G.phase;
  const want3D = RENDER3D && three3DAvailable() && (p==='play'||p==='kickoff'||p==='goal'||p==='replay'||p==='shootout');
  if(want3D!==R3.on) set3DActive(want3D);
  if(R3.on){ if(p==='shootout') renderShootout3D(); else render3D(); return; }
  if(G.phase==='shootout'){ drawShootout(); return; }
  ctx.save();
  ctx.clearRect(0,0,W,H);
  // source de la scène : live ou instantané de replay
  const replaying = G.phase==='replay' && G.rep;
  const frame = replaying ? G.rep.frames[clamp(Math.floor(G.rep.i),0,G.rep.frames.length-1)] : null;
  const ball = replaying ? frame.ball : G.ball;
  const bots = replaying ? frame.bots : G.bots;
  // screen shake
  const sx=(Math.random()-.5)*G.shake, sy=(Math.random()-.5)*G.shake;
  ctx.translate(sx,sy);
  // ---- caméra : zoom/suivi pendant ralenti, but, et replay ----
  const slowing = G.slowmoT>0;
  const goalBeat = G.phase==='goal' && G.cele && G.cele.t<0.6;
  const tZoom = replaying?1.18 : slowing?1.22 : goalBeat?1.12 : 1;
  const tfx = (tZoom>1)? ball.x : W/2;
  const tfy = (tZoom>1)? ball.y : H/2;
  const k = replaying?0.2:0.12;
  G.camZoom += (tZoom-G.camZoom)*k;
  G.camFx += (tfx-G.camFx)*k; G.camFy += (tfy-G.camFy)*k;
  if(G.camZoom>1.002){ ctx.translate(G.camFx,G.camFy); ctx.scale(G.camZoom,G.camZoom); ctx.translate(-G.camFx,-G.camFy); }

  drawPitch();
  // ombres puis robots triés par y
  const sorted=[...bots].sort((a,b)=>a.y-b.y);
  drawBall(true, ball);
  sorted.forEach(b=>{
    let controlled;
    if(replaying) controlled=b.ctrl;
    else { const ca=b.side==='A'&&teamBots(G,'A')[G.ctrlA]===b;
           const cb=b.side==='B'&&teamBots(G,'B')[G.ctrlB]===b && G.humans===2; controlled=ca||cb; }
    drawRobot(b, controlled);
  });
  if(slowing) drawBallTrail();
  drawBall(false, ball);
  if(!replaying) drawAimIndicators();
  drawParticles();
  drawFlash();
  if(G.phase==='kickoff')drawCountdown();
  // flash blanc lumineux au moment du but
  if(G.flashWhite>0){ ctx.fillStyle=`rgba(255,255,255,${Math.min(0.55,G.flashWhite*0.55)})`; ctx.fillRect(-200,-200,W+400,H+400); }
  ctx.restore();
  // overlays en espace écran (hors zoom)
  if(G.slowmoT>0) drawSlowmoOverlay();
  if(replaying) drawReplayOverlay();
}
/* habillage du replay : letterbox + badge REPLAY + progression */
function drawReplayOverlay(){
  const barH=Math.min(58,H*0.085);
  ctx.fillStyle='rgba(0,0,0,0.55)';
  ctx.fillRect(0,0,W,barH); ctx.fillRect(0,H-barH,W,barH);
  const blink=0.55+0.45*Math.sin(performance.now()/170);
  ctx.globalAlpha=blink;
  ctx.fillStyle=COL.amber; ctx.font='900 26px Orbitron, sans-serif'; ctx.textAlign='left'; ctx.textBaseline='middle';
  ctx.fillText('⟲ REPLAY', 28, barH/2);
  ctx.globalAlpha=1;
  const p=clamp(G.rep.i/(G.rep.frames.length-1),0,1);
  ctx.fillStyle='rgba(255,255,255,0.22)'; ctx.fillRect(28,H-barH/2-2,W-56,4);
  ctx.fillStyle=COL.amber; ctx.fillRect(28,H-barH/2-2,(W-56)*p,4);
  ctx.fillStyle='rgba(232,241,252,0.75)'; ctx.font='600 16px Rajdhani, sans-serif'; ctx.textAlign='right';
  ctx.fillText('Passer ▸  (tir · passe · tacle)', W-28, barH/2);
}
/* traînée du ballon pendant le ralenti */
function drawBallTrail(){
  const tr=G.ball.trail; if(!tr)return;
  for(let i=0;i<tr.length;i++){ const p=tr[i], a=(i/tr.length)*0.35;
    ctx.fillStyle=`rgba(255,255,255,${a})`;
    ctx.beginPath();ctx.arc(p.x,p.y-(p.z||0), G.ball.r*(0.45+0.5*i/tr.length),0,7);ctx.fill();
  }
}
/* vignette + bandeau "AU RALENTI" */
function drawSlowmoOverlay(){
  const a=clamp(G.slowmoT,0,1);
  const g=ctx.createRadialGradient(W/2,H/2,H*0.30,W/2,H/2,H*0.78);
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(5,8,16,${0.55*a})`);
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=Math.min(1,a*1.6);
  ctx.font='900 26px Orbitron, sans-serif'; ctx.textAlign='center';
  ctx.fillStyle=COL.amber; ctx.shadowColor='rgba(245,166,35,.85)'; ctx.shadowBlur=18;
  ctx.fillText('▶▶  AU RALENTI', W/2, 46);
  ctx.shadowBlur=0; ctx.globalAlpha=1;
}

/* indicateurs de visée (flèche) + puissance (jauge) pour les robots contrôlés */
function drawAimIndicators(){
  if(G.phase!=='play')return;
  const list=[teamBots(G,'A')[G.ctrlA]];
  if(G.humans===2) list.push(teamBots(G,'B')[G.ctrlB]);
  list.forEach(bot=>{ if(!bot)return;
    const ang=bot.facing;
    // --- TIR : flèche de visée + jauge de puissance ---
    const ch=bot.charge||0;
    if(ch>0.02){
      const len=36+ch*120;
      const sx=bot.x+Math.cos(ang)*(bot.r+6), sy=bot.y+Math.sin(ang)*(bot.r+6);
      const ex=bot.x+Math.cos(ang)*len, ey=bot.y+Math.sin(ang)*len;
      ctx.save();
      ctx.strokeStyle=hexA(COL.amber,0.9);ctx.lineWidth=4;ctx.setLineDash([9,7]);ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle=COL.amber;ctx.translate(ex,ey);ctx.rotate(ang);
      ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-9,-7);ctx.lineTo(-9,7);ctx.closePath();ctx.fill();
      ctx.restore();
      drawMiniBar(bot.x,bot.y-bot.r-16,ch,COL.amber,'TIR');
    }
    // --- PASSE LONGUE : arc de charge vert autour du robot ---
    const ph=bot.passHold||0;
    if(ph>0.06){
      const p=clamp(ph/0.6,0,1);
      ctx.save();ctx.strokeStyle=hexA(COL.green,0.95);ctx.lineWidth=3.5;ctx.lineCap='round';
      ctx.beginPath();ctx.arc(bot.x,bot.y,bot.r+9,-Math.PI/2,-Math.PI/2+p*6.283);ctx.stroke();ctx.restore();
    }
  });
}
function drawMiniBar(x,y,v,color,label){
  const w=48,h=6;
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,0.55)';roundRectPath(x-w/2-2,y-2,w+4,h+4,3);ctx.fill();
  ctx.fillStyle=color;roundRectPath(x-w/2,y,w*clamp(v,0,1),h,3);ctx.fill();
  ctx.restore();
}

function drawPitch(){
  // gazon dégradé
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#0E5A4E'); g.addColorStop(1,'#0A4A40');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // bandes
  ctx.fillStyle='rgba(255,255,255,0.03)';
  for(let i=0;i<10;i++){ if(i%2===0)ctx.fillRect(PITCH.x+i*PITCH.w/10,PITCH.y,PITCH.w/10,PITCH.h); }
  // contour
  ctx.strokeStyle='rgba(232,241,252,0.85)'; ctx.lineWidth=3;
  ctx.strokeRect(PITCH.x,PITCH.y,PITCH.w,PITCH.h);
  // ligne médiane
  ctx.beginPath();ctx.moveTo(W/2,PITCH.y);ctx.lineTo(W/2,PITCH.y+PITCH.h);ctx.stroke();
  // rond central
  ctx.beginPath();ctx.arc(W/2,H/2,84,0,7);ctx.stroke();
  ctx.fillStyle='rgba(232,241,252,0.85)';ctx.beginPath();ctx.arc(W/2,H/2,5,0,7);ctx.fill();
  // surfaces
  const pa=150;
  ctx.strokeRect(PITCH.x,H/2-pa/2*1.6,150,pa*1.6);
  ctx.strokeRect(PITCH.x+PITCH.w-150,H/2-pa/2*1.6,150,pa*1.6);
  // buts (cages)
  drawGoal(PITCH.x,true); drawGoal(PITCH.x+PITCH.w,false);
  // logo central discret
  ctx.globalAlpha=0.10; drawLogoMark(W/2,H/2,60); ctx.globalAlpha=1;
}
function drawGoal(x,left){
  ctx.save();
  ctx.strokeStyle=COL.amber; ctx.lineWidth=5;
  const depth=22, dir=left?-1:1;
  ctx.beginPath();
  ctx.moveTo(x,GOAL_TOP); ctx.lineTo(x+dir*depth,GOAL_TOP);
  ctx.lineTo(x+dir*depth,GOAL_BOT); ctx.lineTo(x,GOAL_BOT);
  ctx.stroke();
  // filet
  ctx.strokeStyle='rgba(255,255,255,0.25)';ctx.lineWidth=1;
  for(let y=GOAL_TOP;y<=GOAL_BOT;y+=10){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dir*depth,y);ctx.stroke();}
  for(let d=0;d<=depth;d+=8){ctx.beginPath();ctx.moveTo(x+dir*d,GOAL_TOP);ctx.lineTo(x+dir*d,GOAL_BOT);ctx.stroke();}
  ctx.restore();
}

/* ---- BALLON ---- */
function drawBall(shadowOnly, ballArg){
  const ball=ballArg||G.ball;
  const z=ball.z||0;
  if(shadowOnly){
    const sc=clamp(1-z*0.004,0.45,1);
    ctx.fillStyle=`rgba(0,0,0,${0.28*sc})`;
    ctx.beginPath();ctx.ellipse(ball.x+3,ball.y+ball.r+4,ball.r*0.9*sc,ball.r*0.4*sc,0,0,7);ctx.fill();
    return;
  }
  // léger grossissement en altitude (effet de rapprochement)
  const r=ball.r*(1+z*0.0018);
  ctx.save();ctx.translate(ball.x,ball.y-z);
  // volume sphérique : lumière en haut-gauche
  let g=ctx.createRadialGradient(-r*0.36,-r*0.42,r*0.12, 0,0,r*1.06);
  g.addColorStop(0,'#ffffff'); g.addColorStop(0.5,'#eef2f7'); g.addColorStop(1,'#9aabc0');
  ctx.fillStyle=g; ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();
  // panneaux du ballon (clippés à la sphère, suivent la rotation)
  ctx.save(); ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.clip();
  ctx.rotate(ball.spin*3);
  ctx.fillStyle='#1A2138';
  const poly=(cx,cy,rr,rot)=>{ctx.beginPath();for(let i=0;i<5;i++){const a=rot+i*1.2566;const X=cx+Math.cos(a)*rr,Y=cy+Math.sin(a)*rr;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}ctx.closePath();ctx.fill();};
  poly(0,0,r*0.40,-Math.PI/2);                                   // pentagone central
  for(let i=0;i<5;i++){const a=-Math.PI/2+i*1.2566; poly(Math.cos(a)*r*0.82,Math.sin(a)*r*0.82,r*0.20,a+Math.PI);}
  ctx.restore();
  // occlusion bas-droite (donne le galbe)
  let s=ctx.createRadialGradient(r*0.5,r*0.55,r*0.1, r*0.2,r*0.2,r*1.35);
  s.addColorStop(0,'rgba(15,22,40,0)'); s.addColorStop(1,'rgba(15,22,40,0.5)');
  ctx.fillStyle=s; ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();
  // contour
  ctx.strokeStyle='rgba(70,85,110,0.5)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.stroke();
  // reflet spéculaire
  ctx.fillStyle='rgba(255,255,255,0.9)';
  ctx.beginPath();ctx.ellipse(-r*0.34,-r*0.40,r*0.24,r*0.15,-0.6,0,7);ctx.fill();
  ctx.restore();
}

/* ---- ROBOT SURGEONE (vue 3/4 dessus) ----
   base navy roulante + bras articulé blanc + tête lumineuse (liseré vert),
   anneau couleur d'équipe au sol, emblème ville.
*/
function capsule(x1,y1,x2,y2,w,fill){
  ctx.lineCap='round'; ctx.lineWidth=w; ctx.strokeStyle=fill;
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
/* segment de bras cylindrique : ombre + corps + reflet décalé (volume) */
function armSeg(x1,y1,x2,y2,w){
  capsule(x1,y1,x2,y2,w,'#9AAAC0');           // ombre/contour
  capsule(x1,y1,x2,y2,w-2,'#E7EEF7');          // corps blanc
  const a=Math.atan2(y2-y1,x2-x1), px=Math.cos(a-Math.PI/2)*w*0.20, py=Math.sin(a-Math.PI/2)*w*0.20;
  capsule(x1+px,y1+py,x2+px,y2+py, Math.max(1.5,w*0.30),'rgba(255,255,255,0.8)'); // reflet
}
/* articulation = petite sphère avec anneau LED */
function ledJoint(x,y,r,ring,glow){
  const g=ctx.createRadialGradient(x-r*0.4,y-r*0.4,r*0.2,x,y,r);
  g.addColorStop(0,'#FFFFFF');g.addColorStop(1,'#AEBCD0');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  if(glow){ctx.shadowColor=ring;ctx.shadowBlur=8;}
  ctx.strokeStyle=ring;ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(x,y,r-0.8,0,7);ctx.stroke();
  ctx.shadowBlur=0;
}
function drawRobot(b,controlled){
  const R=b.r;
  // saut de célébration + fente de frappe
  const hop = (b.celebrate && G.cele)? Math.abs(Math.sin((G.cele.t + b.idx*0.35)*7.5))*10 : 0;
  const kp = Math.sin(Math.min(1,b.kickAnim||0)*Math.PI);
  ctx.save();ctx.translate(b.x+Math.cos(b.facing)*kp*7, b.y-hop+Math.sin(b.facing)*kp*7);
  // ombre (reste au sol → compensée par le saut)
  const ssc=Math.max(0.45,1-hop*0.035);
  ctx.fillStyle=`rgba(0,0,0,${0.30*ssc})`;
  ctx.beginPath();ctx.ellipse(0,R*0.95+hop,R*1.1*ssc,R*0.46*ssc,0,0,7);ctx.fill();

  // anneau couleur d'équipe / sélection au sol
  ctx.lineWidth=4;
  ctx.strokeStyle=controlled?COL.amber:hexA(b.kit||b.team.color,0.92);
  ctx.beginPath();ctx.arc(0,R*0.6,R*1.0,0,7);ctx.stroke();
  if(controlled){
    ctx.strokeStyle=hexA(COL.amber,0.5);ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,R*0.6,R*1.25+Math.sin(performance.now()/200)*2,0,7);ctx.stroke();
  }
  if(b.stunned>0){ ctx.strokeStyle='rgba(255,80,80,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,R+3,0,7);ctx.stroke(); }

  // ===== CHARIOT MOBILE SURGEONE — volume pseudo-3D =====
  const baseW=R*1.86, bodyTop=-R*0.08, bodyH=R*1.20, bodyBot=bodyTop+bodyH;
  const deckH=R*0.52, deckTop=bodyTop-deckH*0.74, dW=baseW-R*0.20;
  // roulettes : arrière (haut, petites) + avant (bas, plus grosses)
  const wheel=(wx,wy,rr)=>{ctx.fillStyle='#111726';ctx.beginPath();ctx.arc(wx,wy+1,rr,0,7);ctx.fill();
    const wg2=ctx.createRadialGradient(wx-rr*0.4,wy-rr*0.4,1,wx,wy,rr);wg2.addColorStop(0,'#E6ECF4');wg2.addColorStop(1,'#9AA7B8');
    ctx.fillStyle=wg2;ctx.beginPath();ctx.arc(wx,wy,rr,0,7);ctx.fill();};
  wheel(-baseW/2+6,bodyBot-3,2.8); wheel(baseW/2-6,bodyBot-3,2.8);
  wheel(-baseW/2+3,bodyBot+4,3.6); wheel(baseW/2-3,bodyBot+4,3.6);
  // châssis sombre (socle, donne l'assise)
  ctx.fillStyle='#0B0F1C';
  roundRectPath(-baseW/2+2, bodyBot-R*0.16, baseW-4, R*0.26, 5); ctx.fill();
  // corps (face) navy — galbe horizontal (cylindre/boîte)
  roundRectPath(-baseW/2, bodyTop, baseW, bodyH, 7);
  const bg=ctx.createLinearGradient(-baseW/2,0,baseW/2,0);
  bg.addColorStop(0,'#3B4A72'); bg.addColorStop(0.45,'#232C49'); bg.addColorStop(1,'#0F152A');
  ctx.fillStyle=bg; ctx.fill();
  // ombrage vertical (lumière en haut, ombre en bas)
  roundRectPath(-baseW/2, bodyTop, baseW, bodyH, 7);
  const vg=ctx.createLinearGradient(0,bodyTop,0,bodyBot);
  vg.addColorStop(0,'rgba(255,255,255,0.14)'); vg.addColorStop(0.28,'rgba(255,255,255,0)'); vg.addColorStop(1,'rgba(0,0,0,0.38)');
  ctx.fillStyle=vg; ctx.fill();
  // LED vert vertical (arête gauche)
  ctx.shadowColor=COL.green;ctx.shadowBlur=7;
  ctx.fillStyle=COL.green;roundRectPath(-baseW/2+3, bodyTop+bodyH*0.30, 3.4, bodyH*0.5, 2);ctx.fill();
  ctx.shadowBlur=0;
  // bandeau couleur équipe
  ctx.fillStyle=hexA(b.kit||b.team.color,0.95);
  roundRectPath(-baseW/2+6, bodyTop+bodyH*0.16, baseW-12, 5, 2);ctx.fill();
  // emblème "S" ambre + point
  ctx.fillStyle=COL.amber;ctx.font='900 12px Orbitron, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('S', -2, bodyTop+bodyH*0.60);
  ctx.beginPath();ctx.arc(7, bodyTop+bodyH*0.60, 1.6, 0, 7);ctx.fill();
  // ===== DECK (face supérieure blanche, posée au-dessus → effet 3D) =====
  roundRectPath(-dW/2, deckTop, dW, deckH, 6);
  const wg=ctx.createLinearGradient(0,deckTop,0,deckTop+deckH);
  wg.addColorStop(0,'#FFFFFF'); wg.addColorStop(1,'#C5D0DF');
  ctx.fillStyle=wg; ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.55)';ctx.lineWidth=1; // arête avant lumineuse
  ctx.beginPath();ctx.moveTo(-dW/2+4,deckTop+1);ctx.lineTo(dW/2-4,deckTop+1);ctx.stroke();
  // petit écran de console sur le deck
  ctx.fillStyle='#161C30';roundRectPath(-dW*0.20,deckTop+deckH*0.26,dW*0.40,deckH*0.5,2);ctx.fill();
  ctx.fillStyle='rgba(46,216,160,0.55)';roundRectPath(-dW*0.17,deckTop+deckH*0.34,dW*0.34,deckH*0.16,1);ctx.fill();

  // ===== BRAS COBOT BLANC (volume + anneaux LED) =====
  const ang=b.facing, ring=controlled?COL.amber:COL.green;
  const L1=R*0.70, L2=R*0.62;
  const wob=Math.sin(b.armPhase)*0.16;
  const sx=0, sy=deckTop+deckH*0.3;                       // épaule sur le deck
  const ex=sx+Math.cos(ang)*L1, ey=sy+Math.sin(ang)*L1 - R*0.40; // coude relevé
  const wx=ex+Math.cos(ang+wob)*L2, wy=ey+Math.sin(ang+wob)*L2;  // poignet
  armSeg(sx,sy,ex,ey,11);
  ledJoint(sx,sy,5.5,ring,false);
  armSeg(ex,ey,wx,wy,9);
  ledJoint(ex,ey,5,ring,true);
  ledJoint(wx,wy,4.5,ring,true);
  // effecteur lumineux
  ctx.fillStyle=ring;ctx.shadowColor=ring;ctx.shadowBlur=12;
  ctx.beginPath();ctx.arc(wx,wy,2.6,0,7);ctx.fill();ctx.shadowBlur=0;

  // aura de buff
  if(b.buff>0){
    ctx.strokeStyle=hexA(b.buffType==='laser'?COL.amber:COL.green,0.6);
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,R*0.4,R+6,0,7);ctx.stroke();
  }
  ctx.restore();
}

/* icône robot SurgeOne (menus/thumbs) — même langage visuel que le terrain */
function drawRobotIcon(g,x,y,r,color,model){
  g.save();g.translate(x,y);
  g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(0,r*0.92,r*0.95,r*0.36,0,0,7);g.fill();
  const bw=r*1.7,bh=r*1.3,top=-r*0.2,bot=top+bh;
  // roulettes
  g.fillStyle='#D7DEE8';
  [[-bw/2+3,top+4],[bw/2-3,top+4],[-bw/2+3,bot-2],[bw/2-3,bot-2]].forEach(([wx,wy])=>{g.beginPath();g.arc(wx,wy,3,0,7);g.fill();});
  // corps navy
  roundRectPathG(g,-bw/2,top,bw,bh,6);
  const bg=g.createLinearGradient(0,top,0,bot);bg.addColorStop(0,'#3A4466');bg.addColorStop(1,'#141A2E');
  g.fillStyle=bg;g.fill();
  // deck blanc
  roundRectPathG(g,-bw/2+2,top-5,bw-4,bh*0.4,5);
  g.fillStyle='#EEF3F9';g.fill();
  // bandeau couleur + LED vert
  g.fillStyle=color;g.fillRect(-bw/2+4,top+bh*0.40,bw-8,4);
  g.fillStyle=COL.green;g.fillRect(-bw/2+3,top+bh*0.5,3,bh*0.38);
  // emblème S
  g.fillStyle=COL.amber;g.font='900 11px Orbitron, sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText('S',0,top+bh*0.68);
  // bras cobot + anneaux verts
  const ex=r*0.5,ey=-r*0.45, wx=r*0.95,wy=-r*0.72;
  g.lineCap='round';g.strokeStyle='#E7EEF7';g.lineWidth=5.5;
  g.beginPath();g.moveTo(0,top);g.lineTo(ex,ey);g.stroke();
  g.lineWidth=4.5;g.beginPath();g.moveTo(ex,ey);g.lineTo(wx,wy);g.stroke();
  [[0,top],[ex,ey],[wx,wy]].forEach(([jx,jy])=>{g.fillStyle='#F2F6FB';g.beginPath();g.arc(jx,jy,3.4,0,7);g.fill();
    g.strokeStyle=COL.green;g.lineWidth=1.8;g.beginPath();g.arc(jx,jy,2.8,0,7);g.stroke();});
  g.fillStyle=COL.green;g.beginPath();g.arc(wx,wy,1.8,0,7);g.fill();
  g.restore();
}

function drawParticles(){
  G.particles.forEach(p=>{
    ctx.globalAlpha=Math.max(0,p.life/p.max);
    ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();
  });
  ctx.globalAlpha=1;
}
function drawFlash(){
  if(G.msgTimer>0){
    ctx.save();
    const a=Math.min(1,G.msgTimer);
    ctx.globalAlpha=a;
    ctx.font='900 38px Orbitron, sans-serif';ctx.textAlign='center';
    ctx.fillStyle=COL.amber;ctx.shadowColor='rgba(245,166,35,.8)';ctx.shadowBlur=20;
    ctx.fillText(G.msg,W/2,PITCH.y+70);
    ctx.restore();
  }
}
function drawCountdown(){
  ctx.save();
  ctx.fillStyle='rgba(6,9,18,0.35)';ctx.fillRect(0,0,W,H);
  const n=Math.ceil(G.countdown);
  ctx.font='900 150px Orbitron, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff';ctx.shadowColor='rgba(46,216,160,.7)';ctx.shadowBlur=40;
  ctx.fillText(n>0?n:'GO !',W/2,H/2);
  ctx.restore();
}
function drawLogoMark(cx,cy,s){
  // marque "S" en deux lames (logo Surgitec)
  ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#0B0F1C';
  ctx.beginPath();ctx.ellipse(-s*0.12,-s*0.45,s*0.32,s*0.5,0.35,0,7);ctx.fill();
  ctx.beginPath();ctx.ellipse(s*0.12,s*0.45,s*0.32,s*0.5,0.35,0,7);ctx.fill();
  ctx.restore();
}

/* =====================================================================
   UTILS
   ===================================================================== */
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function lerpAngle(a,b,t){let d=b-a;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;return a+d*t;}
function hexA(hex,a){const h=hex.replace('#','');const r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16);return `rgba(${r},${g},${b},${a})`;}
/* ---- couleurs d'équipe : contraste garanti pour l'adversaire ---- */
function _rgb(hex){ const h=String(hex).replace('#',''); return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]; }
function _hue(hex){ let [r,g,b]=_rgb(hex).map(v=>v/255); const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; let h=0; if(d){ if(mx===r)h=((g-b)/d)%6; else if(mx===g)h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; if(h<0)h+=360; } return h; }
function _hexStr(r,g,b){ return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join(''); }
function invColor(hex){ const [r,g,b]=_rgb(hex); return _hexStr(255-r,255-g,255-b); }
function lightenHex(hex,amt){ const [r,g,b]=_rgb(hex); return _hexStr(r+(255-r)*amt,g+(255-g)*amt,b+(255-b)*amt); }
/* renvoie une couleur "kit" pour l'adversaire, opposée si trop proche de A */
function teamContrast(aColor,bColor){ let d=Math.abs(_hue(aColor)-_hue(bColor)); if(d>180)d=360-d; return d<70 ? invColor(aColor) : bColor; }
function roundRectPath(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function roundRectPathG(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

/* =====================================================================
   COMPÉTITION EN LIGNE — pair-à-pair WebRTC (PeerJS)
   Modèle hôte-autoritaire : l'hôte simule (équipe A locale + B = commandes
   reçues de l'invité) et diffuse l'état ; l'invité envoie ses commandes et
   affiche l'état reçu (lissé).
   ===================================================================== */
const EMPTY_INPUT={mx:0,my:0,shoot:false,pass:false,lob:false,tackle:false,sprint:false,slow:false,special:false,
  shootPressed:false,shootReleased:false,passPressed:false,passReleased:false,lobPressed:false,tacklePressed:false,specialPressed:false};
const net={ role:null,peer:null,conn:null,code:null,connected:false, remoteInput:null,
  snap:null,prevSnap:null,view:null, latency:0, snapCd:0,pingT:0, _left:false,_lastPh:null,_lastSa:0,_lastSb:0 };
let onlineSel={ a:'montpellier', b:'amiens', duration:120, diff:1 };

function peerOpts(){ return { debug:1, config:{ iceServers:[
  {urls:'stun:stun.l.google.com:19302'}, {urls:'stun:global.stun.twilio.com:3478'} ] } }; }
function randomCode(){ const c='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<4;i++)s+=c[(Math.random()*c.length)|0]; return s; }

function buildOnline(){
  netCleanup();
  document.getElementById('online-choice').classList.remove('hidden');
  document.getElementById('online-host-cfg').classList.add('hidden');
  document.getElementById('online-status').classList.add('hidden');
  const A=document.getElementById('on-team-a'), B=document.getElementById('on-team-b'); A.innerHTML='';B.innerHTML='';
  CITY_LIST.forEach(t=>{
    const ca=teamCard(t,()=>{onlineSel.a=t.id;markSel(A,ca);}); if(t.id===onlineSel.a)ca.classList.add('sel'); A.appendChild(ca);
    const cb=teamCard(t,()=>{onlineSel.b=t.id;markSel(B,cb);}); if(t.id===onlineSel.b)cb.classList.add('sel'); B.appendChild(cb);
  });
  wireSeg('on-duration',v=>onlineSel.duration=+v,onlineSel.duration);
  wireSeg('on-diff',v=>onlineSel.diff=+v,onlineSel.diff);
  document.getElementById('btn-host').onclick=()=>{ audio.resume();
    document.getElementById('online-choice').classList.add('hidden');
    document.getElementById('online-host-cfg').classList.remove('hidden'); };
  document.getElementById('btn-join').onclick=()=>{ audio.resume(); netJoin(); };
  document.getElementById('on-create').onclick=()=>{ audio.resume(); netHost(); };
  document.getElementById('net-cancel').onclick=()=>{ netLeave(); buildOnline(); };
}
function showNetStatus(code,msg){
  document.getElementById('online-choice').classList.add('hidden');
  document.getElementById('online-host-cfg').classList.add('hidden');
  document.getElementById('online-status').classList.remove('hidden');
  document.getElementById('net-code').textContent=code||'----';
  document.getElementById('net-code-label').textContent = net.role==='host'?'Code à partager':'Connexion au code';
  document.getElementById('net-spinner').style.display='';
  const e=document.getElementById('net-msg'); e.classList.remove('err'); e.textContent=msg;
}
function setNetMsg(m){ const e=document.getElementById('net-msg'); if(e)e.textContent=m; }
function netError(m){ showNetStatus(net.code||'----',m); const e=document.getElementById('net-msg'); e.classList.add('err');
  document.getElementById('net-spinner').style.display='none'; }

function netHost(){
  if(typeof Peer==='undefined') return netError('PeerJS indisponible — vérifie ta connexion Internet.');
  net.role='host'; net.code=randomCode(); net._left=false;
  showNetStatus(net.code,'Création de la partie…');
  try{ net.peer=new Peer('surgeone-'+net.code, peerOpts()); }catch(e){ return netError('Impossible de créer la partie.'); }
  net.peer.on('open',()=>setNetMsg('En attente d\'un adversaire… partage le code !'));
  net.peer.on('connection',c=>{ if(net.conn){try{c.close();}catch(e){}return;} net.conn=c; netSetupConn(true); });
  net.peer.on('error',e=>{ const t=e&&e.type||e; netError(t==='unavailable-id'?'Code déjà pris, réessaie.':'Erreur réseau : '+t); });
}
function netJoin(){
  if(typeof Peer==='undefined') return netError('PeerJS indisponible — vérifie ta connexion Internet.');
  const code=(document.getElementById('join-code').value||'').trim().toUpperCase();
  if(code.length<3){ net.role='guest'; return netError('Entre un code valide.'); }
  net.role='guest'; net.code=code; net._left=false;
  showNetStatus(code,'Connexion…');
  try{ net.peer=new Peer(peerOpts()); }catch(e){ return netError('Connexion impossible.'); }
  net.peer.on('open',()=>{ net.conn=net.peer.connect('surgeone-'+code,{reliable:true}); netSetupConn(false);
    setTimeout(()=>{ if(!net.connected) netError('Aucune partie à ce code (ou hôte indisponible).'); },9000); });
  net.peer.on('error',e=>netError('Connexion impossible : '+(e&&e.type||e)));
}
function netSetupConn(isHost){
  const c=net.conn;
  c.on('open',()=>{
    net.connected=true;
    if(isHost){
      setNetMsg('Adversaire connecté ! Lancement…');
      try{ c.send({t:'start', a:onlineSel.a, b:onlineSel.b, halfLen:onlineSel.duration, diff:onlineSel.diff}); }catch(e){}
      setTimeout(startHostMatch, 700);
    } else setNetMsg('Connecté ! En attente du coup d\'envoi…');
  });
  c.on('data', onNetData);
  c.on('close', onPeerLeft);
  c.on('error', onPeerLeft);
}
function onNetData(m){
  if(!m) return;
  if(m.t==='i'){ net.remoteInput=m.d; }
  else if(m.t==='s'){ net.prevSnap=net.snap; net.snap=m.d; applyGuestSnap(m.d); }
  else if(m.t==='start'){ startGuestMatch(m); }
  else if(m.t==='bye'){ onPeerLeft(); }
  else if(m.t==='ping'){ try{net.conn.send({t:'pong',ts:m.ts});}catch(e){} }
  else if(m.t==='pong'){ net.latency=Math.round(performance.now()-m.ts); }
  else if(m.t==='chat'){ recvChat(m); }
}

/* =====================================================================
   CHAT EN LIGNE : quick-chat (chambrage/fair-play) + écrit + voix
   ===================================================================== */
const QUICK_CHAT={
  fr:[ {e:'⚽',t:'Et un !'},{e:'😜',t:'Trop facile !'},{e:'🔥',t:'Quel but !'},{e:'🐐',t:'GOAT !'},
       {e:'👏',t:'Joli geste !'},{e:'🤝',t:'Bien joué'},{e:'😤',t:'Reviens !'},{e:'😅',t:'Oups…'} ],
  en:[ {e:'⚽',t:'And one!'},{e:'😜',t:'Too easy!'},{e:'🔥',t:'What a goal!'},{e:'🐐',t:'GOAT!'},
       {e:'👏',t:'Nice move!'},{e:'🤝',t:'Well played'},{e:'😤',t:'Come back!'},{e:'😅',t:'Oops…'} ],
  br:[ {e:'⚽',t:'É gol!'},{e:'😜',t:'Fácil demais!'},{e:'🔥',t:'Que golaço!'},{e:'🐐',t:'Craque!'},
       {e:'👏',t:'Que jogada!'},{e:'🤝',t:'Bem jogado'},{e:'😤',t:'Volta aí!'},{e:'😅',t:'Ops…'} ],
};
function quickChatList(){ return QUICK_CHAT[SO_LANG]||QUICK_CHAT.fr; }
function chatEsc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function showChatBubble(who,emoji,text,mine){
  const layer=document.getElementById('chat-bubbles'); if(!layer)return;
  const b=document.createElement('div'); b.className='chat-bubble'+(mine?' mine':'');
  b.innerHTML=`<span class="cb-who">${chatEsc(who)}</span><span class="cb-msg">${emoji?emoji+' ':''}${chatEsc(text)}</span>`;
  layer.appendChild(b);
  while(layer.children.length>5) layer.removeChild(layer.firstChild);
  setTimeout(()=>{ b.classList.add('fade'); setTimeout(()=>{try{b.remove();}catch(e){}},600); },6500);
}
function sendChat(text,emoji){
  text=(text||'').slice(0,80).trim(); if(!text)return;
  showChatBubble('Toi',emoji||'',text,true);
  try{ if(net.conn&&net.connected) net.conn.send({t:'chat',e:emoji||'',x:text}); }catch(e){}
}
function sendQuickChat(i){ const q=quickChatList()[i]; if(q) sendChat(q.t,q.e); }
function recvChat(m){
  const emoji=m.e||'', text=(m.x||'').slice(0,80);
  if(!text&&!emoji) return;
  showChatBubble('Adversaire',emoji,text,false);
  try{ audio.ui&&audio.ui(); }catch(e){}
  const p=PHRASES[SO_LANG]||PHRASES.fr;
  audio.say(text||'message',p.voice,1.05,1.3);     // lecture vocale (synthèse)
}
function buildChatDock(){
  const q=document.getElementById('chat-quick'); if(!q)return; q.innerHTML='';
  quickChatList().forEach((c,i)=>{
    const btn=document.createElement('button'); btn.className='qc-btn'; btn.type='button';
    btn.innerHTML=`<b>${c.e}</b><span>${chatEsc(c.t)}</span><kbd>${i+1}</kbd>`;
    btn.addEventListener('click',()=>sendQuickChat(i));
    q.appendChild(btn);
  });
}
function chatOpenInput(){ const f=document.getElementById('chat-form'),i=document.getElementById('chat-input'); if(!f)return; f.classList.add('open'); i.value=''; i.focus(); }
function chatCloseInput(){ const f=document.getElementById('chat-form'),i=document.getElementById('chat-input'); if(!f)return; f.classList.remove('open'); try{i.blur();}catch(e){} }
function chatSubmit(){ const i=document.getElementById('chat-input'); if(!i)return; const t=i.value.trim(); if(t)sendChat(t,'💬'); chatCloseInput(); }
let _chatWired=false;
function chatInit(){
  if(_chatWired)return; _chatWired=true;
  const mic=document.getElementById('chat-mic'), wr=document.getElementById('chat-write'), f=document.getElementById('chat-form');
  if(mic) mic.addEventListener('click',voiceToggle);
  if(wr)  wr.addEventListener('click',()=>{ const ff=document.getElementById('chat-form'); ff&&ff.classList.contains('open')?chatCloseInput():chatOpenInput(); });
  if(f)   f.addEventListener('submit',e=>{ e.preventDefault(); chatSubmit(); });
}
function setupChatForMatch(){
  const layer=document.getElementById('chat-layer'); if(!layer)return;
  const on=!!(G&&G.online);
  layer.style.display=on?'block':'none';
  if(on){ chatInit(); buildChatDock(); const bb=document.getElementById('chat-bubbles'); if(bb)bb.innerHTML=''; voiceSetupListener(); }
  else { chatCloseInput&&chatCloseInput(); voiceStop(); }
}
/* ---- D-pad de la manette = 4 chambrages rapides (haut/bas/gauche/droite) ---- */
const _padChatPrev=[false,false,false,false];
function pollPadChat(){
  if(!(G&&G.online))return;
  const pads=navigator.getGamepads?navigator.getGamepads():[]; const gp=pads[0]; if(!gp||!gp.buttons)return;
  const idx=[12,13,14,15];                  // D-pad ↑ ↓ ← →  → phrases 0..3
  idx.forEach((bi,k)=>{ const pressed=gp.buttons[bi]&&gp.buttons[bi].pressed;
    if(pressed&&!_padChatPrev[k]) sendQuickChat(k);
    _padChatPrev[k]=pressed; });
}
/* ---- VOIX live au micro (WebRTC via PeerJS .call) ---- */
const chatVoice={ on:false, stream:null, call:null, listening:false };
function voiceSetupListener(){
  if(chatVoice.listening||!net.peer)return; chatVoice.listening=true;
  try{ net.peer.on('call',call=>{
    try{ call.answer(chatVoice.stream||undefined); }catch(e){ try{call.answer();}catch(_){} }
    call.on('stream',rs=>{ const a=document.getElementById('chat-audio'); if(a){ a.srcObject=rs; const pr=a.play&&a.play(); pr&&pr.catch&&pr.catch(()=>{}); } });
  }); }catch(e){}
}
async function voiceToggle(){
  if(chatVoice.on){ voiceStop(); flash('🔇 Micro coupé'); return; }
  if(!net.conn||!net.connected){ flash('Vocal : lance une partie en ligne d\'abord'); return; }
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ flash('Micro non supporté'); return; }
  try{ chatVoice.stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false}); }
  catch(e){ flash('Micro refusé'); return; }
  chatVoice.on=true; const btn=document.getElementById('chat-mic'); if(btn){btn.classList.add('on');btn.textContent='🎙️';}
  voiceSetupListener();
  try{ if(net.peer&&net.conn){ const c=net.peer.call(net.conn.peer,chatVoice.stream);
    if(c){ chatVoice.call=c; c.on('stream',rs=>{ const a=document.getElementById('chat-audio'); if(a){a.srcObject=rs; const pr=a.play&&a.play(); pr&&pr.catch&&pr.catch(()=>{});} }); } } }catch(e){}
  flash('🎙️ Micro activé');
}
function voiceStop(){
  chatVoice.on=false; const btn=document.getElementById('chat-mic'); if(btn){btn.classList.remove('on');btn.textContent='🎤';}
  try{ chatVoice.call&&chatVoice.call.close(); }catch(e){} chatVoice.call=null;
  try{ if(chatVoice.stream) chatVoice.stream.getTracks().forEach(t=>t.stop()); }catch(e){} chatVoice.stream=null;
}
function startHostMatch(){
  net.remoteInput=EMPTY_INPUT; net.snapCd=0; net.pingT=0; net._lastPh=null; net._lastSa=0;
  netBadge(true);
  startMatch({ teamA:cityTeam(onlineSel.a), teamB:cityTeam(onlineSel.b),
    humans:2, halfLen:onlineSel.duration, diff:onlineSel.diff, context:{mode:'online'}, online:'host' });
}
function startGuestMatch(m){
  net.snap=null; net.prevSnap=null; net.view=null; net._lastPh=null; netBadge(true);
  startMatch({ teamA:cityTeam(m.a), teamB:cityTeam(m.b),
    humans:2, halfLen:m.halfLen||120, diff:m.diff||1, context:{mode:'online'}, online:'guest' });
}
function netSendInput(){
  if(!net.conn||!net.connected) return;
  const i=playerInput(1);
  try{ net.conn.send({t:'i', d:{mx:i.mx,my:i.my,shoot:i.shoot,pass:i.pass,lob:i.lob,tackle:i.tackle,sprint:i.sprint,slow:i.slow,special:i.special,
    shootPressed:i.shootPressed,shootReleased:i.shootReleased,passPressed:i.passPressed,passReleased:i.passReleased,
    lobPressed:i.lobPressed,tacklePressed:i.tacklePressed,specialPressed:i.specialPressed}}); }catch(e){}
}
function netSnap(){
  return { sa:G.scoreA, sb:G.scoreB, clk:Math.max(0,Math.round(G.clock)), ph:G.phase, hf:G.half,
    cA:G.ctrlA, cB:G.ctrlB, cele:G.cele?(G.cele.side==='A'?1:2):0, slow:G.slowmoT>0?1:0,
    bl:[Math.round(G.ball.x),Math.round(G.ball.y),Math.round(G.ball.z||0),+(G.ball.spin||0).toFixed(2)],
    bo:G.bots.map(b=>[Math.round(b.x),Math.round(b.y),+b.facing.toFixed(2),+b.armPhase.toFixed(1),b.celebrate?1:0]) };
}
function netSendSnap(){
  if(!net.conn||!net.connected) return;
  net.snapCd++; if(net.snapCd<2) return; net.snapCd=0;     // ~30 Hz
  try{ net.conn.send({t:'s', d:netSnap()}); }catch(e){}
  net.pingT++; if(net.pingT>=120){ net.pingT=0; try{net.conn.send({t:'ping',ts:performance.now()});}catch(e){} }
  netBadge(true);
}
function applyGuestSnap(s){
  document.getElementById('hud-score').textContent=`${s.sa} — ${s.sb}`;
  const m=Math.floor(s.clk/60), sec=s.clk%60;
  document.getElementById('hud-timer').textContent = s.ph==='shootout'?'—':`${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  document.getElementById('hud-half').textContent = s.hf===1?'1ʳᵉ mi-temps':'2ᵉ mi-temps';
  if(s.ph==='goal' && net._lastPh!=='goal'){ netGuestGoalFx(s.sa>net._lastSa?'A':'B'); }
  if(s.ph==='end'  && net._lastPh!=='end'){ netGuestEnd(s); }
  net._lastPh=s.ph; net._lastSa=s.sa; net._lastSb=s.sb;
  netBadge(true);
}
function netGuestGoalFx(side){
  const team=side==='A'?G.teamA:G.teamB;
  audio.goal(); audio.shout();
  const ov=document.getElementById('overlay-goal'), gt=ov.querySelector('.goal-text');
  gt.style.color=team.color; gt.style.textShadow=`0 0 46px ${team.color},0 0 14px #fff`;
  ov.querySelector('.goal-sub').textContent=team.name+' marque !';
  ov.classList.remove('show'); void ov.offsetWidth; ov.classList.add('show');
  setTimeout(()=>ov.classList.remove('show'),2400);
}
function netGuestEnd(s){
  const ov=document.getElementById('overlay-result');
  const win=s.sa>s.sb?G.teamA.name:(s.sb>s.sa?G.teamB.name:null);
  document.getElementById('result-title').textContent= win?win+' l\'emporte !':'Match nul';
  document.getElementById('result-score').textContent=`${G.teamA.name}  ${s.sa} — ${s.sb}  ${G.teamB.name}`;
  document.getElementById('result-extra').textContent='Match en ligne terminé';
  ov.classList.add('show');
  document.getElementById('result-next').onclick=()=>{ ov.classList.remove('show'); stopMatch(); netLeave(); show('menu'); };
}
function onPeerLeft(){
  if(net._left) return; net._left=true;
  const inMatch=!!G;
  if(inMatch) stopMatch();
  netCleanup();
  if(document.getElementById('screen-online').classList.contains('active')){ net.role=null; netError('Adversaire déconnecté.'); }
  else { show('menu'); if(inMatch) setTimeout(()=>alert('Adversaire déconnecté — retour au menu.'),50); }
}
function netLeave(){ try{ if(net.conn) net.conn.send({t:'bye'}); }catch(e){} netCleanup(); }
function netCleanup(){
  voiceStop(); chatVoice.listening=false;            // coupe le micro + libère le listener d'appel
  try{net.conn&&net.conn.close();}catch(e){} try{net.peer&&net.peer.destroy();}catch(e){}
  net.conn=null;net.peer=null;net.connected=false;net.role=null;
  net.snap=net.prevSnap=net.view=null;net.remoteInput=null;net._lastPh=null;
  netBadge(false);
}
function netBadge(on){
  const b=document.getElementById('net-badge'); if(!b)return;
  b.classList.toggle('show',!!on);
  if(on){ const who=net.role==='host'?'Hôte':'Invité'; b.textContent='🟢 EN LIGNE · '+who+(net.latency?(' · '+net.latency+' ms'):''); }
}
/* rendu côté invité : reconstruit la scène depuis l'instantané reçu (lissé) */
function drawGuest(){
  ctx.save(); ctx.clearRect(0,0,W,H);
  drawPitch();
  const s=net.snap;
  if(!s){ ctx.fillStyle='rgba(232,241,252,0.7)'; ctx.font='600 22px Rajdhani, sans-serif'; ctx.textAlign='center';
    ctx.fillText('En attente de l\'hôte…', W/2, H/2); ctx.restore(); return; }
  // hop de célébration
  if(s.ph==='goal'){ if(!G.cele)G.cele={side:s.cele===1?'A':'B'}; G.cele.t=performance.now()/1000; } else G.cele=null;
  if(!net.view) net.view={ bots:s.bo.map(a=>({x:a[0],y:a[1],f:a[2],arm:a[3]})), ball:{x:s.bl[0],y:s.bl[1]} };
  const v=net.view;
  s.bo.forEach((a,i)=>{ let vb=v.bots[i]; if(!vb){vb=v.bots[i]={x:a[0],y:a[1],f:a[2],arm:a[3]};}
    vb.x+=(a[0]-vb.x)*0.35; vb.y+=(a[1]-vb.y)*0.35; vb.f=lerpAngle(vb.f,a[2],0.4); vb.arm=a[3]; });
  v.ball.x+=(s.bl[0]-v.ball.x)*0.45; v.ball.y+=(s.bl[1]-v.ball.y)*0.45;
  const ballObj={x:v.ball.x,y:v.ball.y,z:s.bl[2],spin:s.bl[3],r:13};
  drawBall(true,ballObj);
  const order=s.bo.map((a,i)=>i).sort((p,q)=>v.bots[p].y-v.bots[q].y);
  order.forEach(i=>{ const vb=v.bots[i], side=i<SQUAD_SIZE?'A':'B', idx=i%SQUAD_SIZE;
    const team=side==='A'?G.teamA:G.teamB, role=FORMATION[Math.min(idx,SQUAD_SIZE-1)].role;
    const controlled = side==='B' && idx===s.cB;     // l'invité contrôle l'équipe B
    drawRobot({x:vb.x,y:vb.y,facing:vb.f,armPhase:vb.arm,team,role,idx,r:24,buff:0,buffType:null,stunned:0,celebrate:s.bo[i][4]===1}, controlled);
  });
  drawBall(false,ballObj);
  ctx.restore();
}

/* =====================================================================
   RENDU 3D (Three.js) — par-dessus le moteur 2D existant
   Le terrain px (W×H) est projeté en monde 3D : X=px X, Z=px Y, Y=hauteur.
   ===================================================================== */
const SC=0.10;
const wx = x => (x - W/2)*SC;
const wz = y => (y - H/2)*SC;
let RENDER3D = (()=>{ try{ return localStorage.getItem('so_3d')!=='0'; }catch(e){ return true; } })();
const R3 = { ready:false, on:false, renderer:null, scene:null, cam:null, sun:null, ball:null,
  robots:new Map(), aim:null, camX:0, lastW:0,lastH:0, zoom:1 };

function three3DAvailable(){ return typeof THREE!=='undefined'; }
function mat(color,opt){ return new THREE.MeshStandardMaterial(Object.assign({color:color,metalness:0.25,roughness:0.6},opt||{})); }

function makeBallTexture(){
  const c=document.createElement('canvas'); c.width=512;c.height=256; const g=c.getContext('2d');
  g.fillStyle='#f3f5f8'; g.fillRect(0,0,512,256);
  // coutures grises
  g.strokeStyle='#c2c9d4'; g.lineWidth=2;
  // pentagones noirs disposés (équirectangulaire approx)
  const pent=(cx,cy,r)=>{ g.fillStyle='#1A2138'; g.beginPath();
    for(let i=0;i<5;i++){ const a=-Math.PI/2+i*1.2566; const X=cx+Math.cos(a)*r, Y=cy+Math.sin(a)*r; i?g.lineTo(X,Y):g.moveTo(X,Y); }
    g.closePath(); g.fill(); g.stroke(); };
  const pts=[[60,70,26],[160,150,24],[260,60,26],[360,150,24],[460,70,26],[210,210,20],[410,210,20],[110,215,18],[300,150,22],[510,150,20],[10,150,20]];
  pts.forEach(([x,y,r])=>pent(x,y,r));
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; t.encoding=THREE.sRGBEncoding; return t;
}
/* gazon réaliste : bandes de tonte, mottling, grain d'herbe, zones usées, lignes nettes */
function makePitchTexture(){
  const TW=2048, TH=Math.round(TW*PITCH.h/PITCH.w);
  const c=document.createElement('canvas'); c.width=TW; c.height=TH; const g=c.getContext('2d');
  // base (vert pelouse profond)
  g.fillStyle='#0e6e44'; g.fillRect(0,0,TW,TH);
  // bandes de tonte verticales (gradient doux clair/foncé, effet brossé)
  const stripes=16, sw=TW/stripes;
  for(let i=0;i<stripes;i++){
    const gr=g.createLinearGradient(i*sw,0,(i+1)*sw,0);
    if(i%2===0){ gr.addColorStop(0,'#107a4c'); gr.addColorStop(0.5,'#138352'); gr.addColorStop(1,'#107a4c'); }
    else { gr.addColorStop(0,'#0a5e3a'); gr.addColorStop(0.5,'#085536'); gr.addColorStop(1,'#0a5e3a'); }
    g.fillStyle=gr; g.fillRect(i*sw,0,sw+1,TH);
  }
  // mottling grande échelle (nuages de tonte irrégulière)
  for(let i=0;i<280;i++){
    const x=Math.random()*TW,y=Math.random()*TH,r=40+Math.random()*170;
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0, Math.random()<0.5?'rgba(8,58,36,0.10)':'rgba(70,150,90,0.08)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  // zones usées (terre qui affleure) : rond central, points de penalty, devant les cages
  const wear=(x,y,r,a)=>{ const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,`rgba(146,122,72,${a})`); gr.addColorStop(0.6,`rgba(116,102,62,${a*0.5})`); gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); };
  const mxx=v=>(v-PITCH.x)/PITCH.w*TW;
  wear(TW/2,TH/2,86,0.16);
  wear(mxx(PITCH.x+150),TH/2,100,0.20); wear(mxx(PITCH.x+PITCH.w-150),TH/2,100,0.20);
  wear(mxx(PITCH.x+34),TH/2,130,0.15);  wear(mxx(PITCH.x+PITCH.w-34),TH/2,130,0.15);
  // grain d'herbe fin (bruit par pixel)
  const id=g.getImageData(0,0,TW,TH), d=id.data;
  for(let i=0;i<d.length;i+=4){ const n=(Math.random()-0.5)*16; d[i]+=n; d[i+1]+=n*0.92; d[i+2]+=n*0.7; }
  g.putImageData(id,0,0);
  // brins clairsemés (petites touches verticales claires)
  g.strokeStyle='rgba(190,235,190,0.05)'; g.lineWidth=1;
  for(let i=0;i<5200;i++){ const x=Math.random()*TW,y=Math.random()*TH;
    g.beginPath(); g.moveTo(x,y); g.lineTo(x+(Math.random()-0.5)*1.6,y-1.5-Math.random()*2.4); g.stroke(); }
  // léger vignettage (assombrit les bords → profondeur)
  const vg=g.createRadialGradient(TW/2,TH/2,TH*0.35,TW/2,TH/2,TW*0.72);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,20,12,0.30)');
  g.fillStyle=vg; g.fillRect(0,0,TW,TH);
  // ---- lignes blanches nettes (par-dessus le grain) ----
  g.strokeStyle='rgba(255,255,255,0.95)'; g.lineWidth=6; g.lineJoin='round'; g.lineCap='round';
  const inset=8;
  g.strokeRect(inset,inset,TW-2*inset,TH-2*inset);
  g.beginPath(); g.moveTo(TW/2,inset); g.lineTo(TW/2,TH-inset); g.stroke();
  const ccr=84/PITCH.w*TW;
  g.beginPath(); g.arc(TW/2,TH/2,ccr,0,7); g.stroke();
  g.fillStyle='rgba(255,255,255,0.95)'; g.beginPath(); g.arc(TW/2,TH/2,7,0,7); g.fill();
  // surfaces de réparation + petites surfaces (proportions du moteur 2D)
  const bw=150/PITCH.w*TW, bh=240/PITCH.h*TH, gw2=60/PITCH.w*TW, gh2=110/PITCH.h*TH;
  g.strokeRect(inset,TH/2-bh/2,bw,bh); g.strokeRect(TW-inset-bw,TH/2-bh/2,bw,bh);
  g.strokeRect(inset,TH/2-gh2/2,gw2,gh2); g.strokeRect(TW-inset-gw2,TH/2-gh2/2,gw2,gh2);
  // points de penalty + arcs de surface
  const px=110/PITCH.w*TW, par=58/PITCH.w*TW;
  g.beginPath(); g.arc(inset+px,TH/2,6,0,7); g.fill();
  g.beginPath(); g.arc(TW-inset-px,TH/2,6,0,7); g.fill();
  g.beginPath(); g.arc(inset+px,TH/2,par,-Math.PI*0.42,Math.PI*0.42); g.stroke();
  g.beginPath(); g.arc(TW-inset-px,TH/2,par,Math.PI*0.58,Math.PI*1.42); g.stroke();
  // arcs de coin
  const car=22/PITCH.w*TW;
  g.beginPath(); g.arc(inset,inset,car,0,Math.PI/2); g.stroke();
  g.beginPath(); g.arc(TW-inset,inset,car,Math.PI/2,Math.PI); g.stroke();
  g.beginPath(); g.arc(TW-inset,TH-inset,car,Math.PI,Math.PI*1.5); g.stroke();
  g.beginPath(); g.arc(inset,TH-inset,car,Math.PI*1.5,Math.PI*2); g.stroke();
  const t=new THREE.CanvasTexture(c); t.anisotropy=16; t.encoding=THREE.sRGBEncoding; return t;
}
/* panneaux LED Surgitec autour du terrain */
function makeAdTexture(){
  const c=document.createElement('canvas'); c.width=1024; c.height=64; const g=c.getContext('2d');
  g.fillStyle='#101628'; g.fillRect(0,0,1024,64);
  g.fillStyle='#F5A623'; g.font='900 34px Orbitron, Arial, sans-serif'; g.textBaseline='middle';
  g.fillText('SURGITEC ROBOTICS', 26, 34);
  g.fillStyle='#2ED8A0'; g.fillText('SURGEONE', 510, 34);
  g.fillStyle='#EAF0FA'; g.font='700 30px Rajdhani, Arial, sans-serif';
  g.fillText('⚽  FOOTBALL', 790, 34);
  const t=new THREE.CanvasTexture(c); t.wrapS=THREE.RepeatWrapping; t.encoding=THREE.sRGBEncoding; return t;
}
function buildAdBoards(scene,pw,ph){
  const tex=makeAdTexture();
  R3.adMats=[];
  const mk=(len)=>{ const t2=tex.clone(); t2.needsUpdate=true; t2.wrapS=THREE.RepeatWrapping; t2.repeat.x=Math.max(1,Math.round(len/26)); t2.encoding=THREE.sRGBEncoding;
    const m=new THREE.MeshBasicMaterial({map:t2}); R3.adMats.push(m); return m; };
  const side=new THREE.MeshStandardMaterial({color:0x0B0F1C,roughness:0.9});
  const board=(len,x,z,rotY)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(len,1.7,0.35),[side,side,side,side,mk(len),side]);
    m.position.set(x,0.85,z); m.rotation.y=rotY; scene.add(m); };
  board(pw+6, 0,  ph/2+5.2, 0);
  board(pw+6, 0, -(ph/2+5.2), Math.PI);
  board(ph+6,  pw/2+5.2, 0, -Math.PI/2);
  board(ph+6, -(pw/2+5.2), 0,  Math.PI/2);
}
/* projecteurs de stade aux 4 coins (avec halo lumineux) */
function makeGlowTexture(){
  const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  const gr=g.createRadialGradient(64,64,2,64,64,64);
  gr.addColorStop(0,'rgba(255,250,235,0.95)'); gr.addColorStop(0.35,'rgba(255,244,210,0.35)'); gr.addColorStop(1,'rgba(255,240,200,0)');
  g.fillStyle=gr; g.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; return t;
}
/* 4 mâts de projecteurs aux angles du bowl (rampes de lampes + halo) */
function buildFloodlights(scene,pw,ph){
  const {A0,B0,n}=bowlFootprint(pw,ph);
  const poleMat=mat(0x1A2138,{roughness:0.6,metalness:0.45});
  const frameMat=new THREE.MeshStandardMaterial({color:0x232C49,roughness:0.8});
  const lampMat=new THREE.MeshStandardMaterial({color:0xFFFDF5,emissive:0xFFF6E0,emissiveIntensity:2.2});
  const glowTex=makeGlowTexture();
  const H=32;
  R3.floodGlow=[];
  [Math.PI*0.25,Math.PI*0.75,Math.PI*1.25,Math.PI*1.75].forEach(ang=>{
    const xz=seXZ(ang,A0*1.5,B0*1.56,n), x=xz[0], z=xz[1];
    const grp=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.95,H,12),poleMat);
    pole.position.y=H/2; pole.castShadow=true; grp.add(pole);
    // tête inclinée : cadre + grille de lampes
    const head=new THREE.Group(); head.position.y=H+2.4;
    const frame=new THREE.Mesh(new THREE.BoxGeometry(9.5,5.2,0.9),frameMat); head.add(frame);
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.8,0.5),lampMat);
      lamp.position.set((i-1.5)*2.15,(j-0.5)*2.2,0.55); head.add(lamp);
    }
    // halo additif devant la rampe
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false,opacity:0.85,blending:THREE.AdditiveBlending}));
    glow.scale.set(26,18,1); glow.position.set(0,0.5,1.4); head.add(glow); R3.floodGlow.push(glow.material);
    head.rotation.x=0.40;                       // braqué vers la pelouse
    grp.add(head);
    grp.position.set(x,0,z);
    grp.rotation.y=Math.atan2(-x,-z);            // face au terrain
    scene.add(grp);
  });
}
function buildPitch3D(scene){
  const pw=PITCH.w*SC, ph=PITCH.h*SC;
  // gazon texturé réaliste
  const field=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),
    new THREE.MeshStandardMaterial({map:makePitchTexture(),roughness:0.94,metalness:0}));
  field.rotation.x=-Math.PI/2; field.receiveShadow=true; scene.add(field);
  // liseré sombre juste autour des lignes (le sol du bowl est rempli par buildStands3D)
  const sur=new THREE.Mesh(new THREE.PlaneGeometry(pw+14,ph+14), new THREE.MeshStandardMaterial({color:0x0d5038,roughness:1}));
  sur.rotation.x=-Math.PI/2; sur.position.y=-0.04; sur.receiveShadow=true; scene.add(sur);
  // cages + habillage stade
  buildGoal3D(scene, -pw/2, 1);
  buildGoal3D(scene,  pw/2,-1);
  buildAdBoards(scene,pw,ph);
  buildFloodlights(scene,pw,ph);
}
function buildGoal3D(scene,xEdge,dir){
  const gw=GOAL_H*SC, gh=7, depth=4;
  const grp=new THREE.Group();
  const postMat=mat(0xF5A623,{metalness:0.5,roughness:0.4});
  const post=(z)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,gh,12),postMat); m.position.set(0,gh/2,z); m.castShadow=true; grp.add(m); };
  post(-gw/2); post(gw/2);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,gw,12),postMat);
  bar.rotation.x=Math.PI/2; bar.position.set(0,gh,0); bar.castShadow=true; grp.add(bar);
  // filet
  const netMat=new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.14,side:THREE.DoubleSide});
  const back=new THREE.Mesh(new THREE.PlaneGeometry(gw,gh),netMat); back.position.set(dir*depth,gh/2,0); grp.add(back);
  const top=new THREE.Mesh(new THREE.PlaneGeometry(depth,gw),netMat); top.rotation.x=Math.PI/2; top.position.set(dir*depth/2,gh,0); grp.add(top);
  grp.position.x=xEdge; scene.add(grp);
}

/* ---- gradins + spectateurs robots SurgeOne + drapeaux Surgitec ---- */
let _logoTex=null;
function getLogoTexture(){ if(!_logoTex){ _logoTex=new THREE.TextureLoader().load('assets/surgitec_logo_full.png'); _logoTex.encoding=THREE.sRGBEncoding; } return _logoTex; }
function makeFlag(x,y,z,rotY){
  const grp=new THREE.Group(); grp.position.set(x,y,z); grp.rotation.y=rotY;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,3.2,6), new THREE.MeshStandardMaterial({color:0xaab3c4})); grp.add(pole);
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.4), new THREE.MeshBasicMaterial({map:getLogoTexture(),side:THREE.DoubleSide}));
  plane.position.set(1.15,1.0,0); grp.add(plane);
  return {grp,plane,phase:Math.random()*6};
}
/* ---- footprint du stade : rectangle ARRONDI (superellipse n=4), pas une ellipse,
   pour qu'il contienne entièrement le terrain rectangulaire (sinon les coins du
   terrain — et les robots — dépassent dans les tribunes) ET reste fidèle au Parc. ---- */
function bowlFootprint(pw,ph){
  return { A0:pw/2*1.18, B0:ph/2*1.34, n:4, ROWS:11, stepUp:1.32, stepOut:0.032, wallH:11*1.32+2.5 };
}
function seXZ(t,A,B,n){           // point sur la superellipse
  const c=Math.cos(t), s=Math.sin(t), e=2/n;
  return [Math.sign(c)*Math.pow(Math.abs(c),e)*A, Math.sign(s)*Math.pow(Math.abs(s),e)*B];
}
function seWallMesh(A,B,n,N,y0,h,mat,skip){   // mur vertical fermé le long de la superellipse
  const p=[];
  for(let i=0;i<N;i++){ const t1=i/N*Math.PI*2,t2=(i+1)/N*Math.PI*2; if(skip&&(skip(t1)||skip(t2)))continue;
    const a=seXZ(t1,A,B,n), b=seXZ(t2,A,B,n);
    p.push(a[0],y0,a[1], b[0],y0,b[1], b[0],y0+h,b[1],  a[0],y0,a[1], b[0],y0+h,b[1], a[0],y0+h,a[1]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.computeVertexNormals();
  return new THREE.Mesh(g,mat);
}
function seAnnulus(A,B,n,N,si,so,y,mat,skip){ // anneau plat (toit) entre deux superellipses
  const p=[];
  for(let i=0;i<N;i++){ const t1=i/N*Math.PI*2,t2=(i+1)/N*Math.PI*2; if(skip&&(skip(t1)||skip(t2)))continue;
    const i1=seXZ(t1,A*si,B*si,n),i2=seXZ(t2,A*si,B*si,n),o1=seXZ(t1,A*so,B*so,n),o2=seXZ(t2,A*so,B*so,n);
    p.push(i1[0],y,i1[1], o1[0],y,o1[1], o2[0],y,o2[1],  i1[0],y,i1[1], o2[0],y,o2[1], i2[0],y,i2[1]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.computeVertexNormals();
  return new THREE.Mesh(g,mat);
}
function seDiscMesh(A,B,n,N,y,mat){           // disque plein (sol du bowl)
  const p=[];
  for(let i=0;i<N;i++){ const t1=i/N*Math.PI*2,t2=(i+1)/N*Math.PI*2;
    const a=seXZ(t1,A,B,n), b=seXZ(t2,A,B,n); p.push(0,y,0, a[0],y,a[1], b[0],y,b[1]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat); m.receiveShadow=true; return m;
}
function buildStands3D(scene){
  const pw=PITCH.w*SC, ph=PITCH.h*SC;
  const {A0,B0,n,ROWS,stepUp,stepOut,wallH}=bowlFootprint(pw,ph);
  const concrete=new THREE.MeshStandardMaterial({color:0xb6bdc9,roughness:0.92,side:THREE.DoubleSide});
  const concreteDark=new THREE.MeshStandardMaterial({color:0x8d95a3,roughness:0.95,side:THREE.DoubleSide});
  // sol vert du bowl : comble entre la pelouse et le parapet (plus de coins dans les tribunes)
  scene.add(seDiscMesh(A0*0.99,B0*0.99,n,100,-0.06,new THREE.MeshStandardMaterial({color:0x0c5236,roughness:1})));
  // parapet bas côté pelouse + façade extérieure
  scene.add(seWallMesh(A0*0.99,B0*0.99,n,100,0,2.1,concreteDark));
  scene.add(seWallMesh(A0*1.34,B0*1.34,n,84,-0.4,wallH,concreteDark));
  // ---- sièges/supporters instanciés sur la superellipse ----
  const seatGeo=new THREE.BoxGeometry(0.85,1.25,0.7);
  const seatMat=new THREE.MeshStandardMaterial({roughness:0.85});
  const tmp=new THREE.Object3D(), col=new THREE.Color();
  const pos=[],colr=[];
  // section "tifo" : fond navy uni sur la tribune du fond (le texte net est un bandeau séparé)
  const tRowLo=1, tRowHi=9, tHalf=0.86, tCen=Math.PI*1.5, BG=0x0E1530;
  function tifo(tt,r){
    if(r<tRowLo||r>tRowHi) return null;
    let d=tt-tCen; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI;
    return (Math.abs(d)<tHalf) ? BG : null;
  }
  for(let r=0;r<ROWS;r++){
    const s=1+r*stepOut, A=A0*s, B=B0*s, y=1.5+r*stepUp;
    const per=Math.PI*(3*(A+B)-Math.sqrt((3*A+B)*(A+3*B)));
    const nn=Math.max(64,Math.floor(per/1.72));
    const upper=r>=Math.ceil(ROWS/2);
    for(let k=0;k<nn;k++){
      const tt=k/nn*Math.PI*2; const xz=seXZ(tt,A,B,n);
      pos.push([xz[0],y,xz[1]]);
      const tc=tifo(tt,r);
      const rnd=Math.random();
      colr.push(tc!==null?tc:(rnd<0.08?0xE8F0FA:(upper?(rnd<0.78?0x9E1030:0x123E8F):(rnd<0.78?0x123E8F:0x9E1030))));
    }
  }
  const inst=new THREE.InstancedMesh(seatGeo,seatMat,pos.length);
  pos.forEach((p,i)=>{ tmp.position.set(p[0],p[1],p[2]); tmp.lookAt(0,p[1],0); tmp.updateMatrix();
    inst.setMatrixAt(i,tmp.matrix); inst.setColorAt(i,col.setHex(colr[i])); });
  inst.instanceMatrix.needsUpdate=true; if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  scene.add(inst); R3.spectators=inst;
  // ---- découpe "broadcast" : pas de toit/côtes sur le segment côté caméra (+z) ----
  const GAP=0.66, skip=t=>Math.sin(t)>Math.cos(GAP);
  // côtes de béton inclinées (signature Taillibert)
  const ribH=wallH+8.5, NR=44, ribGeo=new THREE.BoxGeometry(1.6,ribH,3.0);
  for(let k=0;k<NR;k++){ const tt=k/NR*Math.PI*2; if(skip(tt))continue;
    const xz=seXZ(tt,A0*1.30,B0*1.30,n);
    const rib=new THREE.Mesh(ribGeo,concrete); rib.position.set(xz[0],ribH/2-2.6,xz[1]);
    rib.lookAt(0,rib.position.y,0); rib.rotateX(-0.17); scene.add(rib); }
  // toit blanc en arc + rampe lumineuse intégrée (ouverts côté caméra)
  scene.add(seAnnulus(A0,B0,n,100,1.04,1.40,wallH+2.0,new THREE.MeshStandardMaterial({color:0xe9edf4,roughness:0.7,side:THREE.DoubleSide}),skip));
  scene.add(seAnnulus(A0,B0,n,100,1.04,1.10,wallH+1.55,new THREE.MeshBasicMaterial({color:0xfff3d8,side:THREE.DoubleSide}),skip));
  // ---- drapeaux Surgitec sur la crête (hors segment proche) ----
  const flags=[];
  for(let k=0;k<12;k++){ const tt=k/12*Math.PI*2+0.17; if(skip(tt))continue;
    const xz=seXZ(tt,A0*1.05,B0*1.05,n);
    flags.push(makeFlag(xz[0],wallH+1.0,xz[1],-tt)); }
  flags.forEach(f=>scene.add(f.grp)); R3.flags=flags;
  // ---- bandeau "SURGEONE" net (tifo) sur la tribune du fond, charte Surgitec ----
  (function(){
    const c=document.createElement('canvas'); c.width=1024; c.height=288; const g=c.getContext('2d');
    g.fillStyle='#0E1530'; g.fillRect(0,0,1024,288);
    g.strokeStyle='rgba(46,216,160,0.95)'; g.lineWidth=7; g.strokeRect(12,12,1000,264);
    g.textAlign='left'; g.textBaseline='middle';
    g.font='900 150px Orbitron,"Arial Black",sans-serif';
    const tA='SURGE', tB='ONE', wA=g.measureText(tA).width, wB=g.measureText(tB).width;
    const x0=512-(wA+wB)/2;
    g.fillStyle='#F2F6FC'; g.fillText(tA,x0,128);
    g.fillStyle='#F5A623'; g.fillText(tB,x0+wA,128);
    g.textAlign='center'; g.fillStyle='#2ED8A0'; g.font='700 44px Rajdhani,sans-serif';
    g.fillText('★   S U R G I T E C   R O B O T I C S   ★',512,236);
    const tex=new THREE.CanvasTexture(c); tex.encoding=THREE.sRGBEncoding;
    const {B0}=bowlFootprint(pw,ph);
    const bw=pw*0.64, bh=bw*288/1024;
    const ban=new THREE.Mesh(new THREE.PlaneGeometry(bw,bh),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}));
    ban.position.set(0, 8.5, -(B0*0.99)); ban.rotation.x=-0.14;   // épouse l'inclinaison du virage
    scene.add(ban); R3.tifoBanner=ban;
  })();
}
/* confettis 3D festifs */
function initConfetti(scene){
  const N=220; const inst=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1,1.1),
    new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:0.5,metalness:0.1,emissive:0x111111,emissiveIntensity:0.2}), N);
  inst.frustumCulled=false; inst.visible=false;
  const cols=[0xF5A623,0x2ED8A0,0xFF5D8F,0x5DA8FF,0xFFE14D,0xFFFFFF], col=new THREE.Color();
  for(let i=0;i<N;i++) inst.setColorAt(i,col.setHex(cols[i%cols.length]));
  if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  scene.add(inst);
  R3.confetti={mesh:inst,N,pos:new Array(N),vel:new Array(N),rot:new Array(N),life:0};
}
function burstConfetti(side){
  const c=R3.confetti; if(!c)return; c.mesh.visible=true; c.life=3.4;
  const wxc=wx(side==='A'?PITCH.x+PITCH.w*0.72:PITCH.x+PITCH.w*0.28);
  for(let i=0;i<c.N;i++){ c.pos[i]=[wxc+(Math.random()*52-26), 12+Math.random()*30, (Math.random()*52-26)];
    c.vel[i]=[(Math.random()-0.5)*0.45, -0.18-Math.random()*0.26, (Math.random()-0.5)*0.45];
    c.rot[i]=[Math.random()*6,Math.random()*6,(Math.random()-0.5)*0.4]; }
}
function updateConfetti(dt){
  const c=R3.confetti; if(!c||c.life<=0)return; c.life-=dt; const tmp=new THREE.Object3D();
  for(let i=0;i<c.N;i++){ const p=c.pos[i],v=c.vel[i],r=c.rot[i];
    p[0]+=v[0];p[1]+=v[1];p[2]+=v[2]; v[1]-=0.006; if(p[1]<0.2){p[1]=0.2;v[1]=0;}
    r[0]+=r[2];r[1]+=r[2]*0.7;
    tmp.position.set(p[0],p[1],p[2]); tmp.rotation.set(r[0],r[1],0); tmp.updateMatrix(); c.mesh.setMatrixAt(i,tmp.matrix); }
  c.mesh.instanceMatrix.needsUpdate=true;
  if(c.life<=0)c.mesh.visible=false;
}

/* ---- robot 3D façon SurgeOne (cart + bras cobot) ---- */
let _robotTex=null,_armTex=null;
function getRobotTexture(){ if(!_robotTex){ _robotTex=new THREE.TextureLoader().load('assets/surgeone_body.png'); _robotTex.anisotropy=8; _robotTex.encoding=THREE.sRGBEncoding; } return _robotTex; }
function getArmTexture(){ if(!_armTex){ _armTex=new THREE.TextureLoader().load('assets/surgeone_arm.png'); _armTex.anisotropy=8; _armTex.encoding=THREE.sRGBEncoding; } return _armTex; }
function buildRobot3D(bot){
  const g=new THREE.Group();
  const teamCol=new THREE.Color(bot.kit||bot.team.color);
  // ombre douce au sol
  const sh=new THREE.Mesh(new THREE.CircleGeometry(2.3,24), new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.32}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.04; g.add(sh);
  // anneau couleur d'équipe / sélection
  const ringMat=new THREE.MeshBasicMaterial({color:teamCol.getHex(),transparent:true,opacity:0.95,side:THREE.DoubleSide});
  const gring=new THREE.Mesh(new THREE.RingGeometry(2.0,2.5,32),ringMat); gring.rotation.x=-Math.PI/2; gring.position.y=0.07; g.add(gring);
  // bandeau couleur d'équipe sous le robot (petit disque) pour mieux distinguer
  const baseMat=new THREE.MeshBasicMaterial({color:teamCol.getHex(),transparent:true,opacity:0.5});
  const baseDisc=new THREE.Mesh(new THREE.CircleGeometry(1.7,24),baseMat); baseDisc.rotation.x=-Math.PI/2; baseDisc.position.y=0.06; g.add(baseDisc);
  // === IMAGE RÉELLE DU ROBOT SURGEONE — 2 couches : chariot + bras animé ===
  const tint=lightenHex(bot.kit||bot.team.color,0.7);
  const hgt=8.8, ar=334/544, spW=hgt*ar, spH=hgt;          // image rognée : roues au ras du sol
  // chariot (ancré au sol)
  const spMat=new THREE.SpriteMaterial({map:getRobotTexture(),transparent:true,depthWrite:false,alphaTest:0.4,color:tint});
  const sp=new THREE.Sprite(spMat);
  sp.scale.set(spW,spH,1); sp.center.set(0.5,0.0); sp.position.y=0.02; g.add(sp);
  // bras cobot (pivot à l'épaule : centre du sprite = point de montage)
  const armMat=new THREE.SpriteMaterial({map:getArmTexture(),transparent:true,depthWrite:false,alphaTest:0.4,color:tint});
  const armSp=new THREE.Sprite(armMat);
  const armW=spW*273/334, armH=spH*194/544;
  armSp.scale.set(armW,armH,1);
  armSp.center.set(0.795,0.015);                            // pivot = base du bras
  armSp.position.set((0.734-0.5)*spW, 0.649*spH+0.02, 0);   // posé sur l'épaule du chariot
  armSp.renderOrder=1; g.add(armSp);
  return { group:g, sprite:sp, spMat, arm:armSp, armMat, gring, ringMat, teamHex:teamCol.getHex(), kit:teamCol.getHex(),
           spW, spH, sprite3d:true };
}
function build3DForMatch(){
  if(!init3D()) return;
  dispose3DMatch();
  G.bots.forEach(b=>{ const r=buildRobot3D(b); R3.robots.set(b,r); R3.scene.add(r.group); });
  // ballon de foot (texture pentagones)
  const ball=new THREE.Mesh(new THREE.SphereGeometry(G.ball.r*SC*1.1,28,22),
    new THREE.MeshStandardMaterial({map:makeBallTexture(),roughness:0.45,metalness:0.05}));
  ball.castShadow=true; R3.ball=ball; R3.scene.add(ball);
  // traînée lumineuse du ballon (frappes puissantes)
  const gt=makeGlowTexture(); R3.btrail=[]; R3.btrailI=0;
  for(let i=0;i<10;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,transparent:true,depthWrite:false,color:0xFFF0C8,opacity:0}));
    s.scale.set(1.6,1.6,1); R3.scene.add(s); R3.btrail.push({sp:s,life:0}); }
  // flèche de visée
  const aim=new THREE.Mesh(new THREE.BoxGeometry(1,0.12,0.5),
    new THREE.MeshStandardMaterial({color:0xF5A623,emissive:0xF5A623,emissiveIntensity:0.8,transparent:true,opacity:0.85}));
  aim.visible=false; R3.aim=aim; R3.scene.add(aim);
  R3.camX=wx(G.ball.x);
}
function dispose3DMatch(){
  if(!R3.scene)return;
  R3.robots.forEach(r=>R3.scene.remove(r.group)); R3.robots.clear();
  if(R3.ball){R3.scene.remove(R3.ball);R3.ball=null;}
  if(R3.aim){R3.scene.remove(R3.aim);R3.aim=null;}
  if(R3.soShooter){R3.scene.remove(R3.soShooter.group);R3.soShooter=null;}
  if(R3.soKeeper){R3.scene.remove(R3.soKeeper.group);R3.soKeeper=null;}
  if(R3.soBall){R3.scene.remove(R3.soBall);R3.soBall=null;}
  if(R3.btrail){R3.btrail.forEach(tr=>R3.scene.remove(tr.sp));R3.btrail=null;}
  R3._soShooterBot=null;
  document.body.classList.remove('shootout');
}
function init3D(){
  if(R3.ready) return true;
  if(!three3DAvailable()) return false;
  const cont=document.getElementById('stage3d'); if(!cont) return false;
  const ren=new THREE.WebGLRenderer({antialias:true});
  ren.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  ren.shadowMap.enabled=true; ren.shadowMap.type=THREE.PCFSoftShadowMap;
  // rendu "cinéma" : couleurs sRGB + tone mapping filmique
  ren.outputEncoding=THREE.sRGBEncoding;
  ren.toneMapping=THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure=1.12;
  ren.setClearColor(0x0B0F1C,1); cont.appendChild(ren.domElement);
  const scene=new THREE.Scene(); scene.fog=new THREE.Fog(0x0B0F1C,230,420);
  const cam=new THREE.PerspectiveCamera(42,16/9,1,600);
  scene.add(new THREE.AmbientLight(0xcdd8ec,0.55));
  scene.add(new THREE.HemisphereLight(0xbcd4ff,0x2a4a36,0.55));
  const sun=new THREE.DirectionalLight(0xfff1d6,1.35); sun.position.set(36,80,26); sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  const d=95; const sc=sun.shadow.camera; sc.left=-d;sc.right=d;sc.top=d;sc.bottom=-d;sc.near=10;sc.far=260; sun.shadow.bias=-0.0004;
  scene.add(sun); scene.add(sun.target);
  R3.renderer=ren; R3.scene=scene; R3.cam=cam; R3.sun=sun; R3.ready=true;
  buildPitch3D(scene);
  buildStands3D(scene);
  initConfetti(scene);
  window.addEventListener('resize',resize3D);
  return true;
}
function resize3D(){
  if(!R3.ready)return; const cont=document.getElementById('stage3d');
  const AR=W/H;
  let w=Math.min(1280, Math.floor((window.innerWidth||1000)*0.96));
  let h=Math.round(w/AR);
  const maxH=Math.max(240,(window.innerHeight||700)-200);
  if(h>maxH){ h=maxH; w=Math.round(h*AR); }
  if(w===R3.lastW && h===R3.lastH) return; R3.lastW=w;R3.lastH=h;
  cont.style.width=w+'px'; cont.style.height=h+'px';
  R3.renderer.setSize(w,h); R3.cam.aspect=w/h; R3.cam.updateProjectionMatrix();
}
function set3DActive(on){
  R3.on=on; document.body.classList.toggle('r3d',on);
  if(!on){ document.body.classList.remove('replay'); document.body.classList.remove('shootout');
    const rb=document.getElementById('replay-badge'); if(rb)rb.style.display='none';
    const si=document.getElementById('so-info'); if(si)si.style.display='none'; }
  const f=document.getElementById('field'), st=document.getElementById('stage3d');
  if(f) f.style.display = on?'none':'block';
  if(st) st.style.display = on?'block':'none';
  if(on){ init3D(); R3.lastW=R3.lastH=0; resize3D(); }
}
function render3D(){
  if(!R3.ready){ if(!init3D())return; }
  resize3D();
  document.body.classList.remove('shootout');
  const t=performance.now()/1000, dt=1/60;
  // ---- source : live ou frame de replay ----
  const replaying = G.phase==='replay' && G.rep;
  document.body.classList.toggle('replay', !!replaying);
  const rb=document.getElementById('replay-badge'); if(rb)rb.style.display=replaying?'block':'none';
  const si=document.getElementById('so-info'); if(si)si.style.display='none';
  const frame = replaying ? G.rep.frames[clamp(Math.floor(G.rep.i),0,G.rep.frames.length-1)] : null;
  const bots = G.bots;
  const robArr = Array.from(R3.robots.values());
  if(R3.soShooter)R3.soShooter.group.visible=false;
  if(R3.soKeeper)R3.soKeeper.group.visible=false;
  if(R3.soBall)R3.soBall.visible=false;
  if(R3.ball)R3.ball.visible=true;
  bots.forEach((b,i)=>{
    let r=R3.robots.get(b); if(!r){ r=buildRobot3D(b); R3.robots.set(b,r); R3.scene.add(r.group); }
    r.group.visible=true;
    // état (live ou replay)
    let x=b.x,y=b.y,facing=b.facing,arm=b.armPhase,cele=b.celebrate,sel;
    if(replaying && frame && frame.bots[i]){ const fb=frame.bots[i]; x=fb.x;y=fb.y;facing=fb.facing;arm=fb.armPhase;cele=fb.celebrate; sel=fb.ctrl; }
    else { const ctrlA=b.side==='A'&&teamBots(G,'A')[G.ctrlA]===b;
           const ctrlB=b.side==='B'&&teamBots(G,'B')[G.ctrlB]===b&&(G.humans===2||G.online==='host'); sel=ctrlA||ctrlB; }
    const hop=(cele&&G.cele)?Math.abs(Math.sin((G.cele.t+b.idx*0.4)*8))*2.2:0;     // saut festif
    // roulement au sol : micro-vibration de suspension (plus de "vol")
    const spd=Math.hypot(b.vx||0,b.vy||0), spdF=Math.min(1,spd/3.5);
    const vib=Math.sin(t*22+b.idx*2.1)*0.05*spdF;
    const kick=replaying&&frame&&frame.bots[i]?(frame.bots[i].ka||0):(b.kickAnim||0);
    r.group.position.set(wx(x),hop+vib,wz(y));
    // anneau/disque d'équipe (le sprite reste face caméra) — c'est lui qui porte la couleur
    r.ringMat.color.setHex(sel?0xF5A623:r.kit);
    r.gring.scale.setScalar(sel?1.16+Math.sin(t*5)*0.06:1);
    if(r.spMat){
      // inclinaison virages + tangage de roulement + fente de frappe
      const lean=clamp((b.vx||0)*0.045,-0.20,0.20);
      const rock=Math.sin(t*15+b.idx)*0.04*spdF;
      const kpulse=Math.sin(Math.min(1,kick)*Math.PI);
      const lungeSign=(Math.cos(facing)>=0?-1:1);
      const bodyRot=(cele&&G.cele?Math.sin((G.cele.t+b.idx)*9)*0.18:0) - lean + lungeSign*kpulse*0.30 + rock;
      r.spMat.rotation=bodyRot;
      // teinte LÉGÈRE : le robot garde son vrai aspect, juste une nuance d'équipe
      const kitHex='#'+r.kit.toString(16).padStart(6,'0');
      const tint=sel?lightenHex(kitHex,0.82):lightenHex(kitHex,0.7);
      r.spMat.color.set(tint); if(r.armMat)r.armMat.color.set(tint);
      // étirement-écrasement du geste (punch)
      if(r.sprite) r.sprite.scale.set(r.spW*(1+0.10*kpulse), r.spH*(1-0.07*kpulse), 1);
      // BRAS ANIMÉ : balancement doux à l'arrêt, ample en course, grand geste à la frappe
      if(r.armMat){
        const idle=Math.sin(t*2.1+b.idx*1.3)*0.05;
        const run=Math.sin(t*9+b.idx*0.7)*0.20*spdF;
        const strike=lungeSign*kpulse*0.85;
        const wave=(cele&&G.cele)?Math.sin((G.cele.t+b.idx)*11)*0.5:0;   // bras en l'air pour fêter
        r.armMat.rotation=bodyRot*0.9 + idle + run + strike + wave;
      }
    }
  });
  // ballon (un peu plus petit)
  if(R3.ball){ const bx=replaying&&frame?frame.ball.x:G.ball.x, by=replaying&&frame?frame.ball.y:G.ball.y,
      bz=replaying&&frame?frame.ball.z:(G.ball.z||0);
    R3.ball.position.set(wx(bx), G.ball.r*SC*1.1+bz*SC, wz(by));
    R3.ball.rotation.x+=(G.ball.vy||0)*0.012; R3.ball.rotation.z-=(G.ball.vx||0)*0.012; }
  // traînée du ballon (s'allume sur frappe puissante, s'éteint en fondu)
  if(R3.btrail){
    const bspd=Math.hypot(G.ball.vx||0,G.ball.vy||0);
    if(!replaying && bspd>8.5 && !G.paused){ const tr=R3.btrail[R3.btrailI++%R3.btrail.length]; tr.life=1; tr.sp.position.copy(R3.ball.position); }
    R3.btrail.forEach(tr=>{ tr.life*=0.86; tr.sp.material.opacity=tr.life*0.5; const s=0.7+tr.life*1.5; tr.sp.scale.set(s,s,1); });
  }
  // drapeaux qui ondulent + panneaux LED qui défilent
  if(R3.flags) R3.flags.forEach(f=>{ f.plane.rotation.y=Math.sin(t*2+f.phase)*0.35; });
  if(R3.adMats) R3.adMats.forEach(m=>{ if(m.map) m.map.offset.x=(t*0.045)%1; });
  // confettis (célébration)
  updateConfetti(dt);
  // flèche de visée
  updateAim3D();
  // ---- caméra FIFA (télé latérale, suit le ballon, zoom ralenti/but) ----
  const focusX = replaying&&frame? frame.ball.x : G.ball.x;
  const targetZoom = (G.slowmoT>0)?0.70 : (G.phase==='goal'||replaying)?0.82 : 1;
  R3.zoom += (targetZoom-R3.zoom)*0.06;
  R3.camX += (wx(focusX)*0.62 - R3.camX)*0.05;
  if(R3.cam.fov!==44){ R3.cam.fov=44; R3.cam.updateProjectionMatrix(); }
  const pwz=PITCH.w*SC;
  const dist=(pwz*0.76)*R3.zoom, hgt=(pwz*0.47)*R3.zoom;
  R3.cam.position.set(R3.camX, hgt, dist);
  R3.cam.lookAt(R3.camX*0.55, 4, -4);
  R3.sun.position.set(R3.camX+40,90,30); R3.sun.target.position.set(R3.camX,0,0);
  R3.renderer.render(R3.scene,R3.cam);
}
function updateAim3D(){
  const aim=R3.aim; if(!aim)return; aim.visible=false;
  if(G.phase!=='play')return;
  const list=[teamBots(G,'A')[G.ctrlA]];
  if(G.humans===2||G.online==='host') list.push(teamBots(G,'B')[G.ctrlB]);
  for(const bot of list){ if(!bot)continue; const ch=bot.charge||0; if(ch<=0.02)continue;
    const len=(36+ch*120)*SC;
    aim.visible=true;
    aim.scale.set(len,1,1);
    aim.position.set(wx(bot.x)+Math.cos(bot.facing)*len/2*1, 0.3, wz(bot.y)+Math.sin(bot.facing)*len/2);
    aim.rotation.y=-bot.facing;
    break;
  }
}
/* ---- tirs au but en 3D (caméra derrière le tireur) ---- */
function renderShootout3D(){
  if(!R3.ready){ if(!init3D())return; } resize3D();
  const so=G.so; if(!so){ R3.renderer.render(R3.scene,R3.cam); return; }
  document.body.classList.add('shootout'); document.body.classList.remove('replay'); updateSoInfo(so);
  const rb=document.getElementById('replay-badge'); if(rb)rb.style.display='none';
  const si=document.getElementById('so-info'); if(si)si.style.display='block';
  if(R3.aim)R3.aim.visible=false;
  // masquer les robots du match, montrer ceux des tirs au but
  R3.robots.forEach(r=>r.group.visible=false); if(R3.ball)R3.ball.visible=false;
  if(R3._soShooterBot!==so.shooter){
    if(R3.soShooter)R3.scene.remove(R3.soShooter.group);
    if(R3.soKeeper)R3.scene.remove(R3.soKeeper.group);
    R3.soShooter=so.shooter?buildRobot3D(so.shooter):null; if(R3.soShooter)R3.scene.add(R3.soShooter.group);
    R3.soKeeper =so.keeper ?buildRobot3D(so.keeper) :null; if(R3.soKeeper)R3.scene.add(R3.soKeeper.group);
    R3._soShooterBot=so.shooter;
  }
  if(!R3.soBall){ R3.soBall=new THREE.Mesh(new THREE.SphereGeometry(G.ball.r*SC*1.1,24,18),
    new THREE.MeshStandardMaterial({map:makeBallTexture(),roughness:0.45})); R3.soBall.castShadow=true; R3.scene.add(R3.soBall); }
  if(R3.soShooter&&so.shooter){ R3.soShooter.group.visible=true; R3.soShooter.group.position.set(wx(so.shooter.x),0,wz(so.shooter.y)); R3.soShooter.group.rotation.y=-so.shooter.facing;
    R3.soShooter.ringMat.color.setHex(0xF5A623); }
  if(R3.soKeeper&&so.keeper){ R3.soKeeper.group.visible=true; R3.soKeeper.group.position.set(wx(so.keeperX),0,wz(so.keeper.y)); R3.soKeeper.group.rotation.y=-so.keeper.facing; }
  if(so.ball){ R3.soBall.visible=true; R3.soBall.position.set(wx(so.ball.x), G.ball.r*SC*1.1+(so.ball.z||0)*SC, wz(so.ball.y)); }
  // drapeaux + panneaux LED
  const t=performance.now()/1000; if(R3.flags)R3.flags.forEach(f=>f.plane.rotation.y=Math.sin(t*2+f.phase)*0.35);
  if(R3.adMats) R3.adMats.forEach(m=>{ if(m.map) m.map.offset.x=(t*0.045)%1; });
  updateConfetti(1/60);
  // caméra penalty : derrière le tireur, FOV serré sur la cage
  if(R3.cam.fov!==32){ R3.cam.fov=32; R3.cam.updateProjectionMatrix(); }
  const sz=wz(so.shooter?so.shooter.y:SO_GEO.SY), lookZ=wz(SO_GEO.GLINE), gx=wx(SO_GEO.GX);
  R3.cam.position.set(gx*0.12, 8.5, sz+7);
  R3.cam.lookAt(gx*0.08, 5, lookZ);
  R3.sun.position.set(20,90,40); R3.sun.target.position.set(0,0,0);
  R3.renderer.render(R3.scene,R3.cam);
}

function updateSoInfo(so){
  const el=document.getElementById('so-info'); if(!el)return;
  const dots=k=>{ let s=''; for(let i=0;i<5;i++){ const v=k[i]; s+= v===1?'🟢':v===0?'❌':'⚪'; } return s; };
  let msg='';
  if(so.sub==='result'||so.sub==='done') msg=`<div class="so-msg" style="color:${so.resultColor}">${so.resultText}</div>`;
  else if(so.sub==='aim'){ const who=(so.turn==='A'?G.teamA:G.teamB).name;
    msg=`<div class="so-msg" style="font-size:20px;color:#E8F1FC">${soHumanAttacker()?'À toi de tirer (vise + Tir)':soHumanKeeper()?'Arrête le penalty ! (déplace-toi)':'Au tour de '+who}</div>`; }
  el.innerHTML=`<div class="so-title">TIRS AU BUT &nbsp; ${so.pa} : ${so.pb}</div>
    <div class="so-dots">${G.teamA.short} ${dots(so.kicksA)}</div>
    <div class="so-dots">${G.teamB.short} ${dots(so.kicksB)}</div>${msg}`;
}

/* boucle de scrutation manette pour mettre à jour le statut */
setInterval(updatePadStatus, 1500);

/* préchargement des voix de synthèse (commentaire) */
try{ if(window.speechSynthesis){ speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices(); } }catch(e){}

/* sélecteur de langue du commentaire */
document.querySelectorAll('#lang-seg button').forEach(btn=>{
  btn.classList.toggle('on', btn.dataset.v===SO_LANG);
  btn.onclick=()=>{ setLang(btn.dataset.v); audio.resume();
    const p=PHRASES[SO_LANG]; audio.say(p.goal[0], p.voice, 1.0, 1.4); };  // aperçu vocal
});

/* curseurs de volume */
function wireVol(id,valId,get,set,preview){
  const el=document.getElementById(id), val=document.getElementById(valId); if(!el)return;
  const refresh=()=>{ const pct=Math.round(get()*100); el.value=pct; val.textContent=pct+'%'; el.style.setProperty('--p',pct+'%'); };
  refresh();
  el.addEventListener('input',()=>{ set(el.value/100); refresh(); });
  el.addEventListener('change',()=>{ audio.resume(); preview&&preview(); });
}
wireVol('vol-sfx','vol-sfx-val',()=>SFX_VOL,setSfxVol,()=>audio.kick());
wireVol('vol-voice','vol-voice-val',()=>VOICE_VOL,setVoiceVol,()=>{ const p=PHRASES[SO_LANG]; audio.say(p.goal[0],p.voice,1.0,1.4); });
wireVol('vol-music','vol-music-val',()=>MUSIC_VOL,setMusicVol,()=>{ audio.startMusic(); setTimeout(()=>{ if(!G)audio.stopMusic(); },1600); });

/* sélecteur de thème musical */
document.querySelectorAll('#music-seg button').forEach(btn=>{
  btn.classList.toggle('on', btn.dataset.v===MUSIC_TRACK);
  btn.onclick=()=>{ setMusicTrack(btn.dataset.v);
    document.querySelectorAll('#music-seg button').forEach(b=>b.classList.toggle('on',b.dataset.v===btn.dataset.v));
    audio.resume(); if(!G){ audio.stopMusic(); audio.startMusic(); setTimeout(()=>{ if(!G)audio.stopMusic(); },3200); } };  // aperçu
});

/* sélecteur de rendu 2D / 3D */
document.querySelectorAll('#render-seg button').forEach(btn=>{
  btn.classList.toggle('on', btn.dataset.v===(RENDER3D?'3d':'2d'));
  btn.onclick=()=>{ RENDER3D=(btn.dataset.v==='3d'); try{localStorage.setItem('so_3d',RENDER3D?'1':'0');}catch(e){}
    document.querySelectorAll('#render-seg button').forEach(b=>b.classList.toggle('on',b.dataset.v===btn.dataset.v)); audio.ui(); };
});

/* init */
show('menu');
