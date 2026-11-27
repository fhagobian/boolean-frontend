import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const B = {
  void:"#050507",deep:"#0A0A0E",panel:"#0D0D15",card:"#111119",
  cardHi:"#16161F",border:"#1C1C2C",borderHi:"#26263A",
  orange:"#FF6B00",orangeHi:"#FF8C2A",orangeDim:"#FF6B0014",orangeGlow:"#FF6B0030",
  amber:"#FFA500",amberDim:"#FFA50014",
  red:"#FF2040",redDim:"#FF204012",
  green:"#00E87A",greenDim:"#00E87A12",
  yellow:"#FFD020",yellowDim:"#FFD02012",
  blue:"#00A8FF",blueDim:"#00A8FF12",
  purple:"#9B6DFF",purpleDim:"#9B6DFF12",
  teal:"#00D4B4",
  t1:"#F4F4FF",t2:"#9494C8",t3:"#7A7AA0",t4:"#1A1A28",
  bg:"#0A0A0E",
};

const DEPARTAMENTOS_UY = ["Artigas","Canelones","Cerro Largo","Colonia","Durazno",
  "Flores","Florida","Lavalleja","Maldonado","Montevideo","Paysandú","Río Negro",
  "Rivera","Rocha","Salto","San José","Soriano","Tacuarembó","Treinta y Tres"];

// ─── ZONAS OPERATIVAS ───────────────────────────────────────
// Canelones se divide en 3 zonas operativas. El resto de los
// departamentos son zonas en sí mismos.
const ZONAS_OPERATIVAS = ["Artigas","Canelones Oeste","Canelones Este","Canelones Metropolitana",
  "Cerro Largo","Colonia","Durazno","Flores","Florida","Lavalleja","Maldonado","Montevideo",
  "Paysandú","Río Negro","Rivera","Rocha","Salto","San José","Soriano","Tacuarembó","Treinta y Tres"];

// Localidades que componen cada zona de Canelones (para matchear casos por localidad)
const LOCALIDADES_ZONA = {
  "Canelones Metropolitana": [
    "Las Piedras","La Paz","Progreso","18 de Mayo","Villa Felicidad",
    "Barros Blancos","Joaquín Suárez","Suárez","Toledo","Sauce","Pando","Empalme Olmos",
    "Paso Carrasco","Colonia Nicolich","Nicolich","Aeroparque","Shangrilá","San José de Carrasco",
    "Lagomar","Solymar","Lomas de Solymar","El Pinar","El Bosque","Ciudad de la Costa",
  ],
  "Canelones Este": [
    "Neptunia","Pinamar","Salinas","Marindia","Fortín de Santa Rosa","Villa Argentina",
    "Atlántida","Estación Atlántida","Las Toscas","Parque del Plata","Las Vegas",
    "La Floresta","Estación La Floresta","Costa Azul","Bello Horizonte","Guazuvirá",
    "San Luis","Los Titanes","La Tuna","Araminda","Santa Lucía del Este","Cuchilla Alta",
    "Santa Ana","Balneario Argentino","Jaureguiberry","Soca","Migues","Montes","Tala","San Jacinto",
  ],
  "Canelones Oeste": [
    "Canelones","Santa Lucía","Aguas Corrientes","Los Cerrillos","Juanicó",
    "San Ramón","San Bautista","Santa Rosa","San Antonio","25 de Agosto","25 de Mayo",
  ],
};

// ─── SUBZONAS (para técnicos dentro de zonas grandes) ───────
const SUBZONAS = {
  "Montevideo": {
    "MVD Centro": ["Ciudad Vieja","Centro","Barrio Sur","Palermo","Cordón","Parque Rodó",
      "Aguada","Villa Muñoz","La Comercial","La Figurita","Tres Cruces"],
    "MVD Costa Este": ["Punta Carretas","Pocitos","Buceo","Parque Batlle","La Blanqueada",
      "Malvín","Malvín Norte","Punta Gorda","Carrasco","Carrasco Norte"],
    "MVD Noreste": ["Unión","Villa Española","Mercado Modelo","Bolívar","Cerrito","Ituzaingó",
      "Flor de Maroñas","Maroñas","Parque Guaraní","Jardines del Hipódromo","Punta de Rieles",
      "Bella Italia","Bañados de Carrasco","Piedras Blancas","Manga","Toledo Chico"],
    "MVD Norte": ["Casavalle","Las Acacias","Aires Puros","Brazo Oriental","Cerrito de la Victoria",
      "Sayago","Peñarol","Lavalleja","Conciliación","Colón","Lezica","Villa Colón","Melilla","Abayubá"],
    "MVD Oeste": ["Capurro","Bella Vista","Prado","Reducto","Atahualpa","Jacinto Vera",
      "Belvedere","Nuevo París","La Teja","Tres Ombúes","Paso de la Arena","Villa del Cerro",
      "Casabó","Pajas Blancas","La Paloma","Tomkinson","Santiago Vázquez"],
  },
  "Canelones Metropolitana": {
    "Corredor Ruta 5": ["Las Piedras","La Paz","Progreso","18 de Mayo","Villa Felicidad"],
    "Corredor Rutas 6-7-8": ["Barros Blancos","Joaquín Suárez","Suárez","Toledo","Sauce",
      "Pando","Empalme Olmos"],
    "Ciudad de la Costa": ["Paso Carrasco","Colonia Nicolich","Nicolich","Aeroparque",
      "Shangrilá","San José de Carrasco","Lagomar","Solymar","Lomas de Solymar",
      "El Pinar","El Bosque","Ciudad de la Costa"],
  },
};

// Dado un caso (departamento + localidad), devuelve las zonas operativas que lo cubren
const zonasDeCaso = (caso) => {
  const depto = caso?.departamento||"";
  const loc = (caso?.localidad||"").toLowerCase().trim();
  if(depto==="Canelones"){
    if(loc){
      for(const [zona,locs] of Object.entries(LOCALIDADES_ZONA)){
        if(locs.some(l=>loc.includes(l.toLowerCase())||l.toLowerCase().includes(loc))) return [zona];
      }
    }
    // Localidad no mapeada — cualquier zona de Canelones puede tomarlo
    return ["Canelones Oeste","Canelones Este","Canelones Metropolitana"];
  }
  return depto ? [depto] : [];
};

// Dado un caso y una zona con subzonas, devuelve la subzona que lo cubre (o null)
const subzonaDeCaso = (caso, zona) => {
  const subz = SUBZONAS[zona];
  if(!subz) return null;
  const loc = (caso?.localidad||"").toLowerCase().trim();
  if(!loc) return null;
  for(const [nombre,locs] of Object.entries(subz)){
    if(locs.some(l=>loc.includes(l.toLowerCase())||l.toLowerCase().includes(loc))) return nombre;
  }
  return null;
};

const ESCUDO_SIMBOLOS = ["⚡","🦅","🐺","🦁","⭐","🔥","⚙","🛡","🚀","🏔","🌊","☀"];
const ESCUDO_FORMAS = {
  clasico: "M50 5 L92 20 L92 55 Q92 85 50 98 Q8 85 8 55 L8 20 Z",
  frances: "M50 4 L94 12 L94 60 Q94 84 50 97 Q6 84 6 60 L6 12 Z",
  redondo: "M50 5 Q95 5 95 45 Q95 85 50 98 Q5 85 5 45 Q5 5 50 5 Z",
};

const EscudoEquipo = ({escudo={}, color="#FF6B00", size=48}) => {
  const forma = ESCUDO_FORMAS[escudo.forma] || ESCUDO_FORMAS.clasico;
  const c1 = escudo.color1 || color;
  const c2 = escudo.color2 || "#0A0A0F";
  const simbolo = escudo.simbolo || "⚡";
  const gid = `esc-${c1.replace("#","")}-${c2.replace("#","")}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{flexShrink:0,filter:"drop-shadow(0 2px 4px rgba(0,0,0,0.5))"}}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c1}/>
          <stop offset="100%" stopColor={c2}/>
        </linearGradient>
      </defs>
      <path d={forma} fill={`url(#${gid})`} stroke={c1} strokeWidth="3"/>
      <path d={forma} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" transform="translate(0,2) scale(0.94)" style={{transformOrigin:"50% 50%"}}/>
      <text x="50" y="58" textAnchor="middle" fontSize="34" style={{userSelect:"none"}}>{simbolo}</text>
    </svg>
  );
};

const EMPRESAS = [
  {codigo:"MAVILOR",  nombre:"Mavilor",         color:"#00A8FF", deps:["Salto","Paysandú"]},
  {codigo:"TREDECIM", nombre:"Tredecim",        color:"#9B6DFF", deps:["Río Negro","Soriano","Colonia","Lavalleja","Rocha","Cerro Largo"]},
  {codigo:"TEAMPOS",  nombre:"TeamPos",         color:"#00E87A", deps:["San José","Flores","Florida","Canelones Oeste","Durazno"]},
  {codigo:"PINVERDE", nombre:"Pin y Verde",     color:"#FFD020", deps:["Canelones Este","Artigas","Rivera","Tacuarembó"]},
  {codigo:"GEOCOM",   nombre:"Geocom Maldonado",color:"#FF2040", deps:["Maldonado"]},
  {codigo:"MARINO",   nombre:"Mariño",          color:"#00D4B4", deps:["Treinta y Tres"]},
  {codigo:"FISERV",   nombre:"Fiserv",          color:"#A855F7", deps:["Montevideo","Canelones Metropolitana"]},
];

const TIPOS_PROCESO = [
  {codigo:"INSTALACION",      nombre:"Instalación",              icono:"📦",color:"#00E87A",sla:24},
  {codigo:"SERVICIO_TECNICO", nombre:"Servicio Técnico",         icono:"🔧",color:"#00A8FF",sla:4},
  {codigo:"RETIRO",           nombre:"Retiro de Terminal",       icono:"🔄",color:"#FF6B00",sla:8},
  {codigo:"VISITA_PROACTIVA", nombre:"Visita Técnica Proactiva", icono:"👁",color:"#9B6DFF",sla:48},
];

const ESTADOS = ["PENDIENTE","ASIGNADO","EN_PROCESO","PAUSADO","FINALIZADO","CANCELADO","RECOORDINADO"];
const EC = {
  PENDIENTE:"#FF6B00",ASIGNADO:"#00A8FF",EN_PROCESO:"#FFD020",
  PAUSADO:"#9B6DFF",FINALIZADO:"#00E87A",CANCELADO:"#FF2040",RECOORDINADO:"#00D4B4"
};
const PRIORS = ["CRITICA","ALTA","MEDIA","BAJA"];
const PC = {CRITICA:"#FF2040",ALTA:"#FF6B00",MEDIA:"#FFD020",BAJA:"#00E87A"};
const CRITICIDADES = ["NORMAL","ALTA","MUY_ALTA","CRITICA"];
const RUBROS = ["Supermercado","Farmacia","Combustible","Restaurante","Hotel","Retail","Banco","Otro"];
const RANGOS_HORARIO = ["Sin restricción","08 a 10hs","10 a 12hs","12 a 14hs","14 a 16hs","16 a 18hs","+ de las 17hs","+ de las 18hs","Madrugada"];
const RAREZA_COLOR = {COMMON:"#6868A0",RARE:"#00A8FF",EPIC:"#9B6DFF",LEGENDARY:"#FFA500",MYTHIC:"#FF2040"};

const LOGROS_DEMO = [
  {codigo:"INST_10",  titulo:"Instalador Novato",  icono:"🔧",rareza:"COMMON",   xp:50,  desbloqueado:true, desc:"10 instalaciones"},
  {codigo:"INST_50",  titulo:"Instalador Experto", icono:"📦",rareza:"RARE",     xp:150, desbloqueado:true, desc:"50 instalaciones"},
  {codigo:"INST_100", titulo:"Instalador Senior",  icono:"⚡",rareza:"EPIC",     xp:300, desbloqueado:true, desc:"100 instalaciones"},
  {codigo:"INST_250", titulo:"Maestro Operativo",  icono:"🏆",rareza:"LEGENDARY",xp:500, desbloqueado:false,desc:"250 instalaciones"},
  {codigo:"SLA_7",    titulo:"Velocista SLA",      icono:"🎯",rareza:"RARE",     xp:200, desbloqueado:false,desc:"SLA ≥95% por 7 días"},
  {codigo:"NIV_25",   titulo:"Leyenda BOOLEAN",    icono:"👑",rareza:"MYTHIC",   xp:1000,desbloqueado:false,desc:"Nivel 25 alcanzado"},
];

const now  = () => new Date().toISOString();
const fmtD = iso => {if(!iso) return "—"; const d=new Date(iso); return d.toLocaleDateString("es-UY",{day:"2-digit",month:"2-digit",year:"2-digit"})+" "+d.toLocaleTimeString("es-UY",{hour:"2-digit",minute:"2-digit"});};

// Cuenta regresiva hasta fecha+franja de recoordinación
const cuentaRegresiva = (caso) => {
  if(caso.estado!=="ASIGNADO"||!caso.fecha_recoordinacion) return null;
  const FRANJA_H = {"FH1 (8-12)":8,"FH2 (12-16)":12,"FH3 (16-19)":16,"FH4 (19-22)":19};
  const h = FRANJA_H[caso.franja_horaria||caso.rango_horario]||8;
  const [y,m,d] = caso.fecha_recoordinacion.split("-").map(Number);
  const target = new Date(y,m-1,d,h,0,0);
  const diff = target - Date.now();
  if(diff<=0) return null;
  const dias  = Math.floor(diff/86400000);
  const horas = Math.floor((diff%86400000)/3600000);
  const mins  = Math.floor((diff%3600000)/60000);
  if(dias>0) return `📅 ${dias}d ${horas}h`;
  if(horas>0) return `⏰ ${horas}h ${mins}min`;
  return `⏰ ${mins}min`;
};
const genN = () => "CASO-"+String(Math.floor(Math.random()*900000)+100000);

// Mismo criterio que el backend (analytics.py _nota_de_calidad) para
// avisarle al técnico ANTES de cerrar si la nota que escribió aporta
// poco — no bloquea, pero lo hace visible e incómodo de ignorar.
const FRASES_NOTA_POBRE = new Set(["ok","sin problemas","sin problemas detectados","nada",
  "listo","resuelto","n/a","na","-","sin novedad","todo bien","correcto","solucionado","ninguno","ninguna"]);
const notaEsPobre = (texto) => {
  const t = (texto||"").trim();
  if(t.length < 15) return true;
  if(FRASES_NOTA_POBRE.has(t.toLowerCase())) return true;
  return false;
};
const confirmarCalidadNota = (texto) => {
  if(!notaEsPobre(texto)) return true;
  return window.confirm(
    "Tu nota es muy breve.\n\nContanos brevemente qué encontraste y cómo lo resolviste — "+
    "ayuda a detectar patrones y mejorar el servicio al cliente.\n\n¿Cerrar el caso igual?"
  );
};

const useMobile = () => {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(()=>{
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  },[]);
  return isMobile;
};

// ─── DÍAS HÁBILES ────────────────────────────────────────────
// Cache de feriados cargado una vez al inicio
let FERIADOS_CACHE = null;
const cargarFeriados = async () => {
  if(FERIADOS_CACHE) return FERIADOS_CACHE;
  const {data} = await supabase.from("feriados").select("fecha").eq("activo",true);
  FERIADOS_CACHE = new Set((data||[]).map(f=>f.fecha));
  return FERIADOS_CACHE;
};

const esFeriado = (fecha, feriadosSet) => {
  const iso = fecha.toISOString().split("T")[0];
  // Feriados fijos siempre aplican
  const FIJOS = new Set(["01-01","05-01","07-18","08-25","12-25"]);
  const mesdia = iso.slice(5); // MM-DD
  if(FIJOS.has(mesdia)) return true;
  return feriadosSet ? feriadosSet.has(iso) : false;
};

const esDiaHabil = (fecha, feriadosSet) => {
  const dow = fecha.getDay(); // 0=dom, 6=sab
  if(dow === 0 || dow === 6) return false;
  return !esFeriado(fecha, feriadosSet);
};

// Calcula la fecha límite sumando N días hábiles desde fecha inicio
const sumarDiasHabiles = (fechaInicio, diasHabiles, feriadosSet) => {
  const fecha = new Date(fechaInicio);
  let contados = 0;
  while(contados < diasHabiles) {
    fecha.setDate(fecha.getDate() + 1);
    if(esDiaHabil(fecha, feriadosSet)) contados++;
  }
  return fecha;
};

// SLA en días hábiles por tipo de proceso
const SLA_DIAS_HABILES = {
  INSTALACION:      3,
  SERVICIO_TECNICO: 2,
  RETIRO:           5,
  VISITA_PROACTIVA: 7,
};

// SLA configurable por el Director — se lee de config_sla con
// fallback a los defaults de SLA_DIAS_HABILES. Cache en memoria.
let SLA_CACHE = null;
const cargarSlaDias = async () => {
  if(SLA_CACHE) return SLA_CACHE;
  const merged = {...SLA_DIAS_HABILES};
  try{
    const {data} = await supabase.from("config_sla").select("tipo_proceso,sla_dias");
    (data||[]).forEach(r=>{ if(r.sla_dias>0) merged[r.tipo_proceso]=r.sla_dias; });
  }catch{}
  SLA_CACHE = merged;
  return merged;
};
const invalidarSlaCache = () => { SLA_CACHE = null; };

// ─── NPS: config cacheada + decisión de muestreo ────────────
let NPS_CONFIG_CACHE = null;
const cargarConfigNPS = async () => {
  if(NPS_CONFIG_CACHE) return NPS_CONFIG_CACHE;
  try{
    const {data} = await supabase.from("config_encuestas_nps").select("*").eq("id",1).single();
    NPS_CONFIG_CACHE = data || {activa:false};
  }catch{ NPS_CONFIG_CACHE = {activa:false}; }
  return NPS_CONFIG_CACHE;
};
const invalidarConfigNPSCache = () => { NPS_CONFIG_CACHE = null; };

// Decide si ESTE caso entra al sorteo de encuesta NPS. Se llama
// después de un cierre EXITOSO — nunca antes, nunca si no resolvió.
const entraAlSorteoNPS = async () => {
  const cfg = await cargarConfigNPS();
  if(!cfg?.activa) return false;
  const hoy = new Date().toISOString().slice(0,10);
  if(cfg.fecha_desde && hoy < cfg.fecha_desde) return false;
  if(cfg.fecha_hasta && hoy > cfg.fecha_hasta) return false;
  const pct = cfg.porcentaje_muestra ?? 10;
  return Math.random() * 100 < pct;
};

// Calcula días hábiles restantes hasta un deadline
const diasHabilesRestantes = (deadline, feriadosSet) => {
  if(!deadline) return null;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const fin  = new Date(deadline); fin.setHours(0,0,0,0);
  if(fin <= hoy) return 0;
  let dias = 0;
  const cursor = new Date(hoy);
  while(cursor < fin) {
    cursor.setDate(cursor.getDate()+1);
    if(esDiaHabil(cursor, feriadosSet)) dias++;
  }
  return dias;
};

const slaInfo = (deadline, estado, feriadosSet) => {
  if(!deadline) return {label:"—", color:"#32324A"};
  if(["FINALIZADO","CANCELADO"].includes(estado)) return {label:"✓ OK", color:"#00E87A"};
  const diasRes = diasHabilesRestantes(deadline, feriadosSet);
  if(diasRes === null) return {label:"—", color:"#32324A"};
  if(diasRes === 0){
    // Verificar si venció (deadline en el pasado)
    const h = (new Date(deadline)-new Date())/3600000;
    if(h < 0) return {label:`⚠ VENCIDO`, color:"#FF2040"};
    return {label:`Vence hoy`, color:"#FFD020"};
  }
  if(diasRes === 1) return {label:`1 día hábil`, color:"#FFD020"};
  return {label:`${diasRes} días hábiles`, color:diasRes<=2?"#FFD020":"#00E87A"};
};
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;600;700;800;900&family=Rajdhani:wght@400;500;600;700&family=Share+Tech+Mono&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;background:#050507;overflow:hidden}
  body{color:#F4F4FF;font-family:'Rajdhani',sans-serif;font-size:14px}
  ::-webkit-scrollbar{width:3px;height:3px}
  ::-webkit-scrollbar-thumb{background:#1C1C2C;border-radius:2px}
  ::-webkit-scrollbar-thumb:hover{background:#FF6B00}
  @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
  @keyframes popIn{0%{opacity:0;transform:scale(.92)}60%{transform:scale(1.02)}100%{opacity:1;transform:scale(1)}}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.2}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
  @keyframes glow{0%,100%{text-shadow:0 0 10px #FF6B0088}50%{text-shadow:0 0 24px #FF6B00,0 0 48px #FFA50055}}
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
  @keyframes scanLine{0%{top:0}50%{top:calc(100% - 3px)}100%{top:0}}
  /* Mobile */
  .app-root{height:100vh;display:flex;flex-direction:column;background:#050507}
  @supports(height:100dvh){.app-root{height:100dvh}}
  .app-shell{display:flex;flex:1;min-height:0;overflow:hidden}
  .main-content{flex:1;width:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:24px 32px;}
  @media(max-width:767px){
    .mobile-main{padding:12px 12px 80px 12px!important;}
    .main-content{padding:12px 12px 80px 12px!important;}
    table{font-size:12px;}
    th,td{padding:7px 8px!important;}
    .modal-box{clip-path:none!important;border-radius:8px 8px 0 0;}
    .modal-bg{align-items:flex-end!important;padding:0!important;}
  }
  .fade-in{animation:fadeIn .28s ease both}
  .pop-in{animation:popIn .32s cubic-bezier(.34,1.4,.64,1) both}
  .live{animation:pulse 2s infinite}
  .spin{animation:spin .75s linear infinite}
  .glow{animation:glow 3s ease-in-out infinite}
  .float{animation:float 3.5s ease-in-out infinite}
  .btn{
    cursor:pointer;border:none;outline:none;
    font-family:'Orbitron',sans-serif;font-weight:700;
    letter-spacing:.1em;text-transform:uppercase;
    transition:all .13s ease;
    display:inline-flex;align-items:center;gap:8px;
    position:relative;overflow:hidden;
    border-radius:3px;
  }
  .btn:hover{ transform:translateY(-3px); filter:brightness(1.12); }
  .btn:active{ transform:translateY(2px); filter:brightness(0.88); }
  .btn:disabled{ opacity:.35; pointer-events:none; box-shadow:none !important; }
  .btn-orange{
    background:linear-gradient(180deg,#FF9040 0%,#FF6B00 50%,#CC4400 100%);
    color:#050507;
    border-top:1px solid #FFB060;
    border-bottom:3px solid #882200;
    box-shadow:0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6) !important;
  }
  .btn-orange:hover{
    box-shadow:0 10px 24px rgba(255,107,0,0.5),0 3px 8px rgba(0,0,0,0.7) !important;
  }
  .btn-green{
    background:linear-gradient(180deg,#20E870 0%,#00C860 50%,#008040 100%);
    color:#020F06;
    border-top:1px solid #40FF90;
    border-bottom:3px solid #004020;
    box-shadow:0 4px 14px rgba(0,232,122,0.3),0 2px 4px rgba(0,0,0,0.6) !important;
  }
  .btn-green:hover{
    box-shadow:0 10px 24px rgba(0,232,122,0.5),0 3px 8px rgba(0,0,0,0.7) !important;
  }
  .btn-red{
    background:linear-gradient(180deg,#2a0810 0%,#1a0408 50%,#0a0203 100%);
    color:#FF2040;
    border-top:1px solid #3a1020;
    border-bottom:3px solid #050102;
    box-shadow:0 4px 14px rgba(255,32,64,0.2),0 2px 4px rgba(0,0,0,0.6) !important;
  }
  .btn-red:hover{
    box-shadow:0 10px 24px rgba(255,32,64,0.4),0 3px 8px rgba(0,0,0,0.7) !important;
  }
  .btn-blue{
    background:linear-gradient(180deg,#20A8E0 0%,#0088CC 50%,#004880 100%);
    color:#000810;
    border-top:1px solid #40C8FF;
    border-bottom:3px solid #002040;
    box-shadow:0 4px 14px rgba(0,168,255,0.2),0 2px 4px rgba(0,0,0,0.6) !important;
  }
  .btn-blue:hover{
    box-shadow:0 10px 24px rgba(0,168,255,0.4),0 3px 8px rgba(0,0,0,0.7) !important;
  }
  .btn-yellow{
    background:linear-gradient(180deg,#FFE040 0%,#FFD020 50%,#CC9000 100%);
    color:#0F0A00;
    border-top:1px solid #FFF060;
    border-bottom:3px solid #805800;
    box-shadow:0 4px 14px rgba(255,208,32,0.25),0 2px 4px rgba(0,0,0,0.6) !important;
  }
  .btn-yellow:hover{
    box-shadow:0 10px 24px rgba(255,208,32,0.45),0 3px 8px rgba(0,0,0,0.7) !important;
  }
  .btn-ghost{
    background:transparent !important;
    background-image:none !important;
    border:1px solid currentColor;
    border-bottom:3px solid currentColor;
    opacity:0.85;
    box-shadow:0 3px 8px rgba(0,0,0,0.4) !important;
  }
  .btn-ghost:hover{
    opacity:1;
    box-shadow:0 8px 20px rgba(0,0,0,0.5) !important;
  }
  .field{background:#0A0A0E;border:1px solid #1C1C2C;border-radius:3px;
    color:#F4F4FF;padding:9px 12px;font-size:13px;width:100%;
    font-family:'Rajdhani',sans-serif;font-weight:500;transition:border-color .15s,box-shadow .15s}
  .field:focus{outline:none;border-color:#FF6B00;box-shadow:0 0 0 2px #FF6B0030}
  .field::placeholder{color:#32324A}
  .mono{font-family:'Share Tech Mono',monospace}
  .tag{display:inline-flex;align-items:center;padding:2px 8px;font-size:10px;font-weight:700;
    letter-spacing:.07em;text-transform:uppercase;
    clip-path:polygon(5px 0%,100% 0%,calc(100% - 5px) 100%,0% 100%)}
  .nav-item{
    cursor:pointer;transition:all .13s ease;
    border-left:3px solid transparent;
    border-bottom:1px solid rgba(0,0,0,0.4);
    background:linear-gradient(90deg,#080810,#060608);
    box-shadow:inset 0 1px 0 rgba(255,255,255,0.03),inset 0 -1px 0 rgba(0,0,0,0.5);
  }
  .nav-item:hover{
    background:linear-gradient(90deg,#1e1208,#120a04) !important;
    border-left-color:#FF6B0077 !important;
    transform:translateX(3px);
    box-shadow:inset 0 1px 0 rgba(255,150,0,0.08),inset 0 -1px 0 rgba(0,0,0,0.6),4px 0 16px rgba(255,107,0,0.12) !important;
  }
  .nav-active{
    background:linear-gradient(90deg,#221208,#160c04) !important;
    border-left:3px solid #FF6B00 !important;
    box-shadow:inset 0 1px 0 rgba(255,150,0,0.12),inset 0 -1px 0 rgba(0,0,0,0.7),inset 0 0 30px rgba(255,107,0,0.08),4px 0 20px rgba(255,107,0,0.2) !important;
  }
  .card{background:#111119;border:1px solid #1C1C2C}
  .tab-btn{background:none;border:none;cursor:pointer;padding:8px 16px;
    font-family:'Rajdhani',sans-serif;font-weight:700;font-size:12px;
    border-bottom:2px solid transparent;transition:all .15s;
    color:#32324A;text-transform:uppercase;letter-spacing:.08em}
  .tab-btn:hover{color:#6868A0}
  .tab-btn.on{color:#FF6B00;border-bottom-color:#FF6B00}
  .modal-bg{position:fixed;inset:0;background:#000D;z-index:2000;
    display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(6px)}
  .modal-box{background:#0D0D15;border:1px solid #FF6B0044;max-height:92vh;overflow:hidden;
    display:flex;flex-direction:column;width:100%;
    clip-path:polygon(14px 0%,100% 0%,100% calc(100% - 14px),calc(100% - 14px) 100%,0% 100%,0% 14px);
    animation:popIn .3s ease;box-shadow:0 0 80px #FF6B0015}
  .ticker-wrap{overflow:hidden;white-space:nowrap}
  .ticker-inner{display:inline-flex;animation:ticker 30s linear infinite}
  .ticker-inner:hover{animation-play-state:paused}
  .xp-bar{height:4px;background:#1C1C2C;overflow:hidden}
  .xp-fill{height:100%;background:linear-gradient(90deg,#FF6B00,#FFA500);transition:width 1s ease}
  .mission-bar{height:7px;background:#1C1C2C;overflow:hidden;position:relative}
  .mission-fill{height:100%;background:linear-gradient(90deg,#FF6B00,#FFA500);transition:width 1.2s ease;position:relative}
  .mission-fill::after{content:'';position:absolute;right:0;top:0;bottom:0;width:10px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.3))}
  .progress{height:4px;background:#1C1C2C;overflow:hidden}
  .progress-fill{height:100%;transition:width .8s ease}
  .hex{clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%);
    display:flex;align-items:center;justify-content:center;font-family:'Orbitron',sans-serif;font-weight:900}
  table{width:100%;border-collapse:collapse}
  th{padding:9px 12px;text-align:left;font-size:10px;font-weight:700;color:#32324A;
    text-transform:uppercase;letter-spacing:.09em;background:#0D0D15;border-bottom:1px solid #1C1C2C}
  td{padding:10px 12px;border-bottom:1px solid #1C1C2C18;font-size:13px}
  tr:hover td{background:#16161F!important}
  .kpi-bar{display:flex;border-top:1px solid #1C1C2C;background:#0D0D15;flex-shrink:0}
  .kpi-item{flex:1;padding:7px 14px;border-right:1px solid #1C1C2C;display:flex;align-items:center;gap:9px}
  .kpi-item:last-child{border-right:none}
  .msg-mine{align-self:flex-end}
  .msg-other{align-self:flex-start}
  .corner-tl{position:absolute;top:0;left:0;width:44px;height:44px;
    border-top:2px solid #FF6B00;border-left:2px solid #FF6B00;pointer-events:none;z-index:5}
`;

// Inyectar CSS global una sola vez
(function(){
  if(typeof document==="undefined") return;
  if(document.getElementById("boolean-global-css")) return;
  const el=document.createElement("style");
  el.id="boolean-global-css";
  el.textContent=css;
  document.head.appendChild(el);
})();

const Spin = ({s=18}) => <div style={{width:s,height:s,border:`2px solid ${B.border}`,borderTopColor:B.orange,borderRadius:"50%"}} className="spin"/>;
const Dot  = ({c,pulse,s=7}) => <div style={{width:s,height:s,borderRadius:"50%",background:c,flexShrink:0}} className={pulse?"live":""}/>;

const Bb = ({label,onClick,color=B.orange,ghost,small,disabled,icon,style={},full,saving}) => {
  const STYLES = {
    [B.orange]: {
      bg:"linear-gradient(180deg,#FF9040 0%,#FF6B00 50%,#CC4400 100%)",
      color:"#050507", borderTop:"1px solid #FFB060", borderBottom:"3px solid #882200",
      shadow:"0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(255,107,0,0.55),0 4px 8px rgba(0,0,0,0.7)",
    },
    [B.green]: {
      bg:"linear-gradient(180deg,#20E870 0%,#00C860 50%,#008040 100%)",
      color:"#020F06", borderTop:"1px solid #40FF90", borderBottom:"3px solid #004020",
      shadow:"0 4px 14px rgba(0,232,122,0.3),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(0,232,122,0.5),0 4px 8px rgba(0,0,0,0.7)",
    },
    [B.red]: {
      bg:"linear-gradient(180deg,#2a0810 0%,#1a0408 50%,#0a0203 100%)",
      color:"#FF2040", borderTop:"1px solid #3a1020", borderBottom:"3px solid #050102",
      shadow:"0 4px 14px rgba(255,32,64,0.2),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(255,32,64,0.4),0 4px 8px rgba(0,0,0,0.7)",
    },
    [B.blue]: {
      bg:"linear-gradient(180deg,#20A8E0 0%,#0088CC 50%,#004880 100%)",
      color:"#000810", borderTop:"1px solid #40C8FF", borderBottom:"3px solid #002040",
      shadow:"0 4px 14px rgba(0,168,255,0.25),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(0,168,255,0.45),0 4px 8px rgba(0,0,0,0.7)",
    },
    [B.yellow||"#FFD020"]: {
      bg:"linear-gradient(180deg,#FFE040 0%,#FFD020 50%,#CC9000 100%)",
      color:"#0F0A00", borderTop:"1px solid #FFF060", borderBottom:"3px solid #805800",
      shadow:"0 4px 14px rgba(255,208,32,0.25),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(255,208,32,0.45),0 4px 8px rgba(0,0,0,0.7)",
    },
    [B.purple||"#9B6DFF"]: {
      bg:"linear-gradient(180deg,#7050E0 0%,#5030C0 50%,#301880 100%)",
      color:"#F0E8FF", borderTop:"1px solid #9070FF", borderBottom:"3px solid #180840",
      shadow:"0 4px 14px rgba(155,109,255,0.25),0 2px 4px rgba(0,0,0,0.6)",
      shadowHover:"0 10px 24px rgba(155,109,255,0.45),0 4px 8px rgba(0,0,0,0.7)",
    },
  };
  const s = STYLES[color] || STYLES[B.orange];
  const baseStyle = ghost ? {
    background:"transparent",
    color:color,
    border:`1px solid ${color}77`,
    borderBottom:`2px solid ${color}44`,
    boxShadow:"0 3px 8px rgba(0,0,0,0.4)",
  } : {
    background:s.bg,
    color:s.color,
    border:"none",
    borderTop:s.borderTop,
    borderBottom:s.borderBottom,
    boxShadow:s.shadow,
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled||saving}
      onMouseOver={e=>{
        if(disabled||saving) return;
        e.currentTarget.style.transform="translateY(-3px)";
        e.currentTarget.style.filter="brightness(1.12)";
        e.currentTarget.style.boxShadow=ghost?`0 8px 20px rgba(0,0,0,0.5)`:s.shadowHover;
      }}
      onMouseOut={e=>{
        e.currentTarget.style.transform="";
        e.currentTarget.style.filter="";
        e.currentTarget.style.boxShadow=baseStyle.boxShadow||"";
      }}
      onMouseDown={e=>{ e.currentTarget.style.transform="translateY(2px)"; e.currentTarget.style.filter="brightness(0.85)"; }}
      onMouseUp={e=>{ e.currentTarget.style.transform="translateY(-3px)"; e.currentTarget.style.filter="brightness(1.12)"; }}
      style={{
        ...baseStyle,
        cursor:disabled||saving?"not-allowed":"pointer",
        opacity:disabled||saving?0.4:1,
        padding:small?"6px 14px":"12px 22px",
        fontSize:small?10:12,
        fontFamily:"'Orbitron',sans-serif",
        fontWeight:700,
        letterSpacing:".1em",
        textTransform:"uppercase",
        borderRadius:3,
        display:"inline-flex",
        alignItems:"center",
        gap:8,
        transition:"transform .13s ease,filter .13s ease",
        width:full?"100%":"auto",
        justifyContent:full?"center":"flex-start",
        position:"relative",
        overflow:"hidden",
        ...style,
      }}>
      {icon&&<span>{icon}</span>}
      {saving?"GUARDANDO...":label}
    </button>
  );
};




const Tg = ({label,color}) => (
  <span className="tag" style={{background:color+"20",color,border:`1px solid ${color}33`}}>{label}</span>
);

const FL = ({label,color=B.t3,req}) => (
  <div style={{fontSize:10,color:req?B.orange:color,fontWeight:700,letterSpacing:".09em",textTransform:"uppercase",marginBottom:6}}>
    {req&&<span style={{color:B.orange,marginRight:3}}>*</span>}{label}
  </div>
);

const ToastStack = ({items, onDismiss}) => (
  <div style={{position:"fixed",bottom:24,right:24,zIndex:9999,display:"flex",
    flexDirection:"column-reverse",gap:8}}>
    {items.map(t=>(
      <div key={t.id} style={{background:B.card,
        border:`1px solid ${t.type==="success"?B.green:t.type==="error"?B.red:B.orange}55`,
        borderLeft:`3px solid ${t.type==="success"?B.green:t.type==="error"?B.red:B.orange}`,
        padding:"11px 16px",display:"flex",alignItems:"center",gap:10,fontSize:13,maxWidth:340,
        clipPath:"polygon(8px 0%,100% 0%,100% 100%,0% 100%,0% 8px)",
        boxShadow:"0 8px 32px #00000066",animation:"popIn .3s ease"}}>
        <span style={{fontSize:16,color:t.type==="success"?B.green:t.type==="error"?B.red:B.orange}}>
          {t.type==="success"?"✓":t.type==="error"?"✗":"!"}
        </span>
        <span style={{flex:1,color:B.t1,fontWeight:600}}>{t.msg}</span>
        <button className="btn" onClick={()=>onDismiss(t.id)} style={{background:"none",color:B.t3,fontSize:18,padding:0}}>×</button>
      </div>
    ))}
  </div>
);

const Modal = ({title,onClose,children,width=680}) => (
  <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&onClose()}>
    <div className="modal-box" style={{maxWidth:width}}>
      <div style={{padding:"14px 22px",borderBottom:`1px solid ${B.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0,background:B.panel}}>
        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:700,color:B.orange,letterSpacing:".07em"}}>{title}</div>
        <button className="btn" onClick={onClose} style={{background:"none",color:B.t3,fontSize:22,padding:0}}>×</button>
      </div>
      <div style={{padding:22,overflowY:"auto",flex:1}}>{children}</div>
    </div>
  </div>
);
const BtnVolver = ({onClick, label="← VOLVER"}) => (
  <button onClick={onClick}
    onMouseOver={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 10px 24px rgba(255,107,0,0.55),0 4px 8px rgba(0,0,0,0.7)";e.currentTarget.style.filter="brightness(1.12)";}}
    onMouseOut={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6)";e.currentTarget.style.filter="";}}
    onMouseDown={e=>{e.currentTarget.style.transform="translateY(2px)";e.currentTarget.style.filter="brightness(0.85)";}}
    onMouseUp={e=>{e.currentTarget.style.transform="translateY(-3px)";}}
    style={{
      background:"linear-gradient(180deg,#FF9040 0%,#FF6B00 50%,#CC4400 100%)",
      color:"#050507", border:"none",
      borderTop:"1px solid #FFB060", borderBottom:"3px solid #882200",
      padding:"11px 20px", fontSize:11, fontWeight:700,
      fontFamily:"'Orbitron',sans-serif", letterSpacing:".1em",
      textTransform:"uppercase", borderRadius:3, cursor:"pointer",
      display:"inline-flex", alignItems:"center", gap:8,
      boxShadow:"0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6)",
      transition:"transform .13s ease,filter .13s ease",
    }}>
    {label}
  </button>
);

// ─── NOTIFICACIONES EN TIEMPO REAL (sesión activa) ────────────
// No es push del sistema operativo (eso necesitaría Firebase/FCM y
// que la app esté instalada) — son avisos que aparecen mientras la
// persona está logueada con la app abierta, usando la misma
// tecnología de tiempo real que ya usa el chat.
// ─── COMPARTIR UBICACIÓN — solo Técnico, mientras la app está abierta ──
// Usa la ubicación del navegador (GPS del celular) y la sube a Supabase
// cada ~10 segundos. Es el mismo mecanismo de tiempo real que el chat,
// aplicado a una tabla de posiciones en vez de mensajes.
const CompartirUbicacion = ({perfil}) => {
  const esTecnico = perfil?.rol==="TECNICO";
  const miId = perfil?.auth_id || perfil?.id;
  const [compartiendo, setCompartiendo] = useState(true);
  const [error, setError] = useState(null);
  const ultimoEnvioRef = useRef(0);
  const watchIdRef = useRef(null);

  useEffect(()=>{
    if(!esTecnico || !miId || !compartiendo) return;
    if(!("geolocation" in navigator)){
      setError("Este dispositivo no permite compartir ubicación");
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos)=>{
        const ahora = Date.now();
        // Throttle: no escribir más de una vez cada ~10 segundos,
        // aunque el GPS avise cambios más seguido.
        if(ahora - ultimoEnvioRef.current < 10000) return;
        ultimoEnvioRef.current = ahora;
        supabase.from("ubicaciones_tecnico").upsert({
          tecnico_id: miId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precision_m: pos.coords.accuracy,
          compartiendo: true,
          actualizado_at: new Date().toISOString(),
        }, {onConflict:"tecnico_id"}).then(({error})=>{ if(error) setError(error.message); });
      },
      (err)=>{ setError("No se pudo acceder a la ubicación — revisá los permisos del navegador"); },
      {enableHighAccuracy:true, maximumAge:10000, timeout:15000}
    );

    return ()=>{
      if(watchIdRef.current!=null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  },[esTecnico, miId, compartiendo]);

  // Al dejar de compartir (toggle apagado), avisar en la base para
  // que el mapa del Director lo muestre como "sin compartir" en vez
  // de mostrar una posición vieja como si fuera actual.
  useEffect(()=>{
    if(!esTecnico || !miId || compartiendo) return;
    supabase.from("ubicaciones_tecnico").update({compartiendo:false}).eq("tecnico_id",miId);
  },[compartiendo, esTecnico, miId]);

  if(!esTecnico) return null;

  return (
    <div style={{position:"fixed",bottom:80,left:12,zIndex:150,display:"flex",alignItems:"center",gap:8,
      background:B.card,border:`1px solid ${B.border}`,padding:"6px 12px",borderRadius:20,fontSize:11}}>
      <Dot c={compartiendo?B.green:B.t3} pulse={compartiendo} s={7}/>
      <span style={{color:compartiendo?B.t2:B.t3}}>{compartiendo?"Compartiendo ubicación":"Ubicación pausada"}</span>
      <button onClick={()=>setCompartiendo(v=>!v)}
        style={{background:"none",border:"none",color:B.orange,fontSize:10,fontWeight:700,cursor:"pointer",padding:0}}>
        {compartiendo?"PAUSAR":"REANUDAR"}
      </button>
      {error && <span title={error} style={{color:B.red,fontSize:10,maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>⚠ No se pudo enviar</span>}
    </div>
  );
};


// ─── MAPA EN VIVO — solo Director, por ahora ────────────────────
// Leaflet + OpenStreetMap (gratis, sin clave) + Supabase Realtime
// para que los puntos se muevan solos en cuanto un técnico actualiza
// su posición — mismo mecanismo que ya usa el chat.
const COLORES_MARCADOR = [B.orange, B.blue, B.green, B.purple, B.teal, B.yellow, B.red];

const MapaEnVivo = ({toast}) => {
  const mapaRef = useRef(null);
  const contenedorRef = useRef(null);
  const marcadoresRef = useRef({}); // tecnico_id -> marcador Leaflet
  const [tecnicos, setTecnicos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activos, setActivos] = useState(0);

  // Inicializar el mapa una sola vez
  useEffect(()=>{
    if(!contenedorRef.current || mapaRef.current) return;
    if(!L){ toast("Falta cargar la librería de mapas (Leaflet)"); return; }
    mapaRef.current = L.map(contenedorRef.current).setView([-32.5, -55.8], 7); // centro aprox. Uruguay
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors", maxZoom: 19,
    }).addTo(mapaRef.current);
    return ()=>{ if(mapaRef.current){ mapaRef.current.remove(); mapaRef.current=null; } };
  },[]);

  const iconoPara = (color, inicial) => L.divIcon({
    className: "",
    html: `<div style="width:34px;height:34px;border-radius:50%;background:${color};border:3px solid #fff;
      display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:13px;
      font-family:sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.4)">${inicial}</div>`,
    iconSize: [34,34], iconAnchor: [17,17],
  });

  const actualizarMarcador = (tec, ubic) => {
    if(!L || !mapaRef.current || !ubic?.lat || !ubic?.compartiendo) {
      // Sin ubicación activa: si tenía marcador, lo saca del mapa
      if(marcadoresRef.current[tec.id]){
        marcadoresRef.current[tec.id].remove();
        delete marcadoresRef.current[tec.id];
      }
      return;
    }
    const color = COLORES_MARCADOR[tec._colorIdx % COLORES_MARCADOR.length];
    const inicial = (tec.nombre||"?")[0].toUpperCase();
    const pos = [ubic.lat, ubic.lng];
    if(marcadoresRef.current[tec.id]){
      marcadoresRef.current[tec.id].setLatLng(pos);
    } else {
      const m = L.marker(pos, {icon: iconoPara(color, inicial)}).addTo(mapaRef.current);
      m.bindPopup(`<b>${tec.nombre} ${tec.apellido}</b><br/>${tec.empresa_codigo||""}`);
      marcadoresRef.current[tec.id] = m;
    }
  };

  const cargar = async () => {
    setLoading(true);
    const {data: tecs} = await supabase.from("usuarios").select("*")
      .eq("rol","TECNICO").eq("activo",true);
    const {data: ubics} = await supabase.from("ubicaciones_tecnico").select("*");
    const ubicPorId = {}; (ubics||[]).forEach(u=>{ ubicPorId[u.tecnico_id]=u; });

    const tecsConColor = (tecs||[]).map((t,i)=>({...t, _colorIdx:i}));
    setTecnicos(tecsConColor);
    setActivos(tecsConColor.filter(t=>ubicPorId[t.id]?.compartiendo).length);
    setLoading(false);

    // Esperar a que el mapa esté listo antes de plantar los marcadores
    setTimeout(()=>{
      tecsConColor.forEach(t=> actualizarMarcador(t, ubicPorId[t.id]));
    }, 200);
  };

  useEffect(()=>{ cargar(); },[]);

  // Suscripción en tiempo real — cuando cualquier técnico actualiza su
  // posición, mover su marcador sin recargar nada más.
  useEffect(()=>{
    const sub = supabase.channel("mapa_ubicaciones_tecnico")
      .on("postgres_changes",{event:"*",schema:"public",table:"ubicaciones_tecnico"},
        payload=>{
          const ubic = payload.new;
          if(!ubic) return;
          const tec = tecnicos.find(t=>t.id===ubic.tecnico_id);
          if(tec) actualizarMarcador(tec, ubic);
          setActivos(prev=>{
            // recalcular contador de forma simple, recargando
            return prev;
          });
        }
      ).subscribe();
    return ()=>{ supabase.removeChannel(sub); };
  },[tecnicos]);

  return (
    <div style={{maxWidth:1100,padding:"0 0 40px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MÓDULO DE</div>
          <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>MAPA EN VIVO</h1>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <Dot c={B.green} pulse s={7}/>
          <span style={{fontSize:11,color:B.t2}}>{activos} de {tecnicos.length} técnicos compartiendo ubicación</span>
          <Bb label="↻" onClick={cargar} small ghost color={B.orange}/>
        </div>
      </div>
      {loading && <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>}
      <div ref={contenedorRef} style={{width:"100%",height:600,background:B.card,border:`1px solid ${B.border}`,
        borderRadius:4}}/>
      <div style={{fontSize:10,color:B.t3,marginTop:10,lineHeight:1.6}}>
        Los técnicos solo aparecen mientras tienen la app abierta y activaron "Compartir ubicación" —
        es una limitación del navegador, no del sistema. Mapa © colaboradores de OpenStreetMap.
      </div>
    </div>
  );
};


const NotificacionesRealtime = ({perfil, casos, toast, view}) => {
  const miId = perfil?.auth_id || perfil?.id;
  const esRolTecnico = perfil?.rol==="TECNICO";
  const esRolSupervisor = perfil?.rol==="SUPERVISOR";
  const yaNotificadosSLA = useRef(new Set());
  const yaNotificadosOutlier = useRef(new Set());
  const viewRef = useRef(view);
  useEffect(()=>{ viewRef.current = view; },[view]);

  // ── A) Caso nuevo asignado al técnico ──
  useEffect(()=>{
    if(!miId || !esRolTecnico) return;
    const sub = supabase.channel("notif_casos_asignados")
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"casos"},
        payload=>{
          const antes = payload.old?.tecnico_id;
          const ahora = payload.new?.tecnico_id;
          if(ahora===miId && antes!==miId){
            toast(`📦 Nuevo caso asignado: ${payload.new.razon_social||"sin nombre"}`, 5000);
          }
        }
      ).subscribe();
    return ()=>{ supabase.removeChannel(sub); };
  },[miId, esRolTecnico]);

  // ── B) Mensaje de chat recibido ──
  useEffect(()=>{
    if(!miId) return;
    const sub = supabase.channel("notif_chat_mensajes")
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"mensajes_chat"},
        payload=>{
          const m = payload.new;
          if(!m || m.autor_id===miId) return;
          if(viewRef.current==="comunicaciones") return; // ya lo está viendo
          const esParaMi = m.canal_id===`grupo_${perfil?.empresa_codigo}` ||
                            (m.canal_id||"").includes(miId);
          if(esParaMi){
            const preview = (m.texto||"").slice(0,60);
            toast(`💬 ${m.autor_nombre||"Mensaje"}: ${preview}`, 5000);
          }
        }
      ).subscribe();
    return ()=>{ supabase.removeChannel(sub); };
  },[miId, perfil?.empresa_codigo]);

  // ── C) SLA por vencer — 1 día antes, al técnico asignado ──
  useEffect(()=>{
    if(!esRolTecnico) return;
    const revisar = () => {
      const hoy = new Date();
      const key = `boolean_sla_notif_${miId}_${hoy.toISOString().slice(0,10)}`;
      let notifHoy = [];
      try{ notifHoy = JSON.parse(localStorage.getItem(key)||"[]"); }catch{}
      (casos||[]).forEach(c=>{
        if(!c.sla_deadline || yaNotificadosSLA.current.has(c.id) || notifHoy.includes(c.id)) return;
        const deadline = new Date(c.sla_deadline);
        const horasRestantes = (deadline - hoy) / 3600000;
        if(horasRestantes > 0 && horasRestantes <= 24){
          toast(`⏱ SLA por vencer mañana: ${c.razon_social||"caso"} — ${deadline.toLocaleDateString("es-UY")}`, 6000);
          yaNotificadosSLA.current.add(c.id);
          notifHoy.push(c.id);
          try{ localStorage.setItem(key, JSON.stringify(notifHoy)); }catch{}
        }
      });
    };
    revisar();
    const intervalo = setInterval(revisar, 20*60*1000); // cada 20 minutos
    return ()=>clearInterval(intervalo);
  },[esRolTecnico, casos, miId]);

  // ── D) Alerta B3 (outlier) — al supervisor correspondiente ──
  useEffect(()=>{
    if(!esRolSupervisor || !ANALYTICS_API_URL) return;
    const revisar = async () => {
      try{
        const res = await fetch(`${ANALYTICS_API_URL}/alertas?equipo=${perfil?.empresa_codigo}`, {
          headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`},
        });
        if(!res.ok) return;
        const data = await res.json();
        (data.casos_outlier||[]).forEach(o=>{
          if(o.justificado || yaNotificadosOutlier.current.has(o.caso_id)) return;
          toast(`🔍 Caso atípico requiere tu revisión: ${o.razon_social||"caso"} (${o.veces_promedio}x el promedio)`, 6000);
          yaNotificadosOutlier.current.add(o.caso_id);
        });
      }catch{} // si falla, no interrumpe nada más de la app
    };
    const primerChequeo = setTimeout(revisar, 4000); // espera a que cargue la sesión
    const intervalo = setInterval(revisar, 20*60*1000);
    return ()=>{ clearTimeout(primerChequeo); clearInterval(intervalo); };
  },[esRolSupervisor, perfil?.empresa_codigo]);

  return null; // no renderiza nada visible, solo dispara toasts
};


const Ticker = ({casos, perfil}) => {
  const [alertasTicker, setAlertasTicker] = useState([]);

  useEffect(()=>{
    if(!perfil || !ANALYTICS_API_URL) return;
    // Se pide una sola vez por sesión — el resumen es "del día", no hace
    // falta refrescarlo a cada rato.
    const esRegional = perfil?.rol==="REGIONAL";
    const equipo = esRegional ? perfil?.empresa_codigo : "";
    const puedeVer = ["DIRECTOR","REGIONAL"].includes(perfil?.rol);
    if(!puedeVer) return;
    const params = new URLSearchParams();
    if(equipo) params.set("equipo", equipo);
    fetch(`${ANALYTICS_API_URL}/alertas?${params}`, {
      headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`},
    }).then(r=>r.ok?r.json():null)
      .then(d=>{ if(d?.resumen_ticker) setAlertasTicker(d.resumen_ticker); })
      .catch(()=>{}); // si falla, el ticker sigue funcionando sin esto
  },[perfil?.rol, perfil?.empresa_codigo]);

  const breach=casos.filter(c=>!["FINALIZADO","CANCELADO"].includes(c.estado||"")&&c.sla_deadline&&new Date(c.sla_deadline)<new Date()).length;
  const items=[`◈ ${casos.length} casos en el sistema`,`⚠ ${breach} casos con SLA vencido`,`✓ ${casos.filter(c=>c.estado==="FINALIZADO").length} casos resueltos`,`⚙ ${casos.filter(c=>c.estado==="EN_PROCESO").length} en progreso`,
    ...alertasTicker,
    `★ BOOLEAN · La lógica detrás de toda la operación`];
  const full=[...items,...items];
  return (
    <div style={{background:B.orange,height:24,display:"flex",alignItems:"center",overflow:"hidden",flexShrink:0}}>
      <div style={{background:B.void,color:B.orange,padding:"0 14px",height:"100%",display:"flex",alignItems:"center",fontSize:9,fontWeight:700,letterSpacing:".18em",flexShrink:0,borderRight:`1px solid ${B.orange}55`}}>● LIVE</div>
      <div className="ticker-wrap" style={{flex:1}}>
        <div className="ticker-inner">{full.map((t,i)=><span key={i} style={{fontSize:11,fontWeight:600,color:"#050507",paddingRight:70,whiteSpace:"nowrap"}}>{t}</span>)}</div>
      </div>
    </div>
  );
};

const Login = ({onLogin}) => {
  const [email,setEmail]=useState(""); const [pass,setPass]=useState("");
  const [loading,setL]=useState(false); const [err,setErr]=useState("");
  const go = async () => {
    if(!email||!pass){setErr("Completá usuario y contraseña");return;}
    setL(true);setErr("");
    // Usuarios sin correo real: se ingresa solo el nombre de usuario y se completa el dominio interno.
    const login = email.trim().toLowerCase();
    const {data,error}=await supabase.auth.signInWithPassword({email: login.includes("@") ? login : `${login}@boolean.local`,password:pass});
    if(error){setErr(error.message);setL(false);return;}
    onLogin(data.user);
  };
  return (
    <div style={{minHeight:"100vh",background:B.void,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div className="pop-in" style={{width:"100%",maxWidth:420,background:B.panel,border:`1px solid ${B.orange}33`,padding:38,clipPath:"polygon(16px 0%,100% 0%,100% calc(100% - 16px),calc(100% - 16px) 100%,0% 100%,0% 16px)",boxShadow:`0 0 80px ${B.orange}15`}}>
        <div style={{textAlign:"center",marginBottom:34}}>
          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:38,fontWeight:900,color:B.orange,letterSpacing:".06em",lineHeight:1}} className="glow">BOOLEAN</div>
          <div style={{width:220,height:2,background:`linear-gradient(90deg,transparent,${B.orange},${B.amber},transparent)`,margin:"12px auto 14px"}}/>
          <div style={{fontSize:11,color:B.t2,letterSpacing:".1em",textTransform:"uppercase"}}>La lógica detrás de toda la operación</div>
        </div>
        <div style={{marginBottom:12}}><FL label="Usuario o email" req/><input className="field" type="text" autoCapitalize="none" autoCorrect="off" placeholder="usuario" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()}/></div>
        <div style={{marginBottom:20}}><FL label="Contraseña" req/><input className="field" type="password" placeholder="••••••••" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()}/></div>
        {err&&<div style={{background:B.redDim,border:`1px solid ${B.red}33`,borderLeft:`3px solid ${B.red}`,padding:"9px 13px",marginBottom:14,fontSize:12,color:B.red}}>{err}</div>}
        <Bb label={loading?"INGRESANDO...":"INGRESAR AL SISTEMA"} onClick={go} disabled={loading} full/>
        <div style={{marginTop:18,padding:12,background:B.deep,border:`1px solid ${B.border}`,fontSize:11,color:B.t3,lineHeight:1.8}}>
          <span style={{color:B.orange,fontWeight:700,fontSize:10}}>PRIMER ACCESO: </span>Supabase → Authentication → Users → Add user
        </div>
      </div>
    </div>
  );
};

const Sidebar = ({view,setView,user,onLogout,casos,perfil,noLeidosChat}) => {
  const isMobile = useMobile();
  const breach=casos.filter(c=>!["FINALIZADO","CANCELADO"].includes(c.estado||"")&&c.sla_deadline&&new Date(c.sla_deadline)<new Date()).length;
  const abiertos=casos.filter(c=>!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
  const rol=perfil?.rol||"DIRECTOR";

  const MENU_COMPLETO=[
    {id:"mision",        icon:"◎",  emoji:"🎯", label:"MISIÓN",          roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"]},
    {id:"ruta",          icon:"🗺", emoji:"🗺", label:"RUTA",             roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"]},
    {id:"casos",         icon:"≣",  emoji:"📋", label:"CASOS",            roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"], badge:abiertos},
    {id:"nuevo",         icon:"+",  emoji:"➕", label:"NUEVO",            roles:["DIRECTOR","REGIONAL","SUPERVISOR"]},
    {id:"bulk",          icon:"⬆", emoji:"📤", label:"CARGA",            roles:["DIRECTOR","REGIONAL","SUPERVISOR"]},
    {id:"analitica",     icon:"◑",  emoji:"📊", label:"ANÁLISIS",         roles:["DIRECTOR","REGIONAL","SUPERVISOR"]},
    {id:"comunicaciones",icon:"💬", emoji:"💬", label:"CHAT",             roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"], badge:noLeidosChat||0},
    {id:"logros",        icon:"★",  emoji:"🏆", label:"LOGROS",           roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"]},
    {id:"usuarios",      icon:"👥", emoji:"👥", label:"USUARIOS",         roles:["DIRECTOR","REGIONAL"]},
    {id:"almacenes",     icon:"📦", emoji:"📦", label:"STOCK",            roles:["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"]},
    {id:"mapa",          icon:"📍", emoji:"📍", label:"MAPA EN VIVO",     roles:["DIRECTOR"]},
    {id:"config",        icon:"⟲", emoji:"⚙️", label:"CONFIG",           roles:["DIRECTOR"]},
  ];
  const menu=MENU_COMPLETO.filter(m=>m.roles.includes(rol));
  const initials=(user?.email||"U").substring(0,2).toUpperCase();

  // ── MOBILE — barra inferior fija estilo WhatsApp ──────────
  if(isMobile) return (
    <>
      {/* Contenido ocupa toda la pantalla con padding abajo para la barra */}
      <style>{`
        .mobile-main { padding-bottom: 70px !important; }
        .mob-nav-item { flex:1; display:flex; flex-direction:column; align-items:center;
          justify-content:center; padding:6px 2px; cursor:pointer; position:relative;
          min-height:56px; background:none; border:none; }
        .mob-nav-item.active { color: #FF6B00; }
        .mob-nav-item:not(.active) { color: #666; }
      `}</style>
      {/* Barra de alerta SLA si hay breach */}
      {breach>0&&(
        <div style={{position:"fixed",top:0,left:0,right:0,zIndex:200,
          background:B.red,padding:"6px 14px",display:"flex",gap:8,alignItems:"center"}}>
          <span style={{fontSize:12,color:"#fff",fontWeight:700}}>⚠ {breach} SLA VENCIDO{breach>1?"S":""}</span>
        </div>
      )}
      {/* Barra de navegación inferior */}
      <div style={{
        position:"fixed", bottom:0, left:0, right:0, zIndex:200,
        background:"#0A0A0F",
        borderTop:"1px solid #1a1a1a",
        display:"flex", alignItems:"stretch",
        paddingBottom:"env(safe-area-inset-bottom, 0px)",
      }}>
        {menu.slice(0,5).map(item=>(
          <button key={item.id}
            className={`mob-nav-item${view===item.id?" active":""}`}
            onClick={()=>setView(item.id)}>
            <span style={{fontSize:22, lineHeight:1}}>{item.emoji}</span>
            <span style={{fontSize:9,fontWeight:700,marginTop:2,letterSpacing:".02em",
              color:view===item.id?B.orange:"#555"}}>{item.label}</span>
            {item.badge>0&&(
              <span style={{
                position:"absolute",top:6,right:"50%",transform:"translateX(8px)",
                background:B.orange,color:"#050507",
                borderRadius:10,padding:"1px 5px",fontSize:8,fontWeight:900,
                fontFamily:"'Orbitron',sans-serif",minWidth:16,textAlign:"center",
              }}>{item.badge}</span>
            )}
          </button>
        ))}
        {/* Botón más opciones si hay más de 5 items */}
        {menu.length>5&&(
          <MobileMoreMenu menu={menu.slice(5)} view={view} setView={setView} onLogout={onLogout} user={user} perfil={perfil}/>
        )}
        {menu.length<=5&&(
          <button className="mob-nav-item" onClick={onLogout}
            style={{color:"#666"}}>
            <span style={{fontSize:22}}>🚪</span>
            <span style={{fontSize:9,fontWeight:700,marginTop:2,color:"#555"}}>SALIR</span>
          </button>
        )}
      </div>
    </>
  );

  // ── DESKTOP — sidebar lateral original ───────────────────
  return (
    <div style={{width:210,background:B.panel,borderRight:`1px solid ${B.border}`,display:"flex",flexDirection:"column",height:"100%",flexShrink:0,overflowY:"auto"}}>
      <div style={{padding:"8px 16px 6px",borderBottom:`1px solid ${B.border}`,flexShrink:0}}>
        <img src="/logo-boolean.png" alt="BOOLEAN"
          style={{width:"100%",maxWidth:150,height:"auto",display:"block",margin:"0 auto",
            filter:"drop-shadow(0 0 8px #FF6B0033)"}}/>
      </div>
      {breach>0&&(
        <div style={{margin:"6px 10px 0",background:B.redDim,border:`1px solid ${B.red}33`,borderLeft:`2px solid ${B.red}`,padding:"4px 10px",display:"flex",gap:7,alignItems:"center",flexShrink:0}}>
          <Dot c={B.red} pulse s={6}/><span style={{fontSize:10,color:B.red,fontWeight:700}}>{breach} SLA VENCIDO{breach>1?"S":""}</span>
        </div>
      )}
      <nav style={{flex:1,padding:"6px 0"}}>
        {menu.map(item=>(
          <div key={item.id} className={`nav-item ${view===item.id?"nav-active":""}`} onClick={()=>setView(item.id)}
            style={{padding:"8px 14px",display:"flex",alignItems:"center",gap:10,marginBottom:0}}>
            <span style={{fontSize:13,color:view===item.id?"#FF6B00":"#404060",minWidth:18,textAlign:"center",transition:"color .13s"}}>{item.icon}</span>
            <span style={{fontSize:11,fontWeight:700,letterSpacing:".08em",fontFamily:"'Orbitron',sans-serif",
              color:view===item.id?"#FF9040":"#505070",flex:1,transition:"color .13s"}}>{item.label}</span>
            {item.badge>0&&<span style={{
              background:item.id==="comunicaciones"?"#FF2040":"#FF6B00",
              color:"#050507",padding:"2px 7px",fontSize:9,fontWeight:900,
              fontFamily:"'Orbitron',sans-serif",borderRadius:2,
              boxShadow:`0 2px 6px ${item.id==="comunicaciones"?"rgba(255,32,64,0.5)":"rgba(255,107,0,0.5)"}`,
            }}>{item.badge}</span>}
          </div>
        ))}
      </nav>
      <div style={{padding:"8px 14px 10px",borderTop:`1px solid ${B.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:7}}>
          <div style={{width:28,height:28,borderRadius:"50%",background:`linear-gradient(135deg,${B.orange},${B.amber})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:900,fontFamily:"'Orbitron',sans-serif",color:"#050507",flexShrink:0}}>{initials}</div>
          <div style={{minWidth:0}}>
            <div style={{fontSize:11,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{perfil?.nombre||user?.email||""}</div>
            <div style={{fontSize:8,color:B.orange,fontWeight:700,letterSpacing:".06em",marginTop:1}}>
              {perfil?.rol==="REGIONAL"?"REPRESENTANTE REGIONAL":perfil?.rol==="SUPERVISOR"?"SUPERVISOR":perfil?.rol==="TECNICO"?"TÉCNICO DE CAMPO":"DIRECTOR OPERATIVO"}
            </div>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
          <span style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".08em"}}>NIVEL 23</span>
          <span style={{fontSize:9,color:B.amber,fontFamily:"'Share Tech Mono',monospace"}}>8.450 XP</span>
        </div>
        <div className="xp-bar"><div className="xp-fill" style={{width:"84.5%"}}/></div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:7}}>
          <div style={{display:"flex",alignItems:"center",gap:5}}><Dot c={B.green} s={5} pulse/><span style={{fontSize:9,color:B.t3}}>EN LÍNEA</span></div>
          <button className="btn" onClick={onLogout} style={{background:"none",color:B.t3,fontSize:10,padding:"2px 8px",border:`1px solid ${B.border}`}}>SALIR</button>
        </div>
      </div>
    </div>
  );
};

// Menú "más opciones" para mobile cuando hay más de 5 items
const MobileMoreMenu = ({menu, view, setView, onLogout, user, perfil}) => {
  const [open, setOpen] = useState(false);
  const initials=(user?.email||"U").substring(0,2).toUpperCase();
  const hasActive = menu.some(m=>m.id===view);
  return (
    <>
      <button className={`mob-nav-item${hasActive?" active":""}`} onClick={()=>setOpen(o=>!o)}>
        <span style={{fontSize:22}}>☰</span>
        <span style={{fontSize:9,fontWeight:700,marginTop:2,color:hasActive?B.orange:"#555"}}>MÁS</span>
      </button>
      {open&&(
        <>
          {/* Backdrop */}
          <div onClick={()=>setOpen(false)}
            style={{position:"fixed",inset:0,zIndex:290,background:"rgba(0,0,0,0.7)"}}/>
          {/* Panel */}
          <div style={{
            position:"fixed",bottom:70,left:0,right:0,zIndex:295,
            background:"#0A0A0F",borderTop:`2px solid ${B.orange}`,
            padding:"8px 0 8px",
          }}>
            {/* Usuario info */}
            <div style={{padding:"10px 20px 12px",borderBottom:"1px solid #1a1a1a",
              display:"flex",alignItems:"center",gap:12,marginBottom:6}}>
              <div style={{width:38,height:38,borderRadius:"50%",
                background:`linear-gradient(135deg,${B.orange},${B.amber})`,
                display:"flex",alignItems:"center",justifyContent:"center",
                fontSize:13,fontWeight:900,color:"#050507"}}>{initials}</div>
              <div>
                <div style={{fontSize:13,fontWeight:600,color:"#ccc"}}>{perfil?.nombre||user?.email}</div>
                <div style={{fontSize:10,color:B.orange,fontWeight:700}}>
                  {perfil?.rol==="TECNICO"?"TÉCNICO DE CAMPO":perfil?.rol||"DIRECTOR"}
                </div>
              </div>
            </div>
            {menu.map(item=>(
              <button key={item.id} onClick={()=>{setView(item.id);setOpen(false);}}
                style={{
                  width:"100%",padding:"14px 20px",background:"none",border:"none",
                  display:"flex",alignItems:"center",gap:16,cursor:"pointer",
                  borderLeft:`3px solid ${view===item.id?B.orange:"transparent"}`,
                  background:view===item.id?B.orangeDim:"transparent",
                }}>
                <span style={{fontSize:22}}>{item.emoji}</span>
                <span style={{fontSize:15,fontWeight:700,color:view===item.id?B.orange:"#ccc"}}>{item.label}</span>
                {item.badge>0&&<span style={{marginLeft:"auto",background:B.orange,color:"#050507",
                  borderRadius:10,padding:"2px 8px",fontSize:11,fontWeight:900}}>{item.badge}</span>}
              </button>
            ))}
            <div style={{padding:"12px 20px 4px",borderTop:"1px solid #1a1a1a",marginTop:6}}>
              <button onClick={onLogout}
                style={{width:"100%",padding:"12px 0",background:"none",
                  border:`1px solid #333`,color:"#666",cursor:"pointer",
                  fontSize:14,fontWeight:700,borderRadius:2}}>
                CERRAR SESIÓN
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};

// ─── LOGO SVG BOOLEAN ────────────────────────────────────────
const LogoBoolean = ({size=1}) => (
  <img
    src="/logo-boolean.png"
    alt="BOOLEAN — La lógica que convierte decisiones en resultados"
    style={{
      width: Math.round(320*size),
      maxWidth: "100%",
      height: "auto",
      display: "block",
      margin: "0 auto",
      filter: "drop-shadow(0 0 12px #FF6B0044)",
    }}
  />
);

// ─── XP POR ACCIÓN ───────────────────────────────────────────
const XP_ACCIONES = [
  {accion:"Instalación completada",     xp:150, icono:"📦"},
  {accion:"Servicio técnico resuelto",  xp:120, icono:"🔧"},
  {accion:"Retiro completado",          xp:80,  icono:"🔄"},
  {accion:"Visita proactiva",           xp:60,  icono:"👁"},
  {accion:"SLA cumplido",               xp:50,  icono:"⏱"},
  {accion:"Encuesta completada",        xp:20,  icono:"📋"},
  {accion:"Caso recoordinado",          xp:10,  icono:"📅"},
];

// ─── COMPONENTE MISIÓN ───────────────────────────────────────
const Mision = ({casos,setView,user,perfil}) => {
  const [time,setTime]       = useState(new Date());
  const [mensaje,setMensaje] = useState(null);
  const [editMsg,setEditMsg] = useState(false);
  const [nuevoMsg,setNuevoMsg]= useState("");
  const [misiones,setMisiones]= useState([]);
  const [saving,setSaving]   = useState(false);

  const esDirector = perfil?.rol==="DIRECTOR";
  const esTecnico  = perfil?.rol==="TECNICO";

  useEffect(()=>{
    const t=setInterval(()=>setTime(new Date()),1000);
    return()=>clearInterval(t);
  },[]);

  useEffect(()=>{
    // Cargar mensaje activo
    supabase.from("mensajes_director").select("*")
      .eq("activo",true).order("created_at",{ascending:false}).limit(1)
      .then(({data})=>{ if(data?.length) setMensaje(data[0]); });
    // Cargar misiones activas
    supabase.from("misiones_config").select("*").eq("activa",true)
      .then(({data})=>setMisiones(data||[]));
  },[]);

  // Calcular progreso de una misión para el usuario actual
  const calcProgreso = (m) => {
    const misCasos = esTecnico
      ? casos.filter(c=>c.tecnico_id===(perfil?.auth_id||perfil?.id))
      : casos;
    const finalizados = misCasos.filter(c=>c.estado==="FINALIZADO");
    switch(m.metrica){
      case "instalaciones":      return finalizados.filter(c=>c.tipo_proceso==="INSTALACION").length;
      case "servicios_tecnicos": return finalizados.filter(c=>c.tipo_proceso==="SERVICIO_TECNICO").length;
      case "visitas_proactivas": return finalizados.filter(c=>c.tipo_proceso==="VISITA_PROACTIVA").length;
      case "retiros":            return finalizados.filter(c=>c.tipo_proceso==="RETIRO").length;
      case "casos_totales":      return finalizados.length;
      case "sla_cumplido":
        const total = finalizados.length;
        const enTiempo = finalizados.filter(c=>c.sla_deadline&&new Date(c.fecha_cierre||c.updated_at)<new Date(c.sla_deadline)).length;
        return total ? Math.round(enTiempo/total*100) : 0;
      default: return 0;
    }
  };

  // Indicadores según rol
  const total       = casos.length;
  const activos     = casos.filter(c=>!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
  const enProceso   = casos.filter(c=>c.estado==="EN_PROCESO").length;
  const finalizados = casos.filter(c=>c.estado==="FINALIZADO").length;
  const breach      = casos.filter(c=>c.sla_deadline&&new Date(c.sla_deadline)<new Date()&&!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
  const slaComp     = total ? Math.round(((total-breach)/total)*100) : 100;
  const pendientes  = casos.filter(c=>c.estado==="PENDIENTE").length;
  const sinAsignar  = casos.filter(c=>!c.tecnico_id&&c.estado==="PENDIENTE").length;

  const guardarMensaje = async() => {
    setSaving(true);
    // Desactivar mensajes anteriores
    await supabase.from("mensajes_director").update({activo:false}).eq("activo",true);
    if(nuevoMsg.trim()){
      const{data}=await supabase.from("mensajes_director").insert({
        texto:nuevoMsg.trim(), activo:true,
        autor:user?.email, created_at:new Date().toISOString()
      }).select().single();
      setMensaje(data);
    } else {
      setMensaje(null);
    }
    setEditMsg(false); setSaving(false);
    setNuevoMsg("");
  };

  return (
    <div style={{maxWidth:700,margin:"0 auto",padding:"0 0 40px"}}>

      {/* ── LOGO ── */}
      <div style={{textAlign:"center",padding:"20px 0 8px"}}>
        <LogoBoolean size={0.9}/>
      </div>

      {/* ── MENSAJE DEL DIRECTOR ── */}
      {(mensaje||esDirector)&&(
        <div style={{margin:"16px 0",background:"#1A0400",
          border:`1px solid ${B.orange}`,padding:"14px 16px",position:"relative"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:mensaje?8:0}}>
            <span style={{fontSize:18,flexShrink:0}}>📢</span>
            <div style={{fontSize:10,fontWeight:700,color:B.orange,
              fontFamily:"'Orbitron',sans-serif",letterSpacing:".1em"}}>
              MENSAJE DE OPERACIONES
            </div>
            {esDirector&&(
              <button onClick={()=>{setNuevoMsg(mensaje?.texto||"");setEditMsg(true);}}
                style={{marginLeft:"auto",background:"none",border:`1px solid ${B.orange}44`,
                  color:B.orange,cursor:"pointer",padding:"4px 10px",fontSize:10,flexShrink:0}}>
                {mensaje?"✎ EDITAR":"+ NUEVO"}
              </button>
            )}
          </div>
          {mensaje&&(
            <div style={{fontSize:15,color:"#fff",fontWeight:600,lineHeight:1.6}}>
              {mensaje.texto}
            </div>
          )}
          {!mensaje&&esDirector&&(
            <div style={{fontSize:12,color:B.t3,fontStyle:"italic"}}>
              Sin mensaje activo. Tocá "+ NUEVO" para escribir uno.
            </div>
          )}
        </div>
      )}

      {/* Modal editar mensaje */}
      {editMsg&&(
        <Modal title="📢 MENSAJE DE OPERACIONES" onClose={()=>setEditMsg(false)} width={500}>
          <div style={{marginBottom:14}}>
            <FL label="Mensaje (dejá vacío para eliminar el actual)"/>
            <textarea className="field" rows={4}
              placeholder="Ej: INCIDENTE DE ERROR DE CONEXIÓN GPRS — Todos los técnicos revisar conectividad"
              value={nuevoMsg} onChange={e=>setNuevoMsg(e.target.value)}
              style={{fontSize:14,resize:"vertical"}}/>
          </div>
          <div style={{display:"flex",justifyContent:"flex-end",gap:10,
            paddingTop:14,borderTop:`1px solid ${B.border}`}}>
            <Bb label="CANCELAR" onClick={()=>setEditMsg(false)} ghost small color={B.t2}/>
            <Bb label={saving?"GUARDANDO...":"PUBLICAR"} onClick={guardarMensaje} disabled={saving}/>
          </div>
        </Modal>
      )}

      {/* ── HORA Y FECHA ── */}
      <div style={{textAlign:"center",marginBottom:20}}>
        <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:36,
          fontWeight:700,color:B.orange,letterSpacing:".06em",
          textShadow:`0 0 20px ${B.orange}66`}}>
          {time.toLocaleTimeString("es-UY",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false})}
        </div>
        <div style={{fontSize:12,color:B.t3,marginTop:2,letterSpacing:".08em"}}>
          {time.toLocaleDateString("es-UY",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).toUpperCase()}
        </div>
      </div>

      {/* ── MISIONES ACTIVAS ── */}
      {misiones.length>0&&(
        <div style={{marginBottom:20}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,
            letterSpacing:".14em",marginBottom:12,fontFamily:"'Orbitron',sans-serif"}}>
            ◈ MISIONES ACTIVAS
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {misiones.map(m=>{
              const progreso = calcProgreso(m);
              const pct = Math.min(100,Math.round(progreso/m.objetivo*100));
              const completada = pct>=100;
              return (
                <div key={m.id} style={{background:B.card,
                  border:`1px solid ${completada?B.green:B.border}`,
                  borderLeft:`3px solid ${completada?B.green:B.orange}`,
                  padding:"14px 16px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",
                    alignItems:"flex-start",marginBottom:8}}>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:B.t1}}>{m.nombre}</div>
                      <div style={{fontSize:10,color:B.t3,marginTop:2}}>
                        {({dia:"HOY",semana:"ESTA SEMANA",mes:"ESTE MES"})[m.periodo]} · {m.metrica==="sla_cumplido"?`Meta: ${m.objetivo}%`:`Meta: ${m.objetivo}`}
                      </div>
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,
                        fontWeight:900,color:completada?B.green:B.orange}}>
                        {progreso}{m.metrica==="sla_cumplido"?"%":""} / {m.objetivo}{m.metrica==="sla_cumplido"?"%":""}
                      </div>
                      <div style={{fontSize:10,color:B.green,marginTop:1}}>+{m.xp} XP</div>
                    </div>
                  </div>
                  <div style={{height:6,background:B.deep,borderRadius:3}}>
                    <div style={{height:6,width:`${pct}%`,
                      background:completada?B.green:`linear-gradient(90deg,${B.orange},${B.amber})`,
                      borderRadius:3,transition:"width .5s"}}/>
                  </div>
                  {completada&&(
                    <div style={{marginTop:8,fontSize:11,color:B.green,fontWeight:700}}>
                      ✓ MISIÓN COMPLETADA · +{m.xp} XP desbloqueado
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── INDICADORES DE ALTO IMPACTO ── */}
      <div style={{marginBottom:20}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,
          letterSpacing:".14em",marginBottom:12,fontFamily:"'Orbitron',sans-serif"}}>
          ◈ INDICADORES CLAVE
        </div>
        {esTecnico ? (
          // Vista técnico — sus propios datos
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {[
              {label:"MIS CASOS HOY",    val:casos.length,          color:B.blue,   icono:"📋"},
              {label:"EN PROCESO",       val:enProceso,             color:B.yellow, icono:"⚡"},
              {label:"FINALIZADOS HOY",  val:finalizados,           color:B.green,  icono:"✅"},
              {label:"SLA CUMPLIDO",     val:`${slaComp}%`,         color:slaComp>=90?B.green:B.red, icono:"⏱"},
            ].map(k=>(
              <div key={k.label} style={{background:B.card,border:`1px solid ${B.border}`,
                borderLeft:`3px solid ${k.color}`,padding:"14px 14px"}}>
                <div style={{fontSize:10,color:B.t3,fontWeight:700,letterSpacing:".08em",marginBottom:6}}>
                  {k.icono} {k.label}
                </div>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:26,
                  fontWeight:900,color:k.color}}>{k.val}</div>
              </div>
            ))}
          </div>
        ) : (
          // Vista Director/Supervisor — datos globales
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {[
              {label:"CASOS ACTIVOS",    val:activos,               color:B.blue,   icono:"📋"},
              {label:"EN CAMPO AHORA",   val:enProceso,             color:B.yellow, icono:"⚡"},
              {label:"SIN ASIGNAR",      val:sinAsignar,            color:sinAsignar>0?B.red:B.green, icono:"⚠"},
              {label:"SLA VENCIDO",      val:breach,                color:breach>0?B.red:B.green, icono:"🚨"},
              {label:"FINALIZADOS HOY",  val:finalizados,           color:B.green,  icono:"✅"},
              {label:"SLA CUMPLIDO",     val:`${slaComp}%`,         color:slaComp>=90?B.green:B.red, icono:"⏱"},
            ].map(k=>(
              <div key={k.label} style={{background:B.card,border:`1px solid ${B.border}`,
                borderLeft:`3px solid ${k.color}`,padding:"14px 14px"}}>
                <div style={{fontSize:10,color:B.t3,fontWeight:700,letterSpacing:".08em",marginBottom:6}}>
                  {k.icono} {k.label}
                </div>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:26,
                  fontWeight:900,color:k.color}}>{k.val}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── XP POR ACCIÓN ── */}
      <div style={{marginBottom:20}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,
          letterSpacing:".14em",marginBottom:12,fontFamily:"'Orbitron',sans-serif"}}>
          ◈ XP POR ACCIÓN
        </div>
        <div style={{background:B.card,border:`1px solid ${B.border}`,overflow:"hidden"}}>
          {XP_ACCIONES.map((a,i)=>(
            <div key={a.accion} style={{
              display:"flex",alignItems:"center",gap:12,
              padding:"12px 16px",
              borderBottom:i<XP_ACCIONES.length-1?`1px solid ${B.border}22`:"none",
              background:i%2===0?"transparent":B.deep+"44",
            }}>
              <span style={{fontSize:20,flexShrink:0}}>{a.icono}</span>
              <span style={{fontSize:13,color:B.t1,flex:1}}>{a.accion}</span>
              <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,
                fontWeight:900,color:B.green,flexShrink:0}}>+{a.xp} XP</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── EMPRESAS (solo Director/Supervisor) ── */}
      {!esTecnico&&(
        <div style={{marginBottom:20}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,
            letterSpacing:".14em",marginBottom:12,fontFamily:"'Orbitron',sans-serif"}}>
            ◈ CASOS POR EMPRESA
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {EMPRESAS.map(e=>{
              const empCasos=casos.filter(c=>c.empresa_id===e.codigo);
              const empActivos=empCasos.filter(c=>!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
              if(!empCasos.length) return null;
              return (
                <div key={e.codigo} style={{background:B.card,
                  border:`1px solid ${B.border}`,
                  borderLeft:`3px solid ${e.color}`,
                  padding:"10px 16px",
                  display:"flex",alignItems:"center",gap:12}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:12,fontWeight:700,color:e.color}}>{e.nombre}</div>
                    <div style={{fontSize:10,color:B.t3,marginTop:2}}>{empCasos.length} casos totales</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:14,fontWeight:700,color:B.t1}}>{empActivos}</div>
                    <div style={{fontSize:9,color:B.t3}}>activos</div>
                  </div>
                </div>
              );
            }).filter(Boolean)}
          </div>
        </div>
      )}
    </div>
  );
};


const COLUMNAS_STD = [
  {id:"tipo",      label:"TIPO",         ancho:50,  visible:true},
  {id:"terminal",  label:"TERMINAL",     ancho:110, visible:true},
  {id:"razon",     label:"RAZÓN SOCIAL", ancho:160, visible:true},
  {id:"rut",       label:"RUT",          ancho:110, visible:true},
  {id:"estado",    label:"ESTADO",       ancho:110, visible:true},
  {id:"prioridad", label:"PRIORIDAD",    ancho:90,  visible:true},
  {id:"franja",    label:"FRANJA",       ancho:100, visible:true},
  {id:"telefono",  label:"TEL.",         ancho:100, visible:true},
  {id:"direccion", label:"DIRECCIÓN",    ancho:160, visible:true},
  {id:"localidad", label:"LOCALIDAD",    ancho:110, visible:true},
  {id:"depto",     label:"DEPTO",        ancho:100, visible:true},
];

const TIPO_ICONO = {
  INSTALACION:"📦", SERVICIO_TECNICO:"🔧", RETIRO:"🔄", VISITA_PROACTIVA:"👁"
};

const CasosList = ({casos,onSelect,onNew,user,perfil,onRecargar}) => {
  const [search,   setSearch]   = useState("");
  const [fE,       setFE]       = useState([]);
  const [fP,       setFP]       = useState([]);
  const [fT,       setFT]       = useState([]);
  const [fAsig,    setFAsig]    = useState([]);
  const [fDepto,   setFDepto]   = useState([]);
  const [selIds,   setSelIds]   = useState(new Set());
  const [tecnicos, setTecnicos] = useState([]);
  const [tecSel,   setTecSel]   = useState("");
  const [asignando,setAsig]     = useState(false);
  const [encuestasMasivo,setEncMasivo] = useState([]);
  const [encuestaSel,setEncSel] = useState("");
  const [activandoEnc,setActEnc]= useState(false);

  const isMobile = useMobile();
  const esRolTecnico = perfil?.rol==="TECNICO";

  const [rutaOrdenHoy, setRutaOrdenHoy] = useState([]);

  useEffect(()=>{
    supabase.from("usuarios").select("*").eq("rol","TECNICO").eq("activo",true)
      .then(({data})=>setTecnicos(data||[]));
    supabase.from("encuestas_config").select("*").eq("activa",true)
      .then(({data})=>setEncMasivo(data||[]));
    // El orden que el técnico dejó en RUTA (manual o "Optimizar") se
    // respeta acá también, para que ambos módulos muestren el mismo
    // orden de trabajo del día.
    if(esRolTecnico){
      const tecId = perfil?.auth_id || perfil?.id;
      const hoy = new Date().toISOString().split("T")[0];
      supabase.from("ruta_orden").select("orden_casos")
        .eq("tecnico_id", tecId).eq("fecha", hoy).maybeSingle()
        .then(({data})=>setRutaOrdenHoy(data?.orden_casos||[]));
    }
  },[]);

  const matchFiltro = (arr,val) => arr.length===0||arr.includes(val);

  const fil = casos.filter(c=>{
    if(!matchFiltro(fT,c.tipo_proceso)) return false;
    if(!matchFiltro(fE,c.estado)) return false;
    if(!matchFiltro(fP,c.prioridad)) return false;
    if(fAsig.includes("ASIGNADO")&&!c.tecnico_id) return false;
    if(fAsig.includes("SIN_ASIGNAR")&&c.tecnico_id) return false;
    if(fDepto.length>0&&!fDepto.includes(c.departamento)) return false;
    if(search){
      const q=search.toLowerCase();
      return (c.razon_social||"").toLowerCase().includes(q)||
             (c.numero||"").toLowerCase().includes(q)||
             (c.direccion||"").toLowerCase().includes(q)||
             (c.localidad||"").toLowerCase().includes(q)||
             (c.rut||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b)=>{
    if(rutaOrdenHoy.length===0) return 0; // sin ruta armada hoy, no reordena nada
    const ia = rutaOrdenHoy.indexOf(a.id);
    const ib = rutaOrdenHoy.indexOf(b.id);
    // Los que están en la ruta van primero, en el orden exacto que dejó
    // el técnico (manual o vía "Optimizar Ruta"). Los que no están en
    // la ruta de hoy (recién asignados, de otro día, etc.) quedan
    // después, sin alterar su orden relativo entre sí.
    if(ia===-1 && ib===-1) return 0;
    if(ia===-1) return 1;
    if(ib===-1) return -1;
    return ia-ib;
  });

  const toggleSel=(id,e)=>{
    e.stopPropagation();
    setSelIds(prev=>{ const n=new Set(prev); n.has(id)?n.delete(id):n.add(id); return n; });
  };

  const toggleAll=()=>{
    if(selIds.size===fil.length) setSelIds(new Set());
    else setSelIds(new Set(fil.map(c=>c.id)));
  };

  const asignarMasivo=async()=>{
    if(!tecSel||selIds.size===0) return; setAsig(true);
    const tec=tecnicos.find(t=>t.id===tecSel);
    const ts=new Date().toISOString();
    for(const id of selIds){
      const caso=casos.find(c=>c.id===id); if(!caso) continue;
      const h=[...(caso.historial||[]),{id:Date.now(),tipo:"ASIGNACION",
        texto:`Asignado a ${tec?.nombre||""} ${tec?.apellido||""} por ${user?.email}`,
        usuario:user?.email,ts}];
      await supabase.from("casos").update({tecnico_id:tec.auth_id||tec.id,estado:"ASIGNADO",historial:h,updated_at:ts}).eq("id",id);
    }
    setAsig(false); setSelIds(new Set()); setTecSel("");
    if(onRecargar) await onRecargar();
  };

  const activarEncuestaMasivo=async()=>{
    if(!encuestaSel||selIds.size===0) return; setActEnc(true);
    for(const id of selIds){
      await supabase.from("casos_encuestas").insert({
        caso_id:id,encuesta_id:encuestaSel,
        activada_por:user?.email,activada_at:new Date().toISOString()
      });
    }
    setActEnc(false); setEncSel(""); setSelIds(new Set());
    if(onRecargar) await onRecargar();
  };

  // Filtro múltiple
  const FiltroMultiple=({label,opciones,valor,onChange})=>{
    const [open,setOpen]=useState(false);
    const ref=useRef(null);
    useEffect(()=>{
      const h=(e)=>{ if(ref.current&&!ref.current.contains(e.target)) setOpen(false); };
      document.addEventListener("mousedown",h); return()=>document.removeEventListener("mousedown",h);
    },[]);
    return(
      <div ref={ref} style={{position:"relative"}}>
        <button onClick={()=>setOpen(o=>!o)}
          style={{padding:"10px 14px",background:valor.length>0?B.orangeDim:B.deep,
            border:`1px solid ${valor.length>0?B.orange:B.border}`,color:valor.length>0?B.orange:B.t2,
            cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",gap:6,borderRadius:2,
            whiteSpace:"nowrap",minHeight:44}}>
          {label}
          {valor.length>0&&<span style={{background:B.orange,color:"#050507",borderRadius:"50%",
            width:18,height:18,fontSize:10,fontWeight:900,display:"flex",alignItems:"center",justifyContent:"center"}}>
            {valor.length}</span>}
          <span style={{fontSize:10}}>▼</span>
        </button>
        {open&&(
          <div style={{position:"absolute",top:"100%",left:0,zIndex:200,minWidth:180,
            background:B.panel,border:`1px solid ${B.border}`,padding:6,marginTop:4,
            boxShadow:"0 8px 24px #00000088",borderRadius:2}}>
            {opciones.map(([v,l])=>(
              <label key={v} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
                cursor:"pointer",fontSize:14,color:valor.includes(v)?B.orange:B.t2,
                background:valor.includes(v)?B.orangeDim:"transparent",borderRadius:2}}>
                <input type="checkbox" checked={valor.includes(v)}
                  onChange={()=>onChange(valor.includes(v)?valor.filter(x=>x!==v):[...valor,v])}
                  style={{accentColor:B.orange,width:16,height:16}}/>
                {l}
              </label>
            ))}
            {valor.length>0&&(
              <button onClick={()=>onChange([])}
                style={{width:"100%",marginTop:4,padding:"8px 0",background:"none",
                  border:`1px solid ${B.border}`,color:B.t3,cursor:"pointer",fontSize:12,borderRadius:2}}>
                Limpiar
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Colores por prioridad
  const PRIO_BG = {CRITICA:"#1a0000",ALTA:"#1a0a00",MEDIA:"#001a1a",BAJA:"#001a00"};
  const PRIO_BORDER = {CRITICA:B.red,ALTA:B.orange,MEDIA:B.blue,BAJA:B.green};

  // WhatsApp helper
  const abrirWhatsApp=(tel)=>{
    if(!tel) return;
    const num = tel.replace(/\D/g,"");
    const numUY = num.startsWith("598")?num:"598"+num;
    window.open(`https://wa.me/${numUY}`,"_blank");
  };

  const cr = (c) => cuentaRegresiva(c);

  // ── VISTA MOBILE — tarjetas ─────────────────────────────
  if(isMobile) return (
    <div style={{padding:"12px 12px 80px"}}>
      {/* Header */}
      <div style={{marginBottom:14}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>GESTIÓN DE</div>
        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:B.t1}}>
          CASOS
          <span style={{fontSize:13,color:B.t3,marginLeft:10,fontWeight:400}}>{fil.length} de {casos.length}</span>
        </div>
      </div>

      {/* Búsqueda */}
      <input className="field" placeholder="🔍 Buscar razón social, dirección..."
        style={{width:"100%",marginBottom:10,fontSize:15,padding:"12px 14px",boxSizing:"border-box"}}
        value={search} onChange={e=>setSearch(e.target.value)}/>

      {/* Filtros en fila scrolleable */}
      <div style={{display:"flex",gap:8,overflowX:"auto",marginBottom:14,paddingBottom:4}}>
        <FiltroMultiple label="Estado" valor={fE} onChange={setFE}
          opciones={ESTADOS.map(s=>[s,s])}/>
        <FiltroMultiple label="Tipo" valor={fT} onChange={setFT}
          opciones={TIPOS_PROCESO.map(t=>[t.codigo,`${TIPO_ICONO[t.codigo]} ${t.nombre}`])}/>
        <FiltroMultiple label="Prioridad" valor={fP} onChange={setFP}
          opciones={PRIORS.map(p=>[p,p])}/>
        {!esRolTecnico&&<FiltroMultiple label="Asignación" valor={fAsig} onChange={setFAsig}
          opciones={[["ASIGNADO","✓ Asignados"],["SIN_ASIGNAR","○ Sin asignar"]]}/>}
        <FiltroMultiple label="Departamento" valor={fDepto||[]} onChange={v=>setFDepto&&setFDepto(v)}
          opciones={[...new Set(casos.map(c=>c.departamento).filter(Boolean))].sort().map(d=>[d,d])}/>
      </div>

      {/* Tarjetas */}
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {fil.map(c=>{
          const tp = TIPOS_PROCESO.find(t=>t.codigo===c.tipo_proceso);
          const tec = tecnicos.find(t=>(t.auth_id||t.id)===c.tecnico_id);
          const prioColor = PRIO_BORDER[c.prioridad]||B.t3;
          const prioBg = PRIO_BG[c.prioridad]||B.card;
          const cuenta = cr(c);
          const sl = slaInfo(c.sla_deadline,c.estado);
          const sel = selIds.has(c.id);
          return(
            <div key={c.id}
              onClick={()=>onSelect(c)}
              style={{
                background: sel?B.orangeDim:prioBg,
                border:`1px solid ${sel?B.orange:prioColor}`,
                borderLeft:`4px solid ${prioColor}`,
                borderRadius:2, overflow:"hidden",
                cursor:"pointer",
              }}>
              {/* Cabezal */}
              <div style={{padding:"12px 14px 8px",display:"flex",alignItems:"flex-start",gap:10}}>
                {!esRolTecnico&&(
                  <div onClick={e=>toggleSel(c.id,e)} style={{paddingTop:2,flexShrink:0}}>
                    <input type="checkbox" checked={sel} onChange={()=>{}}
                      style={{width:18,height:18,accentColor:B.orange,cursor:"pointer"}}/>
                  </div>
                )}
                <div style={{fontSize:28,flexShrink:0,lineHeight:1}}>{tp?.icono||"◈"}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:15,fontWeight:700,color:B.t1,
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                    {c.razon_social||"Sin nombre"}
                  </div>
                  <div style={{fontSize:12,color:B.t3,marginTop:1,display:"flex",gap:8,flexWrap:"wrap"}}>
                    {c.numero_serie&&<span>📟 {c.numero_serie}</span>}
                    {c.rubro&&<span>🏪 {c.rubro}</span>}
                    {c.tier&&<span style={{color:({VIP:B.amber,T1a:B.orange,T1b:B.blue,T2:B.green})[c.tier]||B.t3,fontWeight:700}}>{c.tier}</span>}
                  </div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <Tg label={c.estado||"—"} color={EC[c.estado]||B.t3}/>
                  {cuenta&&<div style={{fontSize:10,color:B.teal,fontWeight:700,marginTop:3}}>{cuenta}</div>}
                </div>
              </div>

              {/* Datos */}
              <div style={{padding:"0 14px 10px",display:"flex",flexDirection:"column",gap:5}}>
                {c.direccion&&(
                  <div style={{fontSize:13,color:B.t2,display:"flex",gap:6,alignItems:"flex-start"}}>
                    <span style={{flexShrink:0}}>📍</span>
                    <span>{c.direccion}{c.localidad?` · ${c.localidad}`:""}{c.departamento?` · ${c.departamento}`:""}</span>
                  </div>
                )}
                {/* Descripción/Observaciones según tipo */}
                {(()=>{
                  const esST = ["SERVICIO_TECNICO","SOPORTE"].includes(c.tipo_proceso);
                  const texto = esST ? c.descripcion : c.observaciones;
                  if(!texto) return null;
                  return (
                    <div style={{fontSize:13,color:"#CC8800",display:"flex",gap:6,alignItems:"flex-start",
                      padding:"6px 10px",background:"#1a1000",border:"1px solid #CC880033",borderRadius:2}}>
                      <span style={{flexShrink:0}}>{esST?"🔍":"📋"}</span>
                      <span style={{lineHeight:1.5,
                        overflow:"hidden",display:"-webkit-box",
                        WebkitLineClamp:2,WebkitBoxOrient:"vertical",textOverflow:"ellipsis"}}>
                        {texto}
                      </span>
                    </div>
                  );
                })()}
                <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
                  {c.franja_horaria&&(
                    <span style={{fontSize:12,color:"#CC7700",fontWeight:600}}>
                      🕐 {c.franja_horaria||c.rango_horario}
                    </span>
                  )}
                  {c.sla_deadline&&(
                    <span style={{fontSize:12,color:sl.color,fontWeight:600}}>
                      ⏱ {sl.label}
                    </span>
                  )}
                  <span style={{fontSize:12,fontWeight:700,color:prioColor}}>
                    {c.prioridad}
                  </span>
                </div>
                {/* Técnico asignado — visible para Director, Regional y Supervisor */}
                {["DIRECTOR","REGIONAL","SUPERVISOR"].includes(perfil?.rol)&&(
                  <div style={{fontSize:12,color:tec?B.green:B.t3,fontWeight:600}}>
                    👤 {tec?`${tec.nombre} ${tec.apellido}`:"Sin asignar"}
                  </div>
                )}
              </div>

              {/* Footer — teléfono WhatsApp */}
              {c.telefono&&(
                <div style={{borderTop:`1px solid ${prioColor}33`,padding:"8px 14px"}}
                  onClick={e=>e.stopPropagation()}>
                  <button
                    onClick={e=>{ e.stopPropagation(); abrirWhatsApp(c.telefono); }}
                    style={{
                      display:"flex",alignItems:"center",gap:8,
                      background:"#001a00",border:"1px solid #25D36644",
                      color:"#25D366",cursor:"pointer",padding:"8px 14px",
                      fontSize:14,fontWeight:700,borderRadius:2,width:"100%",
                      justifyContent:"center",
                    }}>
                    <span style={{fontSize:20}}>💬</span>
                    WhatsApp · {c.telefono}
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {fil.length===0&&(
          <div style={{textAlign:"center",padding:40,color:B.t3}}>
            <div style={{fontSize:40,marginBottom:12}}>◎</div>
            <div style={{fontSize:14}}>Sin casos</div>
          </div>
        )}
      </div>

      {/* Barra de acciones masivas */}
      {selIds.size>0&&!esRolTecnico&&(
        <div style={{position:"fixed",bottom:70,left:0,right:0,
          background:B.panel,borderTop:`2px solid ${B.orange}`,
          padding:"12px 16px",zIndex:100,boxShadow:`0 -8px 32px ${B.orange}22`}}>
          <div style={{fontSize:13,fontWeight:900,color:B.orange,
            fontFamily:"'Orbitron',sans-serif",marginBottom:10}}>
            {selIds.size} CASO{selIds.size>1?"S":""} SEL.
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <div style={{display:"flex",gap:8}}>
              <select className="field" value={tecSel} onChange={e=>setTecSel(e.target.value)}
                style={{flex:1,fontSize:14}}>
                <option value="">👤 Asignar técnico...</option>
                {tecnicos.map(t=>{
                  const carga=casos.filter(c=>c.tecnico_id===(t.auth_id||t.id)&&!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
                  return <option key={t.id} value={t.id}>{t.nombre} {t.apellido} — {carga} casos</option>;
                })}
              </select>
              <Bb label={asignando?"...":"⚡"} onClick={asignarMasivo}
                disabled={!tecSel||asignando} small/>
            </div>
            <div style={{display:"flex",gap:8}}>
              <select className="field" value={encuestaSel} onChange={e=>setEncSel(e.target.value)}
                style={{flex:1,fontSize:14}}>
                <option value="">📋 Activar encuesta...</option>
                {encuestasMasivo.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
              <Bb label={activandoEnc?"...":"📋"} onClick={activarEncuestaMasivo}
                disabled={!encuestaSel||activandoEnc} small ghost color={B.purple}/>
            </div>
            <Bb label="✕ CANCELAR SELECCIÓN" onClick={()=>setSelIds(new Set())}
              ghost small color={B.t2} full/>
          </div>
        </div>
      )}
    </div>
  );

  // ── VISTA DESKTOP — tabla ───────────────────────────────
  return (
    <div style={{padding:20,height:"100%",overflowY:"auto",paddingBottom:selIds.size>0?100:20}}>
      {/* Modal configuración columnas */}
      {false&&null}

      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em",marginBottom:3}}>GESTIÓN DE</div>
          <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>CASOS OPERATIVOS</h1>
          <div style={{fontSize:11,color:B.t2,marginTop:2}}>
            {fil.length} de {casos.length} casos
            {selIds.size>0&&<span style={{color:B.orange,marginLeft:10,fontWeight:700}}>· {selIds.size} sel.</span>}
          </div>
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
          {selIds.size>0&&<Bb label="✕" onClick={()=>setSelIds(new Set())} ghost small color={B.t2}/>}
          {!esRolTecnico&&<Bb label="+ NUEVO CASO" onClick={onNew}/>}
        </div>
      </div>

      {/* Filtros */}
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12,alignItems:"center"}}>
        <input className="field" placeholder="🔍 Buscar..."
          style={{flex:2,minWidth:200}} value={search} onChange={e=>setSearch(e.target.value)}/>
        <FiltroMultiple label="Estado" valor={fE} onChange={setFE} opciones={ESTADOS.map(s=>[s,s])}/>
        <FiltroMultiple label="Tipo" valor={fT} onChange={setFT}
          opciones={TIPOS_PROCESO.map(t=>[t.codigo,`${TIPO_ICONO[t.codigo]} ${t.nombre}`])}/>
        <FiltroMultiple label="Prioridad" valor={fP} onChange={setFP} opciones={PRIORS.map(p=>[p,p])}/>
        {!esRolTecnico&&<FiltroMultiple label="Asignación" valor={fAsig} onChange={setFAsig}
          opciones={[["ASIGNADO","✓ Asignados"],["SIN_ASIGNAR","○ Sin asignar"]]}/>}
        <FiltroMultiple label="Departamento" valor={fDepto} onChange={setFDepto}
          opciones={[...new Set(casos.map(c=>c.departamento).filter(Boolean))].sort().map(d=>[d,d])}/>
      </div>

      {/* Tabla */}
      <div style={{width:"100%",overflowX:"auto",background:B.card,border:`1px solid ${B.border}`}}>
        <table style={{width:"100%"}}>
          <thead>
            <tr>
              {!esRolTecnico&&<th style={{width:36}}>
                <input type="checkbox" checked={selIds.size===fil.length&&fil.length>0}
                  onChange={toggleAll} style={{width:14,height:14,accentColor:B.orange,cursor:"pointer"}}/>
              </th>}
              {["TIPO","RAZÓN SOCIAL","DEPTO · LOCALIDAD","ESTADO","PRIOR.","FRANJA","SLA","TÉCNICO"].map(h=><th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {fil.map(c=>{
              const tp=TIPOS_PROCESO.find(t=>t.codigo===c.tipo_proceso);
              const sl=slaInfo(c.sla_deadline,c.estado);
              const tec=tecnicos.find(t=>(t.auth_id||t.id)===c.tecnico_id);
              const sel=selIds.has(c.id);
              const cuenta=cr(c);
              return(
                <tr key={c.id} style={{cursor:"pointer",background:sel?B.orangeDim:"transparent"}}
                  onClick={()=>onSelect(c)}>
                  {!esRolTecnico&&<td onClick={e=>toggleSel(c.id,e)}>
                    <input type="checkbox" checked={sel} onChange={()=>{}}
                      style={{width:14,height:14,accentColor:B.orange,cursor:"pointer"}}/>
                  </td>}
                  <td><span title={c.tipo_proceso} style={{fontSize:18}}>{tp?.icono||"◈"}</span></td>
                  <td>
                    <div style={{fontSize:12,fontWeight:600}}>{c.razon_social||"—"}</div>
                    <div style={{fontSize:10,color:B.t3}}>{c.numero||c.id_externo}</div>
                  </td>
                  <td>
                    <div style={{fontSize:11,fontWeight:600,color:B.t1}}>{c.departamento||"—"}</div>
                    <div style={{fontSize:10,color:B.t3}}>{c.localidad||""}</div>
                  </td>
                  <td>
                    <Tg label={c.estado||"—"} color={EC[c.estado]||B.t3}/>
                    {cuenta&&<div style={{fontSize:10,color:B.teal,fontWeight:700,marginTop:3}}>{cuenta}</div>}
                  </td>
                  <td><Tg label={c.prioridad||"—"} color={PC[c.prioridad]||B.t2}/></td>
                  <td style={{fontSize:11,color:"#CC7700",fontWeight:600}}>{c.franja_horaria||c.rango_horario||"—"}</td>
                  <td><span style={{fontSize:11,fontWeight:700,color:sl.color}}>{sl.label}</span></td>
                  <td>{tec
                    ?<span style={{fontSize:11,color:B.green,fontWeight:700}}>{tec.nombre}</span>
                    :<span style={{fontSize:11,color:B.t3}}>Sin asignar</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {fil.length===0&&(
          <div style={{padding:40,textAlign:"center",color:B.t3}}>
            <div style={{fontSize:28,marginBottom:10}}>◎</div>Sin casos
          </div>
        )}
      </div>

      {/* Barra de acciones masivas desktop */}
      {selIds.size>0&&!esRolTecnico&&(
        <div style={{position:"fixed",bottom:0,left:210,right:0,background:B.panel,
          borderTop:`2px solid ${B.orange}`,padding:"10px 20px",
          display:"flex",alignItems:"center",gap:12,zIndex:100,flexWrap:"wrap",
          boxShadow:`0 -8px 32px ${B.orange}22`}}>
          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:900,color:B.orange,flexShrink:0}}>
            {selIds.size} CASO{selIds.size>1?"S":""} SEL.
          </div>
          <select className="field" value={tecSel} onChange={e=>setTecSel(e.target.value)}
            style={{flex:1,maxWidth:280}}>
            <option value="">👤 Asignar técnico...</option>
            {tecnicos
              .filter(t=>{
                // Filtrar por ZONA OPERATIVA de los casos seleccionados
                const casosSel=[...selIds].map(id=>casos.find(c=>c.id===id)).filter(Boolean);
                if(casosSel.length===0) return true;
                const zonasT = t.departamentos||[];
                if(zonasT.length===0) return true; // técnico sin restricción configurada
                return casosSel.some(c=>{
                  const zonasC = zonasDeCaso(c);
                  const zonaMatch = zonasC.find(z=>zonasT.includes(z));
                  if(!zonaMatch) return false;
                  // Refinamiento por subzona (Montevideo / Canelones Metropolitana)
                  const subsT = t.subzonas||[];
                  if(subsT.length===0||!SUBZONAS[zonaMatch]) return true;
                  const subC = subzonaDeCaso(c, zonaMatch);
                  return subC===null || subsT.includes(subC);
                });
              })
              .map(t=>{
                const carga=casos.filter(c=>c.tecnico_id===(t.auth_id||t.id)&&!["FINALIZADO","CANCELADO"].includes(c.estado||"")).length;
                const deptos=[...(t.departamentos||[]),...(t.subzonas||[])].slice(0,2).join(", ");
                return <option key={t.id} value={t.id}>
                  {t.nombre} {t.apellido} ({t.empresa_codigo}){deptos?` · ${deptos}`:""} — {carga} casos
                </option>;
              })}
          </select>
          <Bb label={asignando?"...":"⚡ ASIGNAR"} onClick={asignarMasivo} disabled={!tecSel||asignando} small/>
          <div style={{width:1,height:28,background:B.border}}/>
          <select className="field" value={encuestaSel} onChange={e=>setEncSel(e.target.value)} style={{flex:1,maxWidth:200}}>
            <option value="">📋 Encuesta...</option>
            {encuestasMasivo.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
          <Bb label={activandoEnc?"...":"📋"} onClick={activarEncuestaMasivo} disabled={!encuestaSel||activandoEnc} small ghost color={B.purple}/>
          <Bb label="✕" onClick={()=>setSelIds(new Set())} ghost small color={B.t2}/>
        </div>
      )}
    </div>
  );
};

const NuevoCaso = ({onSave,onCancel,loading}) => {
  const [f,setF]=useState({tipo_proceso:"SOPORTE",prioridad:"MEDIUM",descripcion:"",numero_serie:"",rut:"",razon_social:"",departamento:"",localidad:"",direccion:"",telefono:"",rubro:"",empresa_id:"",rango_horario:"Sin restricción",es_incidente:false,incidente_id:"",sla_horas:4,tiene_instrucciones:false,instrucciones_texto:""});
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  const tp=TIPOS_PROCESO.find(t=>t.codigo===f.tipo_proceso);
  const emp=EMPRESAS.find(e=>e.codigo===f.empresa_id);
  useEffect(()=>{const t=TIPOS_PROCESO.find(t=>t.codigo===f.tipo_proceso);if(t) s("sla_horas",t.sla);},[f.tipo_proceso]);
  const deps=emp?emp.deps:EMPRESAS.flatMap(e=>e.deps);
  return (
    <div style={{padding:20,height:"100%",overflowY:"auto"}}>
      <div style={{marginBottom:18}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em",marginBottom:3}}>CREAR</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>NUEVO CASO</h1>
      </div>
      <div className="card" style={{padding:22,maxWidth:860}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12,paddingBottom:6,borderBottom:`1px solid ${B.border}`}}>◈ PROCESO</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:18}}>
          <div><FL label="Tipo de Proceso" req/><select className="field" value={f.tipo_proceso} onChange={e=>s("tipo_proceso",e.target.value)}>{TIPOS_PROCESO.map(t=><option key={t.codigo} value={t.codigo}>{t.icono} {t.nombre}</option>)}</select></div>
          <div><FL label="Prioridad" req/><select className="field" value={f.prioridad} onChange={e=>s("prioridad",e.target.value)}>{PRIORS.map(p=><option key={p} value={p}>{p}</option>)}</select></div>
          <div><FL label="Tier"/><select className="field" value={f.tier||""} onChange={e=>s("tier",e.target.value)}>
            <option value="">Sin tier</option>
            {["VIP","T1a","T1b","T2"].map(t=><option key={t} value={t}>{t}</option>)}
          </select></div>
          <div><FL label="SLA (horas)"/><input className="field" type="number" value={f.sla_horas} onChange={e=>s("sla_horas",parseInt(e.target.value)||4)}/></div>
          <div><FL label="Rango Horario"/><select className="field" value={f.rango_horario} onChange={e=>s("rango_horario",e.target.value)}>{RANGOS_HORARIO.map(r=><option key={r} value={r}>{r}</option>)}</select></div>
        </div>
        {(f.tipo_proceso==="SERVICIO_TECNICO"||f.tipo_proceso==="VISITA_PROACTIVA")&&(
          <div style={{background:B.redDim,border:`1px solid ${B.red}22`,borderLeft:`3px solid ${B.red}33`,padding:"12px 14px",marginBottom:18}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
              <input type="checkbox" id="esInc" checked={f.es_incidente} onChange={e=>s("es_incidente",e.target.checked)} style={{width:16,height:16,accentColor:B.red,cursor:"pointer"}}/>
              <label htmlFor="esInc" style={{fontSize:12,fontWeight:700,color:B.red,cursor:"pointer"}}>⚠ Este caso pertenece a un incidente</label>
            </div>
            {f.es_incidente&&(<div><FL label="ID del Incidente (ej: #Caida_Tigo_3G)"/><input className="field" placeholder="#Nombre_del_incidente" value={f.incidente_id} onChange={e=>s("incidente_id",e.target.value.startsWith("#")?e.target.value:"#"+e.target.value.replace(/^#+/,""))}/></div>)}
          </div>
        )}
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12,paddingBottom:6,borderBottom:`1px solid ${B.border}`}}>◈ DATOS DEL CLIENTE</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:18}}>
          <div><FL label="Número de Terminal" req/><input className="field" placeholder="TER-XXXXXXX" value={f.numero_serie} onChange={e=>s("numero_serie",e.target.value)}/></div>
          <div><FL label="RUT"/><input className="field" placeholder="XX XXXXXX X" value={f.rut} onChange={e=>s("rut",e.target.value)}/></div>
          <div><FL label="Razón Social"/><input className="field" placeholder="Nombre del comercio" value={f.razon_social} onChange={e=>s("razon_social",e.target.value)}/></div>
          <div><FL label="Teléfono"/><input className="field" placeholder="09X XXX XXX" value={f.telefono} onChange={e=>s("telefono",e.target.value)}/></div>
          <div><FL label="Rubro"/><select className="field" value={f.rubro} onChange={e=>s("rubro",e.target.value)}><option value="">Seleccionar...</option>{RUBROS.map(r=><option key={r} value={r}>{r}</option>)}</select></div>
        </div>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12,paddingBottom:6,borderBottom:`1px solid ${B.border}`}}>◈ UBICACIÓN</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:12,marginBottom:18}}>
          <div><FL label="Empresa" req/><select className="field" value={f.empresa_id} onChange={e=>s("empresa_id",e.target.value)}><option value="">Seleccionar...</option>{EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}</select></div>
          <div><FL label="Departamento" req/><select className="field" value={f.departamento} onChange={e=>s("departamento",e.target.value)}><option value="">Seleccionar...</option>{deps.map(d=><option key={d} value={d}>{d}</option>)}</select></div>
          <div><FL label="Localidad"/><input className="field" placeholder="Ciudad / Localidad" value={f.localidad} onChange={e=>s("localidad",e.target.value)}/></div>
          <div style={{gridColumn:"1/-1"}}><FL label="Dirección"/><input className="field" placeholder="Calle, número, esquina..." value={f.direccion} onChange={e=>s("direccion",e.target.value)}/></div>
        </div>
        {/* Descripción del problema — obligatorio para ST, oculto para otros */}
        {["SERVICIO_TECNICO","SOPORTE"].includes(f.tipo_proceso) && (
          <div style={{marginBottom:18}}>
            <FL label="Descripción del Problema" req/>
            <textarea className="field" rows={3}
              placeholder="Describí el problema aparente del equipo..."
              value={f.descripcion} onChange={e=>s("descripcion",e.target.value)}
              style={{resize:"vertical",fontSize:15}}/>
          </div>
        )}
        {/* Observaciones — para Instalación, Retiro y VTP */}
        {["INSTALACION","RETIRO","VISITA_PROACTIVA"].includes(f.tipo_proceso) && (
          <div style={{marginBottom:18}}>
            <FL label="Observaciones (opcional)"/>
            <textarea className="field" rows={3}
              placeholder="Alguna particularidad del caso que el técnico deba saber..."
              value={f.observaciones||""} onChange={e=>s("observaciones",e.target.value)}
              style={{resize:"vertical",fontSize:15}}/>
          </div>
        )}

        {/* ── INSTRUCCIONES ESPECIALES ── */}
        <div style={{marginBottom:18}}>
          <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",
            background:f.tiene_instrucciones?"#1A0400":B.deep,
            border:`1px solid ${f.tiene_instrucciones?B.orange+"44":B.border}`,
            cursor:"pointer",transition:"all .2s"}}
            onClick={()=>s("tiene_instrucciones",!f.tiene_instrucciones)}>
            <div style={{width:36,height:20,borderRadius:10,background:f.tiene_instrucciones?B.orange:B.border,
              position:"relative",transition:"background .2s",flexShrink:0}}>
              <div style={{position:"absolute",top:2,left:f.tiene_instrucciones?18:2,width:16,height:16,
                borderRadius:"50%",background:B.t1,transition:"left .2s"}}/>
            </div>
            <div>
              <div style={{fontSize:12,fontWeight:700,color:f.tiene_instrucciones?B.orange:B.t2}}>
                ⚠ Agregar instrucciones especiales para el técnico
              </div>
              <div style={{fontSize:10,color:B.t3,marginTop:2}}>
                El técnico deberá confirmar que las leyó antes de comenzar
              </div>
            </div>
          </div>
          {f.tiene_instrucciones&&(
            <div style={{marginTop:0,border:`1px solid ${B.orange}44`,borderTop:"none",background:"#0E0800",padding:14}}>
              <textarea className="field" rows={4}
                placeholder={"Escribí las instrucciones especiales...\n\nEj: 'Llamar al encargado antes de ir'\n'Acceso por puerta lateral'\n'Cliente solicita identificación al ingresar'"}
                value={f.instrucciones_texto}
                onChange={e=>s("instrucciones_texto",e.target.value)}
                style={{resize:"vertical",lineHeight:1.7,background:"#0E0800",borderColor:B.orange+"44"}}/>
              <div style={{fontSize:9,color:B.t3,marginTop:6}}>
                💡 Imágenes y audios se pueden adjuntar desde el detalle del caso una vez creado
              </div>
            </div>
          )}
        </div>

        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",paddingTop:14,borderTop:`1px solid ${B.border}`}}>
          <div style={{background:B.orangeDim,border:`1px solid ${B.orange}22`,padding:"7px 13px",fontSize:11,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <span>{tp?.icono}</span>
            <span style={{color:B.t3}}>SLA:</span><span style={{color:B.orange,fontFamily:"'Orbitron',sans-serif",fontWeight:700}}>{f.sla_horas}h</span>
            <span style={{color:B.t3}}>· Vence:</span><span style={{color:B.t1}}>{fmtD(new Date(Date.now()+f.sla_horas*3600000).toISOString())}</span>
            {f.rango_horario!=="Sin restricción"&&<><span style={{color:B.t3}}>· Horario:</span><span style={{color:B.purple,fontWeight:700}}>{f.rango_horario}</span></>}
            {f.es_incidente&&f.incidente_id&&<Tg label={f.incidente_id} color={B.red}/>}
            {f.tiene_instrucciones&&f.instrucciones_texto&&<Tg label="⚠ INSTRUCCIONES" color={B.orange}/>}
          </div>
          <div style={{display:"flex",gap:10}}>
            <Bb label="CANCELAR" onClick={onCancel} color={B.t2} ghost small/>
            <Bb label={loading?"GUARDANDO...":"CREAR CASO"} onClick={()=>onSave(f)}
              disabled={
                !f.tipo_proceso||!f.numero_serie||!f.razon_social||!f.empresa_id||loading||
                (["SERVICIO_TECNICO","SOPORTE"].includes(f.tipo_proceso)&&!f.descripcion)
              }/>
          </div>
        </div>
      </div>
    </div>
  );
};
// ═══════════════════════════════════════════════════════════
// INSTRUCCIONES ESPECIALES — helpers, visor y modal de carga
// ═══════════════════════════════════════════════════════════

const subirArchivoInstruccion = async (file, casoId) => {
  const ext  = file.name.split(".").pop();
  const path = `instrucciones/${casoId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const { data, error } = await supabase.storage.from("boolean-adjuntos").upload(path, file, { upsert: false });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from("boolean-adjuntos").getPublicUrl(path);
  return { path, url: urlData.publicUrl, nombre: file.name, tipo: file.type, tamanio: file.size };
};

const BloqueInstrucciones = ({ instrucciones, onConfirmar, yaConfirmado, esRolTecnico }) => {
  if (!instrucciones?.texto && !instrucciones?.adjuntos?.length) return null;
  const [audioActivo, setAudioActivo] = useState(null);
  const audioRef = useRef(null);
  const toggleAudio = (url) => {
    if (audioActivo === url) { audioRef.current?.pause(); setAudioActivo(null); }
    else { setAudioActivo(url); setTimeout(() => audioRef.current?.play(), 50); }
  };
  return (
    <div style={{
      background: yaConfirmado ? B.deep : "#1A0400",
      border: `2px solid ${yaConfirmado ? B.border : B.red}`,
      borderLeft: `5px solid ${yaConfirmado ? B.green : B.red}`,
      padding: 16, marginBottom: 18,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 22 }}>{yaConfirmado ? "✅" : "⚠️"}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 11, fontWeight: 900,
            color: yaConfirmado ? B.green : B.red, letterSpacing: ".1em" }}>
            {yaConfirmado ? "INSTRUCCIONES LEÍDAS Y CONFIRMADAS" : "⚠ INSTRUCCIONES ESPECIALES — LEER ANTES DE COMENZAR"}
          </div>
          {instrucciones.autor && (
            <div style={{ fontSize: 9, color: B.t3, marginTop: 3 }}>
              Cargado por {instrucciones.autor} · {fmtD(instrucciones.ts)}
              {instrucciones.editado && <span style={{ color: B.amber, marginLeft: 8 }}>(editado)</span>}
            </div>
          )}
        </div>
      </div>
      {instrucciones.texto && (
        <div style={{ fontSize: 13, color: B.t1, lineHeight: 1.7, marginBottom: 12,
          background: B.deep, padding: "10px 14px",
          borderLeft: `3px solid ${yaConfirmado ? B.green : B.orange}` }}>
          {instrucciones.texto}
        </div>
      )}
      {instrucciones.adjuntos?.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 9, marginBottom: 14 }}>
          {instrucciones.adjuntos.map((adj, i) => {
            const esImagen = adj.tipo?.startsWith("image/");
            const esAudio  = adj.tipo?.startsWith("audio/");
            return (
              <div key={i} style={{ border: `1px solid ${B.border}`, background: B.card, overflow: "hidden" }}>
                {esImagen && (
                  <a href={adj.url} target="_blank" rel="noopener noreferrer">
                    <img src={adj.url} alt={adj.nombre}
                      style={{ width: 130, height: 90, objectFit: "cover", display: "block", cursor: "pointer" }}/>
                  </a>
                )}
                {esAudio && (
                  <div style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: 9, minWidth: 200 }}>
                    <button onClick={() => toggleAudio(adj.url)}
                      style={{ width: 32, height: 32, borderRadius: "50%",
                        background: audioActivo === adj.url ? B.orange : B.border,
                        border: "none", cursor: "pointer",
                        color: audioActivo === adj.url ? "#050507" : B.t1, fontSize: 14,
                        display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {audioActivo === adj.url ? "⏸" : "▶"}
                    </button>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, color: B.t1 }}>{adj.nombre}</div>
                      <div style={{ fontSize: 9, color: B.t3 }}>Audio · {(adj.tamanio/1024).toFixed(0)} KB</div>
                    </div>
                    {audioActivo === adj.url && (
                      <audio ref={audioRef} src={adj.url} onEnded={() => setAudioActivo(null)} style={{ display: "none" }}/>
                    )}
                  </div>
                )}
                {!esImagen && !esAudio && (
                  <a href={adj.url} target="_blank" rel="noopener noreferrer"
                    style={{ display: "block", padding: "8px 12px", fontSize: 11, color: B.blue, textDecoration: "none" }}>
                    📎 {adj.nombre}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
      {esRolTecnico && !yaConfirmado && (
        <button onClick={onConfirmar}
          style={{ width: "100%", padding: "12px 0", background: B.red, border: "none", cursor: "pointer",
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 12, color: "#050507",
            letterSpacing: ".1em", clipPath: "polygon(8px 0%,100% 0%,calc(100% - 8px) 100%,0% 100%)" }}>
          ✓ CONFIRMO QUE LEÍ LAS INSTRUCCIONES — CONTINUAR
        </button>
      )}
      {yaConfirmado && instrucciones.confirmado_por && (
        <div style={{ fontSize: 9, color: B.green, textAlign: "center", fontWeight: 700, marginTop: 8 }}>
          ✓ Confirmado por {instrucciones.confirmado_por} · {fmtD(instrucciones.confirmado_ts)}
        </div>
      )}
    </div>
  );
};

const ModalInstrucciones = ({ caso, user, onClose, onSave }) => {
  const [texto,    setTexto]    = useState(caso.instrucciones_especiales?.texto || "");
  const [adjuntos, setAdjuntos] = useState(caso.instrucciones_especiales?.adjuntos || []);
  const [subiendo, setSubiendo] = useState(false);
  const [saving,   setSaving]   = useState(false);
  const fileRef = useRef(null);

  const handleFiles = async (files) => {
    setSubiendo(true);
    try {
      const nuevos = await Promise.all(Array.from(files).map(f => subirArchivoInstruccion(f, caso.id)));
      setAdjuntos(p => [...p, ...nuevos]);
    } catch (e) { alert("Error al subir archivo: " + e.message); }
    setSubiendo(false);
  };

  const quitarAdjunto = (i) => setAdjuntos(p => p.filter((_, idx) => idx !== i));

  const guardar = async () => {
    setSaving(true);
    const payload = {
      texto: texto.trim(), adjuntos,
      autor: user.email, ts: new Date().toISOString(),
      editado: !!caso.instrucciones_especiales?.texto,
      version_anterior: caso.instrucciones_especiales || null,
    };
    await onSave(payload);
    setSaving(false);
    onClose();
  };

  return (
    <Modal title="⚠ INSTRUCCIONES ESPECIALES DEL CASO" onClose={onClose} width={620}>
      <div style={{ marginBottom: 14, padding: "8px 12px", background: B.orangeDim,
        border: `1px solid ${B.orange}22`, fontSize: 11, color: B.t2, lineHeight: 1.6 }}>
        El técnico <strong style={{ color: B.t1 }}>deberá confirmar que leyó estas instrucciones</strong> antes
        de poder cambiar el estado del caso a EN PROGRESO.
      </div>
      <div style={{ marginBottom: 14 }}>
        <FL label="Instrucciones" req/>
        <textarea className="field" rows={5}
          placeholder={"Escribí las instrucciones especiales para el técnico...\n\nEj: 'El local abre recién a las 10hs, llamar antes de ir'\n'El acceso es por la puerta lateral, el portón está bloqueado'"}
          value={texto} onChange={e => setTexto(e.target.value)}
          style={{ resize: "vertical", lineHeight: 1.7 }}/>
      </div>
      <div style={{ marginBottom: 16 }}>
        <FL label="Adjuntos — imagen o audio (opcional)"/>
        <div onClick={() => fileRef.current?.click()}
          style={{ border: `2px dashed ${B.border}`, background: B.deep, padding: "14px 16px",
            cursor: "pointer", textAlign: "center", marginBottom: 10, transition: "border-color .15s" }}
          onMouseEnter={e => e.currentTarget.style.borderColor = B.orange}
          onMouseLeave={e => e.currentTarget.style.borderColor = B.border}>
          <input ref={fileRef} type="file" multiple
            accept="image/*,audio/*"
            style={{ display: "none" }}
            onChange={e => handleFiles(e.target.files)}/>
          {subiendo
            ? <div style={{ color: B.orange, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><Spin s={14}/> Subiendo...</div>
            : <div style={{ color: B.t3, fontSize: 12 }}>
                📎 Clic para adjuntar imágenes o audios
                <div style={{ fontSize: 10, marginTop: 4 }}>JPG · PNG · MP3 · OGG · WAV</div>
              </div>
          }
        </div>
        {adjuntos.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {adjuntos.map((adj, i) => (
              <div key={i} style={{ position: "relative", border: `1px solid ${B.border}`, background: B.card }}>
                {adj.tipo?.startsWith("image/")
                  ? <img src={adj.url} alt={adj.nombre} style={{ width: 80, height: 60, objectFit: "cover", display: "block" }}/>
                  : <div style={{ padding: "8px 12px", fontSize: 10, color: B.blue }}>🎤 {adj.nombre}</div>
                }
                <button onClick={() => quitarAdjunto(i)}
                  style={{ position: "absolute", top: 2, right: 2, background: B.red, border: "none",
                    color: "#fff", width: 18, height: 18, cursor: "pointer", fontSize: 11,
                    display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%" }}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 14, borderTop: `1px solid ${B.border}` }}>
        <Bb label="CANCELAR" onClick={onClose} ghost small color={B.t2}/>
        <Bb label={saving ? "GUARDANDO..." : "GUARDAR INSTRUCCIONES"}
          onClick={guardar} disabled={!texto.trim() && !adjuntos.length || saving || subiendo}/>
      </div>
    </Modal>
  );
};

// ═══════════════════════════════════════════════════════════
// PART 6 — CasoDetalle + Modal Encuesta
// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// ESCÁNER DE CÓDIGO DE BARRAS — usa cámara del celular
// ═══════════════════════════════════════════════════════════════
const MODELOS_TERMINAL = [
  "Move 2500","Move 5000","Lane 3000","Lane 7000",
  "Dx 8000","RX 5000","RX 7000"
];

// ═══════════════════════════════════════════════════════════════
// PANTALLA COMPLETA DE INSTRUCCIONES ESPECIALES
// ═══════════════════════════════════════════════════════════════
const PantallaInstrucciones = ({ caso, onConfirmar, confirmando }) => {
  const instr = caso.instrucciones_especiales;
  const [audioActivo, setAudioActivo] = useState(null);
  const audioRef = useRef(null);

  const toggleAudio = (url) => {
    if (audioActivo === url) { audioRef.current?.pause(); setAudioActivo(null); }
    else { setAudioActivo(url); setTimeout(() => audioRef.current?.play(), 50); }
  };

  return (
    <div style={{ minHeight:"100vh", background:B.void, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", padding:20 }}>
      <div style={{ width:"100%", maxWidth:600, animation:"popIn .3s ease" }}>
        {/* Header */}
        <div style={{ background:"#1A0400", border:`2px solid ${B.red}`,
          borderBottom:"none", padding:"20px 24px", display:"flex", gap:14, alignItems:"center" }}>
          <span style={{ fontSize:32 }}>⚠️</span>
          <div>
            <div style={{ fontFamily:"'Orbitron',sans-serif", fontSize:14, fontWeight:900,
              color:B.red, letterSpacing:".08em" }}>INSTRUCCIONES ESPECIALES</div>
            <div style={{ fontSize:11, color:B.t2, marginTop:3 }}>
              Leé con atención antes de comenzar · {caso.razon_social}
            </div>
          </div>
        </div>

        {/* Contenido */}
        <div style={{ background:"#0E0400", border:`2px solid ${B.red}`,
          borderTop:`1px solid ${B.red}44`, borderBottom:"none", padding:24 }}>
          {instr?.texto && (
            <div style={{ fontSize:15, color:B.t1, lineHeight:1.8, marginBottom:16,
              padding:"14px 16px", background:B.deep,
              borderLeft:`4px solid ${B.orange}` }}>
              {instr.texto}
            </div>
          )}
          {instr?.adjuntos?.length > 0 && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:12, marginTop:12 }}>
              {instr.adjuntos.map((adj, i) => {
                const esImg = adj.tipo?.startsWith("image/");
                const esAud = adj.tipo?.startsWith("audio/");
                return (
                  <div key={i} style={{ border:`1px solid ${B.border}`, background:B.card, overflow:"hidden" }}>
                    {esImg && (
                      <a href={adj.url} target="_blank" rel="noopener noreferrer">
                        <img src={adj.url} alt={adj.nombre}
                          style={{ width:180, height:130, objectFit:"cover", display:"block" }}/>
                      </a>
                    )}
                    {esAud && (
                      <div style={{ padding:"10px 14px", display:"flex", alignItems:"center", gap:10, minWidth:220 }}>
                        <button onClick={() => toggleAudio(adj.url)}
                          style={{ width:36, height:36, borderRadius:"50%",
                            background:audioActivo===adj.url?B.orange:B.border,
                            border:"none", cursor:"pointer",
                            color:audioActivo===adj.url?"#050507":B.t1, fontSize:16,
                            display:"flex", alignItems:"center", justifyContent:"center" }}>
                          {audioActivo===adj.url ? "⏸" : "▶"}
                        </button>
                        <div>
                          <div style={{ fontSize:11, fontWeight:700, color:B.t1 }}>{adj.nombre}</div>
                          <div style={{ fontSize:9, color:B.t3 }}>Audio adjunto</div>
                        </div>
                        {audioActivo===adj.url && (
                          <audio ref={audioRef} src={adj.url}
                            onEnded={()=>setAudioActivo(null)} style={{ display:"none" }}/>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {instr?.autor && (
            <div style={{ marginTop:16, fontSize:10, color:B.t3 }}>
              Cargado por {instr.autor} · {fmtD(instr.ts)}
            </div>
          )}
        </div>

        {/* Botón confirmar */}
        <button onClick={onConfirmar} disabled={confirmando}
          style={{ width:"100%", padding:"18px 0",
            background:confirmando?B.t3:B.red, border:"none", cursor:confirmando?"not-allowed":"pointer",
            fontFamily:"'Orbitron',sans-serif", fontWeight:900, fontSize:14,
            color:"#050507", letterSpacing:".1em", transition:"all .2s",
            borderTop:`2px solid ${B.red}` }}>
          {confirmando ? "CONFIRMANDO..." : "✓ CONFIRMO QUE LEÍ LAS INSTRUCCIONES — CONTINUAR"}
        </button>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// PANTALLA DE FINALIZAR — flujo paso a paso
// ═══════════════════════════════════════════════════════════════
const PantallaFinalizar = ({ caso, user, perfil, onVolver, onFinalizado }) => {
  const [paso, setPaso] = useState(1); // 1=resolvio 2=modelo+serie 3=cierre_st
  const [resolvio, setResolvio] = useState(null);
  const [modelo, setModelo] = useState("");
  const [serie, setSerie] = useState("");
  const [showScan, setShowScan] = useState(false);
  const [formCierre, setFormCierre] = useState({
    descripcion_problema:"", como_resolvio:"", requirio_n2:null
  });
  const [saving, setSaving] = useState(false);

  const esServicioTecnico = ["SERVICIO_TECNICO","SOPORTE"].includes((caso.tipo_proceso||"").toUpperCase());

  const continuar = async () => {
    if (paso === 1) { setPaso(2); return; }
    if (paso === 2) {
      if (resolvio && esServicioTecnico) { setPaso(3); return; }
      // No ST o No resolvio → finalizar directo
      await guardar();
      return;
    }
    if (paso === 3) { await guardar(); return; }
  };

  const guardar = async () => {
    setSaving(true);
    const updates = {
      estado:"FINALIZADO",
      resolvio: resolvio === true,
      cierre_modelo_terminal: modelo,
      cierre_serie_terminal: serie,
      ...(paso === 3 ? {
        cierre_descripcion_problema: formCierre.descripcion_problema,
        cierre_como_resolvio: formCierre.como_resolvio,
        cierre_requirio_n2: formCierre.requirio_n2,
        cierre_completado: true,
        cierre_at: new Date().toISOString(),
      } : {}),
    };
    await onFinalizado(updates, resolvio);
    setSaving(false);
  };

  const PASOS_TITULO = ["","¿RESOLVISTE EL PROBLEMA?","DATOS DEL EQUIPO","DETALLES DE LA RESOLUCIÓN"];
  const puedeAvanzar = paso===1 ? resolvio!==null
    : paso===2 ? modelo && serie.trim()
    : formCierre.descripcion_problema.trim() && formCierre.como_resolvio.trim() && formCierre.requirio_n2!==null;

  return (
    <>
      {showScan && (
        <EscanerBarras onScan={v=>{setSerie(v);setShowScan(false);}} onClose={()=>setShowScan(false)}/>
      )}
      <div style={{ minHeight:"100vh", background:B.void, display:"flex",
        flexDirection:"column", alignItems:"center", padding:20, paddingTop:40 }}>
        <div style={{ width:"100%", maxWidth:560 }}>

          {/* Header */}
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:24 }}>
            <button onClick={onVolver}
              style={{ background:"none", border:`1px solid ${B.border}`, color:B.t2,
                cursor:"pointer", padding:"6px 12px", fontSize:11, fontFamily:"'Orbitron',sans-serif" }}>
              ← VOLVER
            </button>
            <div>
              <div style={{ fontSize:9, color:B.t3, fontWeight:700, letterSpacing:".18em" }}>
                PASO {paso} DE {resolvio && esServicioTecnico ? 3 : 2}
              </div>
              <div style={{ fontFamily:"'Orbitron',sans-serif", fontSize:16, fontWeight:900, color:B.t1 }}>
                🏁 {PASOS_TITULO[paso]}
              </div>
            </div>
          </div>

          {/* Info del caso */}
          <div style={{ background:B.card, border:`1px solid ${B.border}`, padding:"10px 14px",
            marginBottom:20, display:"flex", gap:10, alignItems:"center" }}>
            <span style={{ fontSize:18 }}>{({INSTALACION:"📦",SERVICIO_TECNICO:"🔧",RETIRO:"🔄",VISITA_PROACTIVA:"👁"})[caso.tipo_proceso]||"◈"}</span>
            <div>
              <div style={{ fontSize:12, fontWeight:700, color:B.t1 }}>{caso.razon_social}</div>
              <div style={{ fontSize:10, color:B.t3 }}>{caso.numero||caso.id_externo} · {caso.departamento}</div>
            </div>
          </div>

          {/* PASO 1 — ¿Resolviste? */}
          {paso===1 && (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {[
                ["✓ SÍ, lo resolví", true, B.green],
                ["✗ NO pude resolverlo", false, B.red]
              ].map(([label, val, color]) => (
                <button key={String(val)} onClick={()=>setResolvio(val)}
                  style={{ padding:"24px 20px", border:`2px solid ${resolvio===val?color:B.border}`,
                    background:resolvio===val?color+"22":B.card,
                    color:resolvio===val?color:B.t2, cursor:"pointer",
                    fontSize:16, fontWeight:700, textAlign:"left",
                    transition:"all .2s", display:"flex", alignItems:"center", gap:14 }}>
                  <span style={{ fontSize:28 }}>{val?"✅":"❌"}</span>
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* PASO 2 — Modelo y serie */}
          {paso===2 && (
            <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <FL label="Modelo del equipo" req/>
                <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                  {MODELOS_TERMINAL.map(m=>(
                    <button key={m} onClick={()=>setModelo(m)}
                      style={{ padding:"10px 16px",
                        border:`1px solid ${modelo===m?B.orange:B.border}`,
                        background:modelo===m?B.orangeDim:B.deep,
                        color:modelo===m?B.orange:B.t2, cursor:"pointer",
                        fontSize:13, fontWeight:modelo===m?700:400, transition:"all .15s" }}>
                      {modelo===m?"◉ ":"○ "}{m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <FL label="Serie del equipo del cliente" req/>
                <div style={{ display:"flex", gap:8 }}>
                  <input className="field" style={{ flex:1, fontSize:15, letterSpacing:".06em" }}
                    placeholder="Ingresá o escaneá la serie..."
                    value={serie} onChange={e=>setSerie(e.target.value)}/>
                  <Bb label="📷 ESCANEAR" onClick={()=>setShowScan(true)} ghost small color={B.blue}/>
                </div>
              </div>
            </div>
          )}

          {/* PASO 3 — Cierre ST (solo si resolvio + servicio técnico) */}
          {paso===3 && (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div>
                <FL label="Descripción del problema" req/>
                <textarea className="field" rows={3} style={{ resize:"vertical" }}
                  placeholder="Describí el problema que tenía el equipo..."
                  value={formCierre.descripcion_problema}
                  onChange={e=>setFormCierre(f=>({...f,descripcion_problema:e.target.value}))}/>
              </div>
              <div>
                <FL label="Cómo lo resolviste" req/>
                <textarea className="field" rows={3} style={{ resize:"vertical" }}
                  placeholder="Describí la solución que aplicaste..."
                  value={formCierre.como_resolvio}
                  onChange={e=>setFormCierre(f=>({...f,como_resolvio:e.target.value}))}/>
              </div>
              <div>
                <FL label="¿Requirió soporte N2?" req/>
                <div style={{ display:"flex", gap:10 }}>
                  {[["SÍ", true, B.red],["NO", false, B.green]].map(([l,v,c])=>(
                    <button key={l} onClick={()=>setFormCierre(f=>({...f,requirio_n2:v}))}
                      style={{ flex:1, padding:"12px 0",
                        border:`1px solid ${formCierre.requirio_n2===v?c:B.border}`,
                        background:formCierre.requirio_n2===v?c+"22":B.deep,
                        color:formCierre.requirio_n2===v?c:B.t2,
                        cursor:"pointer", fontSize:14, fontWeight:700, transition:"all .15s" }}>
                      {formCierre.requirio_n2===v?"◉ ":"○ "}{l}
                    </button>
                  ))}
                </div>
                {formCierre.requirio_n2===true && (
                  <div style={{ marginTop:8, padding:"8px 12px", background:B.redDim,
                    border:`1px solid ${B.red}33`, fontSize:11, color:B.red }}>
                    ⚠ Caso registrado con soporte N2 para análisis posterior
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Botón continuar/finalizar */}
          <button onClick={continuar} disabled={!puedeAvanzar||saving}
            style={{ width:"100%", marginTop:28, padding:"16px 0",
              background:puedeAvanzar&&!saving?B.green:B.t3,
              border:"none", cursor:puedeAvanzar&&!saving?"pointer":"not-allowed",
              fontFamily:"'Orbitron',sans-serif", fontWeight:900, fontSize:14,
              color:"#050507", letterSpacing:".1em", transition:"all .2s" }}>
            {saving ? "GUARDANDO..." :
              paso===1 ? "CONTINUAR →" :
              paso===2 && resolvio && esServicioTecnico ? "CONTINUAR →" :
              "✓ FINALIZAR CASO"}
          </button>
        </div>
      </div>
    </>
  );
};

const EscanerBarras = ({ onScan, onClose }) => {
  const [error, setError]   = useState("");
  const [cargando, setCarg] = useState(true);
  const [manual, setManual] = useState("");
  const divRef  = useRef(null);
  const scanRef = useRef(null);

  useEffect(()=>{
    let mounted = true;
    const cargarZxing = async () => {
      try {
        // Cargar ZXing desde CDN si no está cargado
        if(!window.ZXing) {
          await new Promise((res,rej)=>{
            const s = document.createElement("script");
            s.src = "https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js";
            s.onload = res;
            s.onerror = ()=>rej(new Error("No se pudo cargar el escáner"));
            document.head.appendChild(s);
          });
        }
        if(!mounted) return;
        // Pedir permiso de cámara
        await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
        if(!mounted || !divRef.current) return;

        const codeReader = new window.ZXing.BrowserMultiFormatReader();
        scanRef.current = codeReader;
        setCarg(false);

        // Listar dispositivos de video correctamente
        let deviceId = undefined;
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = devices.filter(d=>d.kind==="videoinput");
          // Preferir cámara trasera
          const back = videoDevices.find(d=>
            d.label.toLowerCase().includes("back")||
            d.label.toLowerCase().includes("rear")||
            d.label.toLowerCase().includes("environment")
          );
          deviceId = back?.deviceId || videoDevices[videoDevices.length-1]?.deviceId;
        } catch(e) {
          // Si no puede listar, usa la cámara por defecto
          deviceId = undefined;
        }

        await codeReader.decodeFromVideoDevice(deviceId, divRef.current, (result, err) => {
          if(result && mounted) {
            onScan(result.getText());
          }
        });
      } catch(e) {
        if(mounted) {
          setError(e.message || "No se pudo acceder a la cámara");
          setCarg(false);
        }
      }
    };
    cargarZxing();
    return ()=>{
      mounted = false;
      scanRef.current?.reset?.();
      scanRef.current?.stopContinuousDecode?.();
    };
  },[]);

  const confirmarManual = () => {
    if(manual.trim()) onScan(manual.trim());
  };

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:400,
      background:"#050507",
      display:"flex", flexDirection:"column",
    }}>
      {/* Header */}
      <div style={{padding:"16px 20px",borderBottom:"1px solid #1a1a1a",flexShrink:0,
        display:"flex",alignItems:"center",gap:14}}>
        <button onClick={()=>{ scanRef.current?.reset?.(); onClose(); }}
          style={{background:"none",border:"1px solid #333",color:"#888",
            cursor:"pointer",padding:"10px 18px",fontSize:14,borderRadius:2}}>
          ← VOLVER
        </button>
        <div>
          <div style={{fontSize:16,fontWeight:900,color:B.blue,fontFamily:"'Orbitron',sans-serif"}}>
            📷 ESCANEAR SERIE
          </div>
          <div style={{fontSize:11,color:"#666",marginTop:2}}>Apuntá al código de barras del equipo</div>
        </div>
      </div>

      {error ? (
        /* Error — modo manual */
        <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",
          justifyContent:"center",padding:24,gap:20}}>
          <div style={{fontSize:48}}>📷</div>
          <div style={{fontSize:15,color:"#FF6B00",textAlign:"center",lineHeight:1.6}}>
            {error}
          </div>
          <div style={{fontSize:13,color:"#666",textAlign:"center"}}>
            Escribí la serie manualmente:
          </div>
          <input className="field"
            placeholder="Ej: A1B2C3D4E5"
            value={manual} onChange={e=>setManual(e.target.value)}
            style={{fontSize:20,padding:"16px",textAlign:"center",
              letterSpacing:".1em",width:"100%",maxWidth:340}}
            autoFocus/>
          <button onClick={confirmarManual} disabled={!manual.trim()}
            style={{width:"100%",maxWidth:340,padding:"18px 0",
              background:manual.trim()?B.green:"#333",border:"none",
              cursor:manual.trim()?"pointer":"not-allowed",
              fontFamily:"'Orbitron',sans-serif",fontWeight:900,
              fontSize:16,color:"#050507",borderRadius:2}}>
            ✓ CONFIRMAR SERIE
          </button>
        </div>
      ) : (
        <div style={{flex:1,display:"flex",flexDirection:"column"}}>
          {/* Visor de cámara */}
          <div style={{flex:1,position:"relative",background:"#000",overflow:"hidden"}}>
            {cargando&&(
              <div style={{position:"absolute",inset:0,display:"flex",
                alignItems:"center",justifyContent:"center",flexDirection:"column",gap:14,zIndex:1}}>
                <Spin s={40}/>
                <div style={{fontSize:13,color:"#666"}}>Iniciando cámara...</div>
              </div>
            )}
            <video ref={divRef} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
            {/* Guía de escaneo */}
            {!cargando&&(
              <div style={{position:"absolute",inset:0,display:"flex",
                alignItems:"center",justifyContent:"center",pointerEvents:"none"}}>
                <div style={{
                  width:"80%",maxWidth:300,height:100,
                  border:`3px solid ${B.orange}`,
                  boxShadow:`0 0 0 2000px rgba(0,0,0,0.5)`,
                  position:"relative",
                }}>
                  {/* Línea animada */}
                  <div style={{
                    position:"absolute",left:0,right:0,height:3,
                    background:B.orange,opacity:0.8,
                    animation:"scanLine 2s ease-in-out infinite",
                  }}/>
                  {/* Esquinas */}
                  {[[0,0,"top","left"],[0,"auto","top","right"],["auto",0,"bottom","left"],["auto","auto","bottom","right"]].map(([t,b,vp,hp],i)=>(
                    <div key={i} style={{position:"absolute",
                      top:t,bottom:b===0?0:b,
                      left:hp==="left"?-3:undefined,right:hp==="right"?-3:undefined,
                      width:20,height:20,
                      borderTop:vp==="top"?`4px solid ${B.orange}`:"none",
                      borderBottom:vp==="bottom"?`4px solid ${B.orange}`:"none",
                      borderLeft:hp==="left"?`4px solid ${B.orange}`:"none",
                      borderRight:hp==="right"?`4px solid ${B.orange}`:"none",
                    }}/>
                  ))}
                </div>
              </div>
            )}
          </div>
          {/* Input manual abajo */}
          <div style={{padding:16,background:"#0A0A0F",borderTop:"1px solid #1a1a1a"}}>
            <div style={{fontSize:11,color:"#555",textAlign:"center",marginBottom:10}}>
              O escribí la serie manualmente
            </div>
            <div style={{display:"flex",gap:10}}>
              <input className="field" style={{flex:1,fontSize:15,textAlign:"center",letterSpacing:".06em"}}
                placeholder="Serie del equipo..."
                value={manual} onChange={e=>setManual(e.target.value)}/>
              <button onClick={confirmarManual} disabled={!manual.trim()}
                style={{padding:"0 20px",background:manual.trim()?B.green:"#333",
                  border:"none",cursor:manual.trim()?"pointer":"not-allowed",
                  fontWeight:900,color:"#050507",fontSize:14,borderRadius:2,flexShrink:0}}>
                ✓
              </button>
            </div>
          </div>
        </div>
      )}
      <style>{`
        @keyframes scanLine {
          0% { top: 0; }
          50% { top: calc(100% - 3px); }
          100% { top: 0; }
        }
      `}</style>
    </div>
  );
};

const ModalCierre = ({ caso, user, onClose, onGuardar }) => {
  const [form, setForm] = useState({
    descripcion_problema: caso.cierre_descripcion_problema || "",
    como_resolvio:        caso.cierre_como_resolvio || "",
    modelo_terminal:      caso.cierre_modelo_terminal || "",
    serie_terminal:       caso.cierre_serie_terminal || "",
    requirio_n2:          caso.cierre_requirio_n2 ?? null,
  });
  const [saving,    setSaving]    = useState(false);
  const [showScan,  setShowScan]  = useState(false);
  const s = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const completo = form.descripcion_problema.trim() &&
                   form.como_resolvio.trim() &&
                   form.modelo_terminal &&
                   form.serie_terminal.trim() &&
                   form.requirio_n2 !== null;

  const guardar = async () => {
    setSaving(true);
    await onGuardar(form);
    setSaving(false);
  };

  return (
    <>
      {showScan && (
        <EscanerBarras
          onScan={v => { s("serie_terminal", v); setShowScan(false); }}
          onClose={() => setShowScan(false)}
        />
      )}
      <Modal title="🔧 FORMULARIO DE CIERRE — SERVICIO TÉCNICO" onClose={onClose} width={600}>
        <div style={{ marginBottom: 14, padding: "10px 14px", background: B.orangeDim,
          border: `1px solid ${B.orange}22`, display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 20 }}>🔧</span>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: B.orange }}>{caso.numero} · {caso.razon_social}</div>
            <div style={{ fontSize: 10, color: B.t2 }}>Todos los campos son obligatorios para resolver el caso</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Descripción del problema */}
          <div>
            <FL label="Descripción del problema" req/>
            <textarea className="field" rows={3} style={{ resize: "vertical" }}
              placeholder="Describí el problema que presentaba el equipo..."
              value={form.descripcion_problema} onChange={e => s("descripcion_problema", e.target.value)}/>
          </div>

          {/* Cómo lo resolvió */}
          <div>
            <FL label="Cómo lo resolvió" req/>
            <textarea className="field" rows={3} style={{ resize: "vertical" }}
              placeholder="Describí la solución aplicada..."
              value={form.como_resolvio} onChange={e => s("como_resolvio", e.target.value)}/>
          </div>

          {/* Modelo de terminal */}
          <div>
            <FL label="Modelo de terminal" req/>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {MODELOS_TERMINAL.map(m => (
                <button key={m} onClick={() => s("modelo_terminal", m)}
                  style={{ padding: "8px 14px", border: `1px solid ${form.modelo_terminal === m ? B.orange : B.border}`,
                    background: form.modelo_terminal === m ? B.orangeDim : B.deep,
                    color: form.modelo_terminal === m ? B.orange : B.t2,
                    cursor: "pointer", fontSize: 12, fontWeight: form.modelo_terminal === m ? 700 : 400,
                    transition: "all .15s" }}>
                  {form.modelo_terminal === m ? "◉ " : "○ "}{m}
                </button>
              ))}
            </div>
          </div>

          {/* Serie del equipo */}
          <div>
            <FL label="Serie del equipo del cliente" req/>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="field" style={{ flex: 1 }}
                placeholder="Ingresá o escaneá la serie del equipo..."
                value={form.serie_terminal} onChange={e => s("serie_terminal", e.target.value)}/>
              <Bb label="📷 ESCANEAR" onClick={() => setShowScan(true)} ghost small color={B.blue}/>
            </div>
          </div>

          {/* Soporte N2 */}
          <div>
            <FL label="¿Requirió soporte N2?" req/>
            <div style={{ display: "flex", gap: 10 }}>
              {[["Sí", true], ["No", false]].map(([label, val]) => (
                <button key={label} onClick={() => s("requirio_n2", val)}
                  style={{ flex: 1, padding: "10px 0", border: `1px solid ${form.requirio_n2 === val ? (val ? B.red : B.green) : B.border}`,
                    background: form.requirio_n2 === val ? (val ? B.redDim : B.greenDim) : B.deep,
                    color: form.requirio_n2 === val ? (val ? B.red : B.green) : B.t2,
                    cursor: "pointer", fontSize: 13, fontWeight: 700, transition: "all .15s" }}>
                  {form.requirio_n2 === val ? "◉ " : "○ "}{label}
                </button>
              ))}
            </div>
            {form.requirio_n2 === true && (
              <div style={{ marginTop: 8, padding: "8px 12px", background: B.redDim,
                border: `1px solid ${B.red}33`, fontSize: 11, color: B.red }}>
                ⚠ Este caso quedará registrado con soporte N2 para análisis posterior
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10,
          paddingTop: 16, marginTop: 16, borderTop: `1px solid ${B.border}` }}>
          <Bb label="CANCELAR" onClick={onClose} ghost small color={B.t2}/>
          <Bb label={saving ? "GUARDANDO..." : "GUARDAR Y CONTINUAR →"}
            onClick={guardar} disabled={!completo || saving} color={B.green}/>
        </div>
      </Modal>
    </>
  );
};

// ═══════════════════════════════════════════════════════════════
// MODAL ENCUESTA CONFIGURABLE — nueva versión
// ═══════════════════════════════════════════════════════════════
const ModalEncuestaConfig = ({ encuesta, caso, user, onClose, onSave }) => {
  const preguntas = encuesta.preguntas || [];
  const [resp, setResp] = useState({});
  const [saving, setSaving] = useState(false);

  const completo = preguntas.filter(p => p.obligatoria).every(p => resp[p.id]?.trim());

  const guardar = async () => {
    setSaving(true);
    await onSave(encuesta.id, resp);
    setSaving(false);
    onClose();
  };

  return (
    <Modal title={`📋 ${encuesta.nombre}`} onClose={onClose} width={560}>
      {encuesta.descripcion && (
        <div style={{ marginBottom: 14, fontSize: 11, color: B.t2, padding: "8px 12px",
          background: B.deep, border: `1px solid ${B.border}` }}>
          {encuesta.descripcion}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 20 }}>
        {preguntas.map((p, i) => (
          <div key={p.id}>
            <div style={{ fontSize: 12, fontWeight: 700, color: B.t1, marginBottom: 8 }}>
              {i + 1}. {p.pregunta}
              {p.obligatoria && <span style={{ color: B.orange, marginLeft: 4 }}>*</span>}
            </div>
            {p.tipo === "texto_libre" ? (
              <textarea className="field" rows={3} style={{ resize: "vertical" }}
                placeholder="Escribí tu respuesta..."
                value={resp[p.id] || ""}
                onChange={e => setResp(r => ({ ...r, [p.id]: e.target.value }))}/>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {p.opciones?.map(opt => (
                  <button key={opt} onClick={() => setResp(r => ({ ...r, [p.id]: opt }))}
                    style={{ padding: "8px 10px", textAlign: "left", cursor: "pointer",
                      border: `1px solid ${resp[p.id] === opt ? B.orange : B.border}`,
                      background: resp[p.id] === opt ? B.orangeDim : "transparent",
                      color: resp[p.id] === opt ? B.orange : B.t2,
                      fontSize: 11, fontWeight: resp[p.id] === opt ? 700 : 400, transition: "all .15s" }}>
                    {resp[p.id] === opt ? "◉ " : "○ "}{opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10,
        paddingTop: 14, borderTop: `1px solid ${B.border}` }}>
        <Bb label="CANCELAR" onClick={onClose} ghost small color={B.t2}/>
        <Bb label={saving ? "GUARDANDO..." : "GUARDAR ENCUESTA"}
          onClick={guardar} disabled={!completo || saving}/>
      </div>
    </Modal>
  );
};

// ═══════════════════════════════════════════════════════════════
// GESTIÓN DE ENCUESTAS — en Configuración
// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// GESTOR DE MISIONES — Configurable por Director
// ═══════════════════════════════════════════════════════════
const METRICAS_MISION = [
  {id:"instalaciones",     label:"Instalaciones completadas"},
  {id:"servicios_tecnicos",label:"Servicios técnicos resueltos"},
  {id:"visitas_proactivas",label:"Visitas técnicas proactivas"},
  {id:"retiros",           label:"Retiros completados"},
  {id:"casos_totales",     label:"Casos totales finalizados"},
  {id:"sla_cumplido",      label:"SLA cumplido (%)"},
];

const PERIODOS = [
  {id:"dia",   label:"DÍA",    icono:"📅"},
  {id:"semana",label:"SEMANA", icono:"📆"},
  {id:"mes",   label:"MES",    icono:"🗓"},
];

// ═══════════════════════════════════════════════════════════
// GESTOR DE MOTIVOS — Configurable por Director
// ═══════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// OVERLAY EDITAR CASO
// ═══════════════════════════════════════════════════════════
const OverlayEditarCaso = ({ caso, user, perfil, onVolver, onGuardar }) => {
  const [f, setF] = useState({
    direccion:    caso.direccion||"",
    localidad:    caso.localidad||"",
    departamento: caso.departamento||"",
    telefono:     caso.telefono||"",
    franja_horaria: caso.franja_horaria||caso.rango_horario||"",
    observaciones: caso.observaciones||"",
    descripcion:  caso.descripcion||"",
    empresa_id:   caso.empresa_id||"",
    tecnico_id:   caso.tecnico_id||"",
    prioridad:    caso.prioridad||"MEDIA",
  });
  const [tecnicos,  setTecnicos]  = useState([]);
  const [saving,    setSaving]    = useState(false);
  const s = (k,v) => setF(p=>({...p,[k]:v}));
  const esDirector = perfil?.rol==="DIRECTOR";
  const esST = ["SERVICIO_TECNICO","SOPORTE"].includes((caso.tipo_proceso||"").toUpperCase());

  useEffect(()=>{
    supabase.from("usuarios").select("*").eq("rol","TECNICO").eq("activo",true)
      .then(({data})=>setTecnicos(data||[]));
  },[]);

  const tecnicosFiltrados = tecnicos.filter(t=>
    !f.empresa_id || t.empresa_codigo===f.empresa_id
  );

  return (
    <div style={{position:"fixed",inset:0,zIndex:300,background:"#050507",
      display:"flex",flexDirection:"column",overflowY:"auto"}}>
      <div style={{height:5,background:B.blue,flexShrink:0}}/>
      <div style={{padding:"16px 20px",borderBottom:`1px solid ${B.border}`,
        display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button onClick={onVolver}
          style={{background:`${B.orange}22`,border:`2px solid ${B.orange}`,color:B.orange,
            cursor:"pointer",padding:"10px 18px",fontSize:14,fontWeight:700,borderRadius:4}}>
          ← VOLVER
        </button>
        <div>
          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:900,color:B.blue}}>
            ✎ EDITAR CASO
          </div>
          <div style={{fontSize:11,color:"#666",marginTop:2}}>{caso.razon_social} · {caso.numero}</div>
        </div>
      </div>
      <div style={{flex:1,padding:20,overflowY:"auto"}}>
        <div style={{display:"flex",flexDirection:"column",gap:16,maxWidth:560}}>
          {/* Empresa — solo Director */}
          {esDirector&&(
            <div>
              <FL label="Empresa"/>
              <select className="field" value={f.empresa_id}
                onChange={e=>{s("empresa_id",e.target.value);s("tecnico_id","");}}>
                <option value="">Sin empresa</option>
                {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
              </select>
            </div>
          )}
          {/* Técnico asignado */}
          <div>
            <FL label="Técnico asignado"/>
            <select className="field" value={f.tecnico_id}
              onChange={e=>s("tecnico_id",e.target.value)}>
              <option value="">Sin asignar</option>
              {tecnicosFiltrados.map(t=>(
                <option key={t.id} value={t.auth_id||t.id}>
                  {t.nombre} {t.apellido} ({t.empresa_codigo})
                </option>
              ))}
            </select>
          </div>
          {/* Prioridad */}
          <div>
            <FL label="Prioridad"/>
            <div style={{display:"flex",gap:8}}>
              {PRIORS.map(p=>(
                <button key={p} onClick={()=>s("prioridad",p)}
                  style={{flex:1,padding:"10px 8px",
                    border:`2px solid ${f.prioridad===p?PC[p]:B.border}`,
                    background:f.prioridad===p?PC[p]+"22":B.deep,
                    color:f.prioridad===p?PC[p]:B.t2,
                    cursor:"pointer",fontSize:12,fontWeight:700,borderRadius:2}}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          {/* Dirección */}
          <div><FL label="Dirección"/>
            <input className="field" value={f.direccion}
              onChange={e=>s("direccion",e.target.value)} placeholder="Ej: Av. Brasil 1234"/>
          </div>
          {/* Localidad y Departamento */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <div><FL label="Localidad"/>
              <input className="field" value={f.localidad}
                onChange={e=>s("localidad",e.target.value)}/></div>
            <div><FL label="Departamento"/>
              <select className="field" value={f.departamento} onChange={e=>s("departamento",e.target.value)}>
                <option value="">Seleccioná...</option>
                {["Artigas","Canelones","Cerro Largo","Colonia","Durazno","Flores","Florida",
                  "Lavalleja","Maldonado","Montevideo","Paysandú","Río Negro","Rivera","Rocha",
                  "Salto","San José","Soriano","Tacuarembó","Treinta y Tres"].map(d=>(
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
          {/* Teléfono */}
          <div><FL label="Teléfono"/>
            <input className="field" value={f.telefono}
              onChange={e=>s("telefono",e.target.value)} placeholder="Ej: 099 123 456"/>
          </div>
          {/* Franja horaria */}
          <div><FL label="Franja Horaria"/>
            <select className="field" value={f.franja_horaria} onChange={e=>s("franja_horaria",e.target.value)}>
              <option value="">Sin franja</option>
              {["FH1 (8-12)","FH2 (12-16)","FH3 (16-19)","FH4 (19-22)"].map(fh=>(
                <option key={fh} value={fh}>{fh}</option>
              ))}
            </select>
          </div>
          {/* Descripción / Observaciones */}
          {esST ? (
            <div><FL label="Descripción del problema"/>
              <textarea className="field" rows={3} value={f.descripcion}
                onChange={e=>s("descripcion",e.target.value)} style={{resize:"vertical",fontSize:15}}/>
            </div>
          ) : (
            <div><FL label="Observaciones"/>
              <textarea className="field" rows={3} value={f.observaciones}
                onChange={e=>s("observaciones",e.target.value)} style={{resize:"vertical",fontSize:15}}/>
            </div>
          )}
        </div>
      </div>
      {/* Botón guardar */}
      <div style={{padding:16,background:"#0A0A0F",borderTop:`1px solid #1a1a1a`,flexShrink:0}}>
        <button onClick={async()=>{
          setSaving(true);
          await onGuardar({
            direccion:f.direccion, localidad:f.localidad, departamento:f.departamento,
            telefono:f.telefono, franja_horaria:f.franja_horaria, rango_horario:f.franja_horaria,
            observaciones:f.observaciones, descripcion:f.descripcion,
            empresa_id:f.empresa_id, tecnico_id:f.tecnico_id||null,
            prioridad:f.prioridad,
            estado: f.tecnico_id ? (caso.estado==="PENDIENTE"?"ASIGNADO":caso.estado) : "PENDIENTE",
          });
          setSaving(false);
        }} disabled={saving}
          style={{width:"100%",padding:"20px 0",background:saving?"#333":B.blue,
            border:"none",cursor:saving?"not-allowed":"pointer",
            fontFamily:"'Orbitron',sans-serif",fontWeight:900,
            fontSize:16,color:"#050507",borderRadius:2}}>
          {saving?"GUARDANDO...":"✓ GUARDAR CAMBIOS"}
        </button>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// GESTOR DE FERIADOS — Configurable por Director
// ═══════════════════════════════════════════════════════════
const GestorFeriados = ({ toast }) => {
  const [feriados, setFeriados] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [nueva,    setNueva]    = useState("");
  const [desc,     setDesc]     = useState("");
  const [saving,   setSaving]   = useState(false);

  useEffect(()=>{ cargar(); },[]);

  const cargar = async () => {
    setLoading(true);
    const {data} = await supabase.from("feriados")
      .select("*").order("fecha");
    setFeriados(data||[]);
    // Invalidar cache
    FERIADOS_CACHE = null;
    setLoading(false);
  };

  const agregar = async () => {
    if(!nueva) return;
    setSaving(true);
    const {error} = await supabase.from("feriados").insert({
      fecha: nueva,
      descripcion: desc.trim()||"Feriado",
      activo: true,
    });
    if(error) toast("Error: "+error.message);
    else { toast("✓ Feriado agregado"); setNueva(""); setDesc(""); await cargar(); }
    setSaving(false);
  };

  const toggleActivo = async (f) => {
    await supabase.from("feriados").update({activo:!f.activo}).eq("id",f.id);
    await cargar();
  };

  const eliminar = async (id) => {
    if(!window.confirm("¿Eliminar este feriado?")) return;
    await supabase.from("feriados").delete().eq("id",id);
    await cargar();
    toast("Feriado eliminado");
  };

  const FIJOS = new Set(["01-01","05-01","07-18","08-25","12-25"]);
  const esFijo = (fecha) => FIJOS.has(fecha?.slice(5));

  return (
    <div>
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:14}}>
        ◈ FERIADOS CONFIGURADOS
      </div>
      <div style={{fontSize:12,color:B.t2,marginBottom:16,lineHeight:1.6}}>
        Los días feriados no se cuentan como días hábiles en el cálculo del SLA.
        Los feriados nacionales fijos (marcados con 🔒) no se pueden eliminar.
      </div>

      {/* Agregar nuevo */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:12}}>
          + AGREGAR FERIADO
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 2fr auto",gap:10,alignItems:"end"}}>
          <div>
            <FL label="Fecha" req/>
            <input type="date" className="field" value={nueva}
              onChange={e=>setNueva(e.target.value)}
              style={{fontSize:14}}/>
          </div>
          <div>
            <FL label="Descripción"/>
            <input className="field" value={desc}
              onChange={e=>setDesc(e.target.value)}
              placeholder="Ej: Feriado departamental Rivera"
              style={{fontSize:14}}/>
          </div>
          <Bb label={saving?"...":"AGREGAR"} onClick={agregar}
            disabled={!nueva||saving} color={B.orange}/>
        </div>
      </div>

      {/* Lista */}
      {loading ? <Spin/> : (
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {feriados.map(f=>(
            <div key={f.id} style={{
              display:"flex",alignItems:"center",gap:12,
              padding:"12px 16px",
              background:f.activo?B.card:"#0a0a0a",
              border:`1px solid ${f.activo?B.border:"#1a1a1a"}`,
              opacity:f.activo?1:0.5,
            }}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:13,
                    color:B.orange,fontWeight:700}}>
                    {new Date(f.fecha+"T12:00:00").toLocaleDateString("es-UY",
                      {weekday:"short",day:"2-digit",month:"long",year:"numeric"})}
                  </span>
                  {esFijo(f.fecha)&&<span style={{fontSize:10,color:B.t3}}>🔒 Nacional</span>}
                </div>
                <div style={{fontSize:11,color:B.t3,marginTop:2}}>{f.descripcion}</div>
              </div>
              <button onClick={()=>toggleActivo(f)}
                style={{background:"none",border:`1px solid ${B.border}`,
                  color:f.activo?B.green:B.t3,cursor:"pointer",
                  padding:"4px 10px",fontSize:10,borderRadius:2}}>
                {f.activo?"ACTIVO":"INACTIVO"}
              </button>
              {!esFijo(f.fecha)&&(
                <button onClick={()=>eliminar(f.id)}
                  style={{background:"none",border:"none",color:B.red,
                    cursor:"pointer",fontSize:18,padding:"0 4px"}}>
                  ×
                </button>
              )}
            </div>
          ))}
          {feriados.length===0&&(
            <div style={{textAlign:"center",padding:30,color:B.t3,fontSize:12}}>
              Sin feriados configurados
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const GestorMotivos = ({ toast }) => {
  const TIPOS = [
    {id:"PAUSA",          label:"⏸ Motivos de Pausa",          color:B.purple},
    {id:"CANCELACION",    label:"✗ Motivos de Cancelación",     color:B.red},
    {id:"RECOORDINACION", label:"📅 Motivos de Recoordinación", color:B.teal},
  ];
  const [tab,      setTab]      = useState("PAUSA");
  const [motivos,  setMotivos]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [nuevo,    setNuevo]    = useState("");
  const [saving,   setSaving]   = useState(false);

  useEffect(()=>{ cargar(); },[tab]);

  const cargar=async()=>{
    setLoading(true);
    const{data}=await supabase.from("motivos_config")
      .select("*").eq("tipo",tab).order("orden");
    setMotivos(data||[]); setLoading(false);
  };

  const agregar=async()=>{
    if(!nuevo.trim()) return;
    setSaving(true);
    const orden=(motivos.length>0?Math.max(...motivos.map(m=>m.orden)):0)+1;
    await supabase.from("motivos_config").insert({
      tipo:tab, texto:nuevo.trim(), activo:true, orden
    });
    setNuevo(""); await cargar(); toast("✓ Motivo agregado");
    setSaving(false);
  };

  const toggleActivo=async(m)=>{
    await supabase.from("motivos_config").update({activo:!m.activo}).eq("id",m.id);
    await cargar();
  };

  const eliminar=async(id)=>{
    await supabase.from("motivos_config").delete().eq("id",id);
    await cargar(); toast("Motivo eliminado");
  };

  const tabActual = TIPOS.find(t=>t.id===tab);

  return(
    <div>
      {/* Tabs por tipo */}
      <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
        {TIPOS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{padding:"12px 16px",textAlign:"left",
              border:`2px solid ${tab===t.id?t.color:B.border}`,
              background:tab===t.id?t.color+"22":B.deep,
              color:tab===t.id?t.color:B.t2,
              cursor:"pointer",fontSize:14,fontWeight:700,borderRadius:2,
              transition:"all .15s"}}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Lista de motivos del tipo seleccionado */}
      <div style={{background:B.card,border:`1px solid ${tabActual?.color}44`,padding:16,borderRadius:2}}>
        <div style={{fontSize:10,color:tabActual?.color,fontWeight:700,
          letterSpacing:".12em",marginBottom:14}}>
          ◈ {tabActual?.label.toUpperCase()}
        </div>

        {loading ? <Spin/> : (
          <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:14}}>
            {motivos.length===0&&(
              <div style={{textAlign:"center",padding:20,color:B.t3,fontSize:12}}>
                Sin motivos configurados. Agregá el primero.
              </div>
            )}
            {motivos.map((m,i)=>(
              <div key={m.id} style={{
                display:"flex",alignItems:"center",gap:10,
                padding:"10px 14px",
                background:m.activo?B.deep:"#0a0a0a",
                border:`1px solid ${m.activo?B.border:"#1a1a1a"}`,
                borderRadius:2,opacity:m.activo?1:0.5,
              }}>
                <span style={{fontSize:12,color:B.t3,minWidth:20,fontFamily:"'Orbitron',sans-serif"}}>
                  {i+1}
                </span>
                <span style={{flex:1,fontSize:14,color:m.activo?B.t1:B.t3}}>
                  {m.texto}
                </span>
                <button onClick={()=>toggleActivo(m)}
                  style={{background:"none",border:`1px solid ${B.border}`,
                    color:m.activo?B.green:B.t3,cursor:"pointer",
                    padding:"4px 10px",fontSize:11,borderRadius:2,flexShrink:0}}>
                  {m.activo?"✓ ACTIVO":"INACTIVO"}
                </button>
                <button onClick={()=>eliminar(m.id)}
                  style={{background:"none",border:"none",color:B.red,
                    cursor:"pointer",fontSize:18,padding:"0 4px",flexShrink:0}}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Agregar nuevo motivo */}
        <div style={{display:"flex",gap:8}}>
          <input className="field" style={{flex:1,fontSize:14}}
            placeholder={`Nuevo motivo de ${tabActual?.label.toLowerCase().replace("motivos de ","")}...`}
            value={nuevo} onChange={e=>setNuevo(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&agregar()}/>
          <Bb label={saving?"...":"+ AGREGAR"} onClick={agregar}
            disabled={!nuevo.trim()||saving} small
            color={tabActual?.color||B.orange}/>
        </div>
      </div>
    </div>
  );
};

const GestorMisiones = ({ toast }) => {
  const [misiones,  setMisiones]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [editando,  setEditando]  = useState(null); // null | "nueva" | mision
  const [empresas,  setEmpresas]  = useState([]);
  const [form, setForm] = useState({
    nombre:"", descripcion:"", periodo:"dia",
    metrica:"instalaciones", objetivo:10, xp:100,
    aplica_a:"todos", empresa_id:null, activa:true,
  });

  useEffect(()=>{
    cargar();
    supabase.from("empresas_config").select("*")
      .then(({data})=>setEmpresas(data||[]));
  },[]);

  const cargar=async()=>{
    const{data}=await supabase.from("misiones_config")
      .select("*").order("created_at",{ascending:false});
    setMisiones(data||[]); setLoading(false);
  };

  const guardar=async()=>{
    if(editando==="nueva"){
      await supabase.from("misiones_config").insert({...form,created_at:new Date().toISOString()});
    } else {
      await supabase.from("misiones_config").update({...form,updated_at:new Date().toISOString()}).eq("id",editando.id);
    }
    await cargar(); setEditando(null);
    toast("✓ Misión guardada");
  };

  const toggleActiva=async(m)=>{
    await supabase.from("misiones_config").update({activa:!m.activa}).eq("id",m.id);
    await cargar();
  };

  const eliminar=async(id)=>{
    if(!window.confirm("¿Eliminar esta misión?")) return;
    await supabase.from("misiones_config").delete().eq("id",id);
    await cargar(); toast("Misión eliminada");
  };

  const abrirNueva=()=>{
    setForm({nombre:"",descripcion:"",periodo:"dia",metrica:"instalaciones",objetivo:10,xp:100,aplica_a:"todos",empresa_id:null,activa:true});
    setEditando("nueva");
  };

  const abrirEditar=(m)=>{
    setForm({nombre:m.nombre,descripcion:m.descripcion||"",periodo:m.periodo,
      metrica:m.metrica,objetivo:m.objetivo,xp:m.xp,
      aplica_a:m.aplica_a||"todos",empresa_id:m.empresa_id,activa:m.activa});
    setEditando(m);
  };

  const s=(k,v)=>setForm(f=>({...f,[k]:v}));
  const completo = form.nombre.trim() && form.objetivo>0 && form.xp>0;

  // ── FORMULARIO ──────────────────────────────────────────
  if(editando) return (
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
        <button onClick={()=>setEditando(null)}
          style={{background:`${B.orange}22`,border:`2px solid ${B.orange}`,color:B.orange,
            cursor:"pointer",padding:"10px 18px",fontSize:13,fontWeight:700,borderRadius:4}}>
          ← VOLVER
        </button>
        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,color:B.t1}}>
          {editando==="nueva"?"NUEVA MISIÓN":`EDITANDO: ${editando.nombre}`}
        </div>
      </div>

      <div style={{display:"flex",flexDirection:"column",gap:16,maxWidth:600}}>
        {/* Nombre */}
        <div>
          <FL label="Nombre de la misión" req/>
          <input className="field" value={form.nombre}
            onChange={e=>s("nombre",e.target.value)}
            placeholder="Ej: Instalar 10 terminales esta semana"/>
        </div>

        {/* Descripción */}
        <div>
          <FL label="Descripción (opcional)"/>
          <input className="field" value={form.descripcion}
            onChange={e=>s("descripcion",e.target.value)}
            placeholder="Detalle adicional de la misión"/>
        </div>

        {/* Período */}
        <div>
          <FL label="Período" req/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
            {PERIODOS.map(p=>(
              <button key={p.id} onClick={()=>s("periodo",p.id)}
                style={{padding:"14px 10px",textAlign:"center",
                  border:`2px solid ${form.periodo===p.id?B.orange:B.border}`,
                  background:form.periodo===p.id?B.orangeDim:B.deep,
                  color:form.periodo===p.id?B.orange:B.t2,
                  cursor:"pointer",borderRadius:2,transition:"all .15s"}}>
                <div style={{fontSize:24,marginBottom:4}}>{p.icono}</div>
                <div style={{fontSize:12,fontWeight:700}}>{p.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Métrica */}
        <div>
          <FL label="¿Qué se mide?" req/>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {METRICAS_MISION.map(m=>(
              <button key={m.id} onClick={()=>s("metrica",m.id)}
                style={{padding:"12px 16px",textAlign:"left",
                  border:`2px solid ${form.metrica===m.id?B.orange:B.border}`,
                  background:form.metrica===m.id?B.orangeDim:B.deep,
                  color:form.metrica===m.id?B.orange:B.t2,
                  cursor:"pointer",borderRadius:2,fontSize:13,
                  display:"flex",alignItems:"center",gap:10,transition:"all .15s"}}>
                <span style={{fontSize:16}}>{form.metrica===m.id?"◉":"○"}</span>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Objetivo y XP */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
          <div>
            <FL label="Objetivo (número)" req/>
            <input className="field" type="number" min={1}
              value={form.objetivo} onChange={e=>s("objetivo",parseInt(e.target.value)||1)}
              style={{fontSize:20,textAlign:"center",fontFamily:"'Orbitron',sans-serif",fontWeight:700,color:B.orange}}/>
            <div style={{fontSize:10,color:B.t3,marginTop:4,textAlign:"center"}}>
              {form.metrica==="sla_cumplido"?"%":"cantidad"}
            </div>
          </div>
          <div>
            <FL label="XP al completar" req/>
            <input className="field" type="number" min={10}
              value={form.xp} onChange={e=>s("xp",parseInt(e.target.value)||10)}
              style={{fontSize:20,textAlign:"center",fontFamily:"'Orbitron',sans-serif",fontWeight:700,color:B.green}}/>
            <div style={{fontSize:10,color:B.t3,marginTop:4,textAlign:"center"}}>puntos XP</div>
          </div>
        </div>

        {/* Aplica a */}
        <div>
          <FL label="¿A quién aplica?" req/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
            {[["todos","🌐 Todos los técnicos"],["empresa","🏢 Por empresa"]].map(([v,l])=>(
              <button key={v} onClick={()=>s("aplica_a",v)}
                style={{padding:"14px 12px",
                  border:`2px solid ${form.aplica_a===v?B.blue:B.border}`,
                  background:form.aplica_a===v?B.blue+"22":B.deep,
                  color:form.aplica_a===v?B.blue:B.t2,
                  cursor:"pointer",borderRadius:2,fontSize:13,fontWeight:700,
                  transition:"all .15s"}}>
                {l}
              </button>
            ))}
          </div>
          {form.aplica_a==="empresa"&&(
            <div>
              <FL label="Empresa"/>
              <select className="field" value={form.empresa_id||""}
                onChange={e=>s("empresa_id",e.target.value||null)}>
                <option value="">Seleccioná una empresa...</option>
                {EMPRESAS.map(e=>(
                  <option key={e.codigo} value={e.codigo}>{e.nombre}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Activa */}
        <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",
          background:B.card,border:`1px solid ${B.border}`}}>
          <div style={{flex:1}}>
            <div style={{fontSize:13,fontWeight:700,color:B.t1}}>Misión activa</div>
            <div style={{fontSize:11,color:B.t3}}>Los técnicos la verán en su Dashboard</div>
          </div>
          <button onClick={()=>s("activa",!form.activa)}
            style={{width:52,height:28,borderRadius:14,border:"none",cursor:"pointer",
              background:form.activa?B.green:B.t3,position:"relative",transition:"background .2s"}}>
            <div style={{position:"absolute",top:3,left:form.activa?26:3,
              width:22,height:22,borderRadius:"50%",background:"#fff",transition:"left .2s"}}/>
          </button>
        </div>

        <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
          <Bb label="CANCELAR" onClick={()=>setEditando(null)} ghost small color={B.t2}/>
          <Bb label="GUARDAR MISIÓN" onClick={guardar} disabled={!completo}/>
        </div>
      </div>
    </div>
  );

  // ── LISTA ────────────────────────────────────────────────
  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
          ◈ MISIONES CONFIGURADAS
        </div>
        <Bb label="+ NUEVA MISIÓN" onClick={abrirNueva} small/>
      </div>

      {loading?<div style={{textAlign:"center",padding:30}}><Spin/></div>:(
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {misiones.length===0&&(
            <div style={{textAlign:"center",padding:40,color:B.t3,fontSize:12}}>
              Sin misiones configuradas. Creá la primera.
            </div>
          )}
          {misiones.map(m=>{
            const periodo = PERIODOS.find(p=>p.id===m.periodo);
            const metrica = METRICAS_MISION.find(mt=>mt.id===m.metrica);
            return (
              <div key={m.id} style={{background:B.card,
                border:`1px solid ${m.activa?B.orange+"44":B.border}`,
                borderLeft:`3px solid ${m.activa?B.orange:B.t3}`,
                padding:"14px 16px"}}>
                <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
                  <span style={{fontSize:24,flexShrink:0}}>{periodo?.icono||"🎯"}</span>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <div style={{fontSize:13,fontWeight:700,color:B.t1}}>{m.nombre}</div>
                      <Tg label={m.activa?"ACTIVA":"INACTIVA"} color={m.activa?B.green:B.t3}/>
                    </div>
                    {m.descripcion&&<div style={{fontSize:11,color:B.t3,marginBottom:6}}>{m.descripcion}</div>}
                    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                      <Tg label={periodo?.label||m.periodo} color={B.blue}/>
                      <Tg label={metrica?.label||m.metrica} color={B.purple}/>
                      <Tg label={`Meta: ${m.objetivo}`} color={B.orange}/>
                      <Tg label={`+${m.xp} XP`} color={B.green}/>
                      <Tg label={m.aplica_a==="todos"?"🌐 Todos":m.empresa_id||"empresa"} color={B.t2}/>
                    </div>
                  </div>
                  <div style={{display:"flex",gap:6,flexShrink:0}}>
                    <button onClick={()=>toggleActiva(m)}
                      style={{background:"none",border:`1px solid ${B.border}`,
                        color:B.t2,cursor:"pointer",padding:"4px 10px",fontSize:10}}>
                      {m.activa?"DESACTIVAR":"ACTIVAR"}
                    </button>
                    <Bb label="✎" onClick={()=>abrirEditar(m)} ghost small color={B.blue}/>
                    <Bb label="✗" onClick={()=>eliminar(m.id)} ghost small color={B.red}/>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const GestorEncuestas = ({ user, toast }) => {
  const [encuestas, setEncuestas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(null); // null | "nueva" | encuesta
  const [form, setForm] = useState({ nombre: "", descripcion: "", preguntas: [] });

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    const { data } = await supabase.from("encuestas_config").select("*").order("created_at");
    setEncuestas(data || []); setLoading(false);
  };

  const guardar = async () => {
    if (editando === "nueva") {
      await supabase.from("encuestas_config").insert({ ...form, created_at: new Date().toISOString() });
    } else {
      await supabase.from("encuestas_config").update({ ...form, updated_at: new Date().toISOString() }).eq("id", editando.id);
    }
    await cargar();
    setEditando(null);
    toast("✓ Encuesta guardada");
  };

  const toggleActiva = async (enc) => {
    await supabase.from("encuestas_config").update({ activa: !enc.activa }).eq("id", enc.id);
    await cargar();
  };

  const eliminar = async (id) => {
    if (!window.confirm("¿Eliminár esta encuesta?")) return;
    await supabase.from("encuestas_config").delete().eq("id", id);
    await cargar();
    toast("Encuesta eliminada");
  };

  const agregarPregunta = () => {
    setForm(f => ({ ...f, preguntas: [...f.preguntas, {
      id: `p${Date.now()}`, pregunta: "", tipo: "opcion_multiple",
      opciones: ["Excelente","Bueno","Regular","Malo"], obligatoria: true
    }]}));
  };

  const editarPregunta = (idx, campo, valor) => {
    setForm(f => {
      const ps = [...f.preguntas];
      ps[idx] = { ...ps[idx], [campo]: valor };
      return { ...f, preguntas: ps };
    });
  };

  const editarOpcion = (pidx, oidx, valor) => {
    setForm(f => {
      const ps = [...f.preguntas];
      const opts = [...(ps[pidx].opciones || [])];
      opts[oidx] = valor;
      ps[pidx] = { ...ps[pidx], opciones: opts };
      return { ...f, preguntas: ps };
    });
  };

  const quitarPregunta = (idx) => {
    setForm(f => ({ ...f, preguntas: f.preguntas.filter((_, i) => i !== idx) }));
  };

  const abrirNueva = () => {
    setForm({ nombre: "", descripcion: "", preguntas: [] });
    setEditando("nueva");
  };

  const abrirEditar = (enc) => {
    setForm({ nombre: enc.nombre, descripcion: enc.descripcion || "", preguntas: enc.preguntas || [] });
    setEditando(enc);
  };

  if (editando) return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <button onClick={() => setEditando(null)}
          style={{ background: "none", border: `1px solid ${B.border}`, color: B.t2, cursor: "pointer", padding: "6px 12px", fontSize: 11 }}>
          ← VOLVER
        </button>
        <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 14, fontWeight: 900, color: B.t1 }}>
          {editando === "nueva" ? "NUEVA ENCUESTA" : `EDITANDO: ${editando.nombre}`}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 700 }}>
        <div><FL label="Nombre de la encuesta" req/>
          <input className="field" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej: Satisfacción General"/></div>
        <div><FL label="Descripción (opcional)"/>
          <input className="field" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Descripción breve de la encuesta"/></div>

        <div style={{ fontSize: 10, color: B.orange, fontWeight: 700, letterSpacing: ".1em", marginTop: 8 }}>◈ PREGUNTAS</div>

        {form.preguntas.map((p, pidx) => (
          <div key={p.id} style={{ background: B.card, border: `1px solid ${B.border}`, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 11, color: B.orange, fontWeight: 700 }}>Pregunta {pidx + 1}</span>
              <button onClick={() => quitarPregunta(pidx)}
                style={{ background: "none", border: "none", color: B.red, cursor: "pointer", fontSize: 16 }}>×</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input className="field" value={p.pregunta}
                onChange={e => editarPregunta(pidx, "pregunta", e.target.value)}
                placeholder="Escribí la pregunta..."/>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <FL label="Tipo"/>
                  <select className="field" value={p.tipo}
                    onChange={e => editarPregunta(pidx, "tipo", e.target.value)}>
                    <option value="opcion_multiple">Opción múltiple</option>
                    <option value="texto_libre">Texto libre</option>
                  </select>
                </div>
                <div style={{ flex: 1, display: "flex", alignItems: "flex-end", paddingBottom: 2 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, color: B.t2 }}>
                    <input type="checkbox" checked={p.obligatoria}
                      onChange={e => editarPregunta(pidx, "obligatoria", e.target.checked)}
                      style={{ width: 14, height: 14, accentColor: B.orange }}/>
                    Obligatoria
                  </label>
                </div>
              </div>
              {p.tipo === "opcion_multiple" && (
                <div>
                  <FL label="Opciones"/>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {(p.opciones || []).map((opt, oidx) => (
                      <div key={oidx} style={{ display: "flex", gap: 8 }}>
                        <input className="field" value={opt}
                          onChange={e => editarOpcion(pidx, oidx, e.target.value)}
                          placeholder={`Opción ${oidx + 1}`} style={{ flex: 1 }}/>
                        <button onClick={() => {
                          const opts = p.opciones.filter((_, i) => i !== oidx);
                          editarPregunta(pidx, "opciones", opts);
                        }} style={{ background: "none", border: "none", color: B.red, cursor: "pointer", fontSize: 16 }}>×</button>
                      </div>
                    ))}
                    <Bb label="+ AGREGAR OPCIÓN" onClick={() => editarPregunta(pidx, "opciones", [...(p.opciones || []), ""])}
                      ghost small color={B.blue}/>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        <Bb label="+ AGREGAR PREGUNTA" onClick={agregarPregunta} ghost color={B.orange}/>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <Bb label="CANCELAR" onClick={() => setEditando(null)} ghost small color={B.t2}/>
          <Bb label="GUARDAR ENCUESTA" onClick={guardar} disabled={!form.nombre.trim() || form.preguntas.length === 0}/>
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 10, color: B.orange, fontWeight: 700, letterSpacing: ".1em" }}>◈ ENCUESTAS CONFIGURADAS</div>
        <Bb label="+ NUEVA ENCUESTA" onClick={abrirNueva} small/>
      </div>
      {loading ? <Spin/> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {encuestas.map(enc => (
            <div key={enc.id} style={{ background: B.card, border: `1px solid ${enc.activa ? B.green + "44" : B.border}`,
              borderLeft: `3px solid ${enc.activa ? B.green : B.t3}`, padding: "12px 16px",
              display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: B.t1 }}>{enc.nombre}</div>
                <div style={{ fontSize: 10, color: B.t3, marginTop: 2 }}>
                  {enc.preguntas?.length || 0} preguntas · {enc.descripcion || "Sin descripción"}
                </div>
              </div>
              <Tg label={enc.activa ? "ACTIVA" : "INACTIVA"} color={enc.activa ? B.green : B.t3}/>
              <button onClick={() => toggleActiva(enc)}
                style={{ background: "none", border: `1px solid ${B.border}`, color: B.t2,
                  cursor: "pointer", padding: "4px 10px", fontSize: 10 }}>
                {enc.activa ? "DESACTIVAR" : "ACTIVAR"}
              </button>
              <Bb label="✎ EDITAR" onClick={() => abrirEditar(enc)} ghost small color={B.blue}/>
              <Bb label="✗" onClick={() => eliminar(enc.id)} ghost small color={B.red}/>
            </div>
          ))}
          {encuestas.length === 0 && (
            <div style={{ textAlign: "center", padding: 30, color: B.t3 }}>
              Sin encuestas configuradas. Creá la primera.
            </div>
          )}
        </div>
      )}
    </div>
  );
};


const ESTADOS_FLUJO = ["PENDIENTE","ASIGNADO","EN_PROCESO","PAUSADO","FINALIZADO","CANCELADO","RECOORDINADO"];
const EST_COLOR={
  PENDIENTE:B=>B.orange, ASIGNADO:B=>B.blue, EN_PROCESO:B=>B.yellow,
  PAUSADO:B=>B.purple, FINALIZADO:B=>B.green, CANCELADO:B=>B.red, RECOORDINADO:B=>B.teal
};

const CasoDetalle=({caso:casoInit,user,onBack,toast,perfil,onUpdate})=>{
  const [caso,setCaso]        = useState(casoInit);
  const [loading,setLoading]  = useState(false);
  const [confirmando,setConf] = useState(false);
  const [nota,setNota]        = useState("");
  const [showInstr,setShowInstr]   = useState(false);
  const [showCierre,setShowCierre] = useState(false);
  const [encuestaActiva,setEncuestaActiva] = useState(null);
  const [encuestasDelCaso,setEncuestasDelCaso] = useState([]);
  const [showPausar,setShowPausar]     = useState(false);
  const [showCancelar,setShowCancelar] = useState(false);
  const [showFinalizar,setShowFinalizar] = useState(false);
  const [showNPSPrompt, setShowNPSPrompt] = useState(false);
  const [npsGuardando, setNpsGuardando] = useState(false);
  const [showRecoord,setShowRecoord]   = useState(false);
  const [showEditar,setShowEditar]     = useState(false);
  const [pantallaInstr,setPantallaInstr] = useState(false);

  // Tiempo guardado en DB — sin contador en vivo por ahora
  const tiempoSegundos = caso.tiempo_total_seg || 0;

  const fmtTiempo=(s)=>{
    const h=Math.floor(s/3600); const m=Math.floor((s%3600)/60); const sg=s%60;
    return `${h>0?h+"h ":""}${m}min ${sg}seg`;
  };

  const tp  = TIPOS_PROCESO.find(t=>t.codigo===caso.tipo_proceso);
  const emp = EMPRESAS.find(e=>e.codigo===caso.empresa_id);
  const vencido = caso.sla_deadline&&new Date(caso.sla_deadline)<new Date();
  const pct = caso.sla_deadline?Math.max(0,Math.min(100,100-(Date.now()-new Date(caso.created_at))/(new Date(caso.sla_deadline)-new Date(caso.created_at))*100)):100;
  const esRolTecnico = perfil?.rol==="TECNICO";
  const esRolSuperior = !esRolTecnico;
  const esServicioTecnico = ["SERVICIO_TECNICO","SOPORTE"].includes((caso.tipo_proceso||"").toUpperCase());
  const tieneInstr = !!(caso.instrucciones_especiales?.texto||caso.instrucciones_especiales?.adjuntos?.length);
  const yaConfirmado = !!caso.instrucciones_especiales?.confirmado_por;
  const estadoColor=EST_COLOR[caso.estado]?.(B)||B.t3;

  useEffect(()=>{
    supabase.from("casos_encuestas").select("*, encuesta:encuesta_id(*)")
      .eq("caso_id",caso.id).then(({data})=>setEncuestasDelCaso(data||[]));
  },[caso.id]);


  const autoStartRef = useRef(false);
  useEffect(()=>{
    if(autoStartRef.current) return;
    autoStartRef.current = true;
    if(!esRolTecnico) return;
    // Mostrar instrucciones si no fueron confirmadas
    if(tieneInstr && !yaConfirmado){
      setPantallaInstr(true);
      return;
    }
    // Solo auto-iniciar si está ASIGNADO y no tiene tecnico_inicio_at
    // tecnico_inicio_at es el flag persistido en DB — si existe, ya fue iniciado antes
    if(caso.estado==="ASIGNADO" && !caso.tecnico_inicio_at){
      (async()=>{
        const ts = new Date().toISOString();
        const {error} = await supabase.from("casos").update({
          estado:"EN_PROCESO",
          tecnico_inicio_at: ts,
          updated_at: ts,
        }).eq("id",caso.id);
        if(!error){
          const casActualizado={...caso,estado:"EN_PROCESO",tecnico_inicio_at:ts};
          setCaso(casActualizado);
          if(onUpdate) onUpdate(casActualizado);
        }
      })();
    }
  },[]);


  const addHistorial=async(tipo,texto)=>{
    const entrada={id:Date.now(),tipo,texto,usuario:user.email,ts:new Date().toISOString()};
    const nuevo=[...(caso.historial||[]),entrada];
    await supabase.from("casos").update({historial:nuevo}).eq("id",caso.id);
    setCaso(c=>({...c,historial:nuevo})); return nuevo;
  };

  const actualizarCaso=async(updates,msgHistorial,tipoHistorial="ESTADO")=>{
    setLoading(true);
    const h=[...(caso.historial||[]),{id:Date.now(),tipo:tipoHistorial,texto:msgHistorial,usuario:user.email,ts:new Date().toISOString()}];
    const payload={...updates,historial:h,updated_at:new Date().toISOString()};
    const {error} = await supabase.from("casos").update(payload).eq("id",caso.id);
    if(error){
      toast("Error al guardar: "+error.message);
      setLoading(false);
      return null;
    }
    const casActualizado={...caso,...payload};
    setCaso(casActualizado);
    if(onUpdate) onUpdate(casActualizado);
    setLoading(false);
    return casActualizado;
  };

  const cambiarEstadoDirecto=async(nuevoEstado,msg)=>{
    const ts = new Date().toISOString();
    const extras = {};
    if(nuevoEstado === "EN_PROCESO"){
      // Guardar cuándo inició para calcular tiempo real al re-entrar
      extras.tecnico_inicio_at = ts;
    } else {
      // Al pausar/cancelar/finalizar: acumular tiempo y limpiar inicio_at
      extras.tiempo_total_seg = tiempoSegundos;
      extras.tecnico_inicio_at = null;
    }
    await actualizarCaso({estado:nuevoEstado,...extras},msg);
    toast(`Estado: ${nuevoEstado}`);
  };

  const confirmarInstrucciones=async()=>{
    if(confirmando) return; setConf(true);
    const instrActualizadas={...caso.instrucciones_especiales,confirmado_por:user.email,confirmado_ts:new Date().toISOString()};
    await supabase.from("casos").update({instrucciones_especiales:instrActualizadas}).eq("id",caso.id);
    await addHistorial("INSTRUCCIONES","✓ Técnico confirmó lectura de instrucciones especiales");
    const casActualizado={...caso,instrucciones_especiales:instrActualizadas};
    setCaso(casActualizado); if(onUpdate) onUpdate(casActualizado);
    toast("✓ Instrucciones confirmadas"); setConf(false);
    setPantallaInstr(false); // cerrar pantalla completa
    if(["ASIGNADO"].includes(caso.estado)){
      await cambiarEstadoDirecto("EN_PROCESO","Técnico inició la atención del caso");
    }
  };

  const guardarInstrucciones=async(payload)=>{
    setLoading(true);
    const accion=caso.instrucciones_especiales?.texto?"INSTRUCCIONES EDITADAS":"INSTRUCCIONES CARGADAS";
    await supabase.from("casos").update({instrucciones_especiales:payload}).eq("id",caso.id);
    await addHistorial("INSTRUCCIONES",accion+" por "+user.email);
    setCaso(c=>({...c,instrucciones_especiales:payload})); toast("✓ Instrucciones guardadas"); setLoading(false);
  };

  const pausar=async(motivo)=>{
    await actualizarCaso({
      estado:"PAUSADO",
      tiempo_total_seg:tiempoSegundos,
      tecnico_inicio_at:null,
    },`PAUSADO — Motivo: ${motivo}`,"PAUSA");
    toast("Caso pausado");
  };
  const reanudar=async()=>{
    const ts=new Date().toISOString();
    await actualizarCaso({
      estado:"EN_PROCESO",
      tecnico_inicio_at:ts,
    },"Caso reanudado");
    toast("Caso reanudado");
  };
  const cancelar=async(motivo)=>{
    await actualizarCaso({
      estado:"CANCELADO",
      tiempo_total_seg:tiempoSegundos,
      tecnico_inicio_at:null,
    },`CANCELADO — Motivo: ${motivo}`,"CANCELACION");
    toast("Caso cancelado");
  };

  const finalizar=async(resolvio)=>{
    if(resolvio && esServicioTecnico && !caso.cierre_completado){
      setShowFinalizar(false); setShowCierre(true); return;
    }
    await actualizarCaso(
      {estado:"FINALIZADO",tiempo_total_seg:tiempoSegundos,resolvio:resolvio===true},
      `FINALIZADO — ${resolvio?"Problema resuelto":"No resuelto"}`,
      "FINALIZACION"
    );
    toast(resolvio?"✓ Caso finalizado — problema resuelto":"Caso finalizado — no resuelto");
    const pendientes=encuestasDelCaso.filter(e=>!e.completada);
    if(pendientes.length>0) setEncuestaActiva(pendientes[0]);
  };

  const guardarCierre=async(formCierre)=>{
    setLoading(true);
    const updates={
      cierre_descripcion_problema:formCierre.descripcion_problema,
      cierre_como_resolvio:formCierre.como_resolvio,
      cierre_modelo_terminal:formCierre.modelo_terminal,
      cierre_serie_terminal:formCierre.serie_terminal,
      cierre_requirio_n2:formCierre.requirio_n2,
      cierre_completado:true, cierre_at:new Date().toISOString(),
      estado:"FINALIZADO", resolvio:true, tiempo_total_seg:tiempoSegundos,
    };
    const h=[...(caso.historial||[]),{id:Date.now(),tipo:"CIERRE",
      texto:`Caso resuelto · Modelo: ${formCierre.modelo_terminal} · N2: ${formCierre.requirio_n2?"Sí":"No"}`,
      usuario:user.email,ts:new Date().toISOString()}];
    await supabase.from("casos").update({...updates,historial:h}).eq("id",caso.id);
    const casActualizado={...caso,...updates,historial:h};
    setCaso(casActualizado); if(onUpdate) onUpdate(casActualizado);
    setShowCierre(false); toast("✓ Caso finalizado correctamente");
    const pendientes=encuestasDelCaso.filter(e=>!e.completada);
    if(pendientes.length>0) setEncuestaActiva(pendientes[0]);
    setLoading(false);
  };

  const recoordinar=async({nuevaFecha,nuevaFranja,motivo})=>{
    await actualizarCaso({
      estado:"ASIGNADO", franja_horaria:nuevaFranja, rango_horario:nuevaFranja,
      fecha_recoordinacion:nuevaFecha, tiempo_total_seg:tiempoSegundos,
    },`RECOORDINADO — Nueva fecha: ${nuevaFecha} · Franja: ${nuevaFranja} · Motivo: ${motivo}`,"RECOORDINACION");
    toast("✓ Caso recoordinado");
  };

  const agregarNota=async()=>{
    if(!nota.trim()) return; setLoading(true);
    await addHistorial("NOTA",nota.trim()); setNota(""); setLoading(false); toast("Nota registrada");
  };

  const guardarEncuestaConfig=async(encuestaId,respuestas)=>{
    await supabase.from("casos_encuestas").update({completada:true,respuestas,completada_at:new Date().toISOString()})
      .eq("caso_id",caso.id).eq("encuesta_id",encuestaId);
    await addHistorial("ENCUESTA","Encuesta completada por el técnico");
    setEncuestasDelCaso(prev=>prev.map(e=>e.encuesta_id===encuestaId?{...e,completada:true}:e));
    const pendientes=encuestasDelCaso.filter(e=>!e.completada&&e.encuesta_id!==encuestaId);
    setEncuestaActiva(pendientes.length>0?pendientes[0]:null);
    toast("+20 XP · Encuesta completada ✓");
  };

  const historial=caso.historial||[];
  const HIST_ICON={ESTADO:"⚡",NOTA:"📝",ENCUESTA:"📊",CREACION:"🆕",SISTEMA:"🔧",
    INSTRUCCIONES:"⚠",CIERRE:"✅",ASIGNACION:"👤",PAUSA:"⏸",CANCELACION:"✗",FINALIZACION:"🏁",RECOORDINACION:"📅"};
  const HIST_COL={ESTADO:B=>B.orange,NOTA:B=>B.blue,ENCUESTA:B=>B.green,CREACION:B=>B.purple,
    INSTRUCCIONES:B=>B.orange,CIERRE:B=>B.green,ASIGNACION:B=>B.blue,
    PAUSA:B=>B.purple,CANCELACION:B=>B.red,FINALIZACION:B=>B.green,RECOORDINACION:B=>B.teal};

  // ── PANTALLA COMPLETA DE INSTRUCCIONES ──
  if(pantallaInstr && tieneInstr && !yaConfirmado){
    return <PantallaInstrucciones caso={caso} onConfirmar={confirmarInstrucciones} confirmando={confirmando}/>;
  }

  return(
    <div style={{padding:"0 0 40px"}}>
      {showInstr&&<ModalInstrucciones caso={caso} user={user} onClose={()=>setShowInstr(false)} onSave={guardarInstrucciones}/>}
      {showEditar&&<OverlayEditarCaso caso={caso} user={user} perfil={perfil}
        onVolver={()=>setShowEditar(false)}
        onGuardar={async(updates)=>{
          const{error}=await supabase.from("casos").update({...updates,updated_at:new Date().toISOString()}).eq("id",caso.id);
          if(error){toast("Error: "+error.message);return;}
          const casActualizado={...caso,...updates};
          setCaso(casActualizado); if(onUpdate) onUpdate(casActualizado);
          setShowEditar(false); toast("✓ Caso actualizado");
        }}
      />}
      {showCierre&&<ModalCierre caso={caso} user={user} onClose={()=>setShowCierre(false)} onGuardar={guardarCierre}/>}
      {showFinalizar&&<OverlayFinalizar caso={caso} user={user} onVolver={()=>setShowFinalizar(false)} onGuardar={async(updates, extras)=>{
        const h=[...(caso.historial||[]),{id:Date.now(),tipo:"FINALIZACION",
          texto:`FINALIZADO — ${updates.resolvio?"Resuelto":"No resuelto"}${updates.cierre_modelo_terminal?` · Modelo: ${updates.cierre_modelo_terminal}`:""}${updates.cierre_serie_terminal?` · Serie: ${updates.cierre_serie_terminal}`:""}`,
          usuario:user.email,ts:new Date().toISOString()}];
        const payload={...updates,tiempo_total_seg:tiempoSegundos,historial:h,updated_at:new Date().toISOString()};
        const{error}=await supabase.from("casos").update(payload).eq("id",caso.id);
        if(error){ toast("Error: "+error.message); return; }
        // Generar caso ST si VTP requiere seguimiento
        if(extras?.generarST){
          await supabase.from("casos").insert({
            tipo_proceso:"SERVICIO_TECNICO",
            empresa_id:caso.empresa_id,
            tecnico_id:caso.tecnico_id,
            razon_social:caso.razon_social,
            rut:caso.rut,
            direccion:caso.direccion,
            localidad:caso.localidad,
            departamento:caso.departamento,
            telefono:caso.telefono,
            rubro:caso.rubro,
            numero_serie:caso.numero_serie,
            prioridad:caso.prioridad||"MEDIA",
            estado:"ASIGNADO",
            fecha_visita:extras.fechaSeguimiento,
            descripcion:`Seguimiento generado desde Visita Técnica Proactiva #${caso.numero||caso.id}`,
            creado_por:user.id,
            sla_horas:4,
            sla_deadline:new Date(extras.fechaSeguimiento+"T23:59:59").toISOString(),
            historial:[{id:Date.now(),tipo:"CREACION",
              texto:`Caso ST generado automáticamente desde VTP #${caso.numero||caso.id}`,
              usuario:user.email,ts:new Date().toISOString()}],
            created_at:new Date().toISOString(),
          });
          toast("✓ Caso ST generado para el "+new Date(extras.fechaSeguimiento+"T12:00:00").toLocaleDateString("es-UY"));
        }
        const casActualizado={...caso,...payload};
        if(onUpdate) onUpdate(casActualizado);
        toast("✓ Caso finalizado");
        // Sorteo NPS — solo si resolvió exitosamente
        if(updates.resolvio===true && await entraAlSorteoNPS()){
          setShowNPSPrompt(true);
        } else {
          onBack();
        }
      }}/>}
      {encuestaActiva&&<ModalEncuestaConfig encuesta={encuestaActiva.encuesta} caso={caso} user={user} onClose={()=>setEncuestaActiva(null)} onSave={guardarEncuestaConfig}/>}
      {showNPSPrompt&&(
        <div style={{position:"fixed",inset:0,background:"#000D",zIndex:2000,
          display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
          <div style={{background:B.panel,border:`1px solid ${B.border}`,borderTop:`3px solid ${B.teal}`,
            maxWidth:400,width:"100%",padding:28}}>
            <div style={{fontSize:32,textAlign:"center",marginBottom:10}}>⭐</div>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:15,fontWeight:900,
              textAlign:"center",marginBottom:8}}>ENCUESTA DE SATISFACCIÓN</div>
            <div style={{fontSize:12,color:B.t2,textAlign:"center",lineHeight:1.6,marginBottom:20}}>
              Este caso fue seleccionado para encuesta al cliente.<br/>
              Ingresá el celular de quien te atendió para enviarle una breve consulta por WhatsApp.
            </div>
            <input className="field" type="tel" id="nps-telefono-input"
              placeholder="Ej: 099 123 456" style={{fontSize:16,marginBottom:16,textAlign:"center"}}/>
            <Bb label="ENVIAR ENCUESTA" full color={B.teal} saving={npsGuardando} onClick={async()=>{
              const tel = document.getElementById("nps-telefono-input")?.value?.trim();
              if(!tel){ toast("Ingresá un número de celular"); return; }
              setNpsGuardando(true);
              try{
                const res = await fetch(`${ANALYTICS_API_URL}/encuestas-nps/enviar`,{
                  method:"POST",
                  headers:{"Content-Type":"application/json",Authorization:`Bearer ${ANALYTICS_API_SECRET}`},
                  body:JSON.stringify({caso_id:String(caso.id),tecnico_id:user.id,telefono:tel}),
                });
                if(res.ok){ toast("✓ Encuesta enviada por WhatsApp"); }
                else{
                  const err = await res.json().catch(()=>({}));
                  toast(err.detail||"No se pudo enviar la encuesta");
                }
              }catch{
                toast("No se pudo enviar la encuesta — revisá la conexión");
              }
              setNpsGuardando(false);
              setShowNPSPrompt(false);
              onBack();
            }}/>
            <button onClick={()=>{setShowNPSPrompt(false);onBack();}}
              style={{background:"none",border:"none",color:B.t3,fontSize:12,
                width:"100%",textAlign:"center",marginTop:12,cursor:"pointer",padding:8}}>
              Omitir esta vez
            </button>
          </div>
        </div>
      )}
      {showPausar&&<OverlayPausar caso={caso} onVolver={()=>setShowPausar(false)} onGuardar={async(txt)=>{await pausar(txt);setShowPausar(false);onBack();}}/>}
      {showCancelar&&<OverlayCancelar caso={caso} onVolver={()=>setShowCancelar(false)} onGuardar={async(txt)=>{await cancelar(txt);setShowCancelar(false);onBack();}}/>}
      {showRecoord&&<OverlayRecoordinar caso={caso} onVolver={()=>setShowRecoord(false)} onGuardar={async(data)=>{await recoordinar(data);setShowRecoord(false);onBack();}}/>}

      {/* Instrucciones confirmadas — badge en cabezal */}
      <BloqueInstrucciones instrucciones={caso.instrucciones_especiales} onConfirmar={confirmarInstrucciones} yaConfirmado={yaConfirmado} esRolTecnico={false}/>

      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20,flexWrap:"wrap"}}>
        <button onClick={onBack} style={{background:"none",border:`1px solid ${B.border}`,color:B.t2,cursor:"pointer",padding:"6px 12px",fontSize:11,fontFamily:"'Orbitron',sans-serif"}}>← VOLVER</button>
        <div style={{flex:1}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <span style={{fontFamily:"'Orbitron',sans-serif",fontWeight:900,fontSize:18,color:B.t1}}>#{caso.numero||caso.id_externo}</span>
            <Tg label={caso.tipo_proceso} color={tp?.color||B.orange}/>
            {caso.tier&&<Tg label={caso.tier} color={{VIP:B.amber,T1a:B.orange,T1b:B.blue,T2:B.green}[caso.tier]||B.t2}/>}
            <Tg label={caso.estado} color={estadoColor}/>
            {cuentaRegresiva(caso)&&<span style={{fontSize:12,color:B.teal,fontWeight:700}}>{cuentaRegresiva(caso)}</span>}
            {caso.es_incidente&&<Tg label={`INC ${caso.incidente_id||""}`} color={B.red}/>}
            {tieneInstr&&yaConfirmado&&<Tg label="⚠ INSTRUCCIONES LEÍDAS" color={B.green}/>}
          </div>
        </div>
      </div>

      {/* Acciones */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>◈ ACCIONES</div>
        <div style={{display:"flex",gap:9,flexWrap:"wrap"}}>
          {caso.estado==="PAUSADO"&&<Bb label="▶ REANUDAR" onClick={reanudar} color={B.blue}/>}
          {caso.estado==="EN_PROCESO"&&<Bb label="⏸ PAUSAR" onClick={()=>setShowPausar(true)} color={B.purple} ghost/>}
          {["EN_PROCESO","PAUSADO"].includes(caso.estado)&&<Bb label="🏁 FINALIZAR" onClick={()=>setShowFinalizar(true)} color={B.green}/>}
          {["EN_PROCESO","PAUSADO","ASIGNADO"].includes(caso.estado)&&<Bb label="📅 RECOORDINAR" onClick={()=>setShowRecoord(true)} color={B.teal} ghost/>}
          {["EN_PROCESO","PAUSADO","ASIGNADO"].includes(caso.estado)&&<Bb label="✗ CANCELAR" onClick={()=>setShowCancelar(true)} color={B.red} ghost/>}
          {esRolSuperior&&["DIRECTOR","REGIONAL"].includes(perfil?.rol)&&(
            <Bb label="✎ EDITAR CASO" onClick={()=>setShowEditar(true)} ghost small color={B.blue}/>
          )}
          {esRolSuperior&&<Bb label={tieneInstr?"✎ INSTRUCCIONES":"+ INSTRUCCIONES"} onClick={()=>setShowInstr(true)} ghost small color={B.orange}/>}
        </div>
        {caso.estado==="EN_PROCESO"&&(
          <div style={{marginTop:12,display:"flex",gap:8}}>
            <input className="field" style={{flex:1}} placeholder="Agregar nota al historial..."
              value={nota} onChange={e=>setNota(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&agregarNota()}/>
            <Bb label="NOTA" onClick={agregarNota} disabled={!nota.trim()||loading} small ghost/>
          </div>
        )}
      </div>

      {/* Datos */}
      {/* DATOS DEL CLIENTE */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:12}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>◈ DATOS DEL CLIENTE</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {[["Terminal",caso.numero_serie],["RUT",caso.rut],["Razón Social",caso.razon_social],["Rubro",caso.rubro]].map(([l,v])=>v&&(
            <div key={l} style={{display:"flex",gap:8}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90,paddingTop:2}}>{l}</div>
              <div style={{fontSize:13,color:B.t1,flex:1}}>{v}</div>
            </div>
          ))}
          {caso.tier&&(
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90}}>TIER</div>
              <Tg label={caso.tier} color={({VIP:B.amber,T1a:B.orange,T1b:B.blue,T2:B.green})[caso.tier]||B.t2}/>
            </div>
          )}
          {caso.prioridad&&(
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90}}>PRIORIDAD</div>
              <Tg label={caso.prioridad} color={PC[caso.prioridad]||B.t2}/>
            </div>
          )}
          {caso.telefono&&(
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90}}>TELÉFONO</div>
              <div style={{display:"flex",alignItems:"center",gap:8,flex:1,flexWrap:"wrap"}}>
                <span style={{fontSize:13,color:B.t1}}>{caso.telefono}</span>
                <button onClick={()=>{
                  const num=(caso.telefono||"").replace(/\D/g,"");
                  const numUY=num.startsWith("598")?num:"598"+num;
                  window.open(`https://wa.me/${numUY}`,"_blank");
                }} style={{background:"#001a00",border:"1px solid #25D36644",
                  color:"#25D366",cursor:"pointer",padding:"4px 12px",
                  fontSize:12,fontWeight:700,borderRadius:2,
                  display:"flex",alignItems:"center",gap:6}}>
                  💬 WhatsApp
                </button>
              </div>
            </div>
          )}
          {/* Problema aparente u Observaciones */}
          {(()=>{
            const esST=["SERVICIO_TECNICO","SOPORTE"].includes((caso.tipo_proceso||"").toUpperCase());
            const label=esST?"PROBLEMA APARENTE":"OBSERVACIONES";
            const texto=esST?caso.descripcion:caso.observaciones;
            if(!texto) return null;
            return(
              <div style={{marginTop:4}}>
                <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".06em",marginBottom:6}}>
                  {esST?"🔍":"📋"} {label}
                </div>
                <div style={{fontSize:14,color:"#CC8800",lineHeight:1.7,
                  padding:"10px 14px",background:"#1a1000",
                  border:"1px solid #CC880033",borderRadius:2}}>
                  {texto}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* DATOS OPERATIVOS */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>◈ DATOS OPERATIVOS</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {[["Empresa",emp?.nombre||caso.empresa_id],["Departamento",caso.departamento],["Localidad",caso.localidad],["Dirección",caso.direccion]].map(([l,v])=>v&&(
            <div key={l} style={{display:"flex",gap:8}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90,paddingTop:2}}>{l}</div>
              <div style={{fontSize:13,color:B.t1,flex:1}}>{v}</div>
            </div>
          ))}
          {(caso.franja_horaria||caso.rango_horario)&&(
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em",minWidth:90}}>FRANJA HORARIA</div>
              <span style={{fontSize:13,color:"#CC7700",fontWeight:600}}>{caso.franja_horaria||caso.rango_horario}</span>
            </div>
          )}
          {caso.sla_deadline&&(
            <div>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                <span style={{fontSize:10,color:B.t3,fontWeight:600,letterSpacing:".06em"}}>SLA</span>
                <span style={{fontSize:11,color:vencido?B.red:B.green,fontWeight:700}}>{vencido?"⚠ VENCIDO":"✓ EN TIEMPO"}</span>
              </div>
              <div style={{height:6,background:B.deep,borderRadius:3}}>
                <div style={{height:6,width:`${pct}%`,background:vencido?B.red:pct<30?B.orange:B.green,borderRadius:3}}/>
              </div>
            </div>
          )}
          {/* Botón Google Maps */}
          {caso.direccion&&(
            <button onClick={()=>{
              const dir=encodeURIComponent(`${caso.direccion}${caso.localidad?", "+caso.localidad:""}${caso.departamento?", "+caso.departamento:""}, Uruguay`);
              window.open(`https://www.google.com/maps/search/?api=1&query=${dir}`,"_blank");
            }} style={{marginTop:4,width:"100%",padding:"14px 0",
              background:"#001a33",border:"1px solid #4285F444",
              color:"#4285F4",cursor:"pointer",fontSize:15,fontWeight:700,
              borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
              <span style={{fontSize:24}}>📍</span> VER EN GOOGLE MAPS
            </button>
          )}
        </div>
      </div>

      {/* Cierre técnico */}
      {/* Cierre técnico */}
      {caso.cierre_completado&&(
        <div style={{background:`${B.green}11`,border:`1px solid ${B.green}33`,borderLeft:`3px solid ${B.green}`,padding:"12px 16px",marginBottom:16}}>
          <div style={{fontSize:10,color:B.green,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>✅ CIERRE TÉCNICO</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[["Problema",caso.cierre_descripcion_problema],["Solución",caso.cierre_como_resolvio],["Modelo",caso.cierre_modelo_terminal],["Serie",caso.cierre_serie_terminal],["Soporte N2",caso.cierre_requirio_n2?"✓ SÍ":"✗ NO"]].map(([l,v])=>v&&(
              <div key={l}><div style={{fontSize:9,color:B.t3,fontWeight:600}}>{l}</div>
              <div style={{fontSize:12,color:l==="Soporte N2"&&caso.cierre_requirio_n2?B.red:B.t1,fontWeight:l==="Soporte N2"?700:400,marginTop:2}}>{v}</div></div>
            ))}
          </div>
        </div>
      )}

      {/* Encuestas */}
      {encuestasDelCaso.length>0&&(
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 16px",marginBottom:16}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>📋 ENCUESTAS</div>
          {encuestasDelCaso.map(e=>(
            <div key={e.id} style={{display:"flex",alignItems:"center",gap:10,padding:"6px 0",borderBottom:`1px solid ${B.border}22`}}>
              <Tg label={e.completada?"✓ COMPLETADA":"PENDIENTE"} color={e.completada?B.green:B.orange}/>
              <span style={{fontSize:12,flex:1}}>{e.encuesta?.nombre||"Encuesta"}</span>
              {!e.completada&&esRolTecnico&&caso.estado==="FINALIZADO"&&(
                <Bb label="COMPLETAR" onClick={()=>setEncuestaActiva(e)} small ghost color={B.orange}/>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Historial */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>◈ HISTORIAL ({historial.length})</div>
        {historial.length===0&&<div style={{color:B.t3,fontSize:12,textAlign:"center",padding:20}}>Sin entradas</div>}
        <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:320,overflowY:"auto"}}>
          {[...historial].reverse().map(h=>(
            <div key={h.id} style={{display:"flex",gap:10,padding:"8px 10px",background:B.deep,border:`1px solid ${B.border}`,borderLeft:`3px solid ${HIST_COL[h.tipo]?.(B)||B.t3}`}}>
              <span style={{fontSize:16,flexShrink:0}}>{HIST_ICON[h.tipo]||"📌"}</span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,color:HIST_COL[h.tipo]?.(B)||B.t1,fontWeight:600}}>{h.texto}</div>
                <div style={{fontSize:10,color:B.t3,marginTop:2}}>{h.usuario} · {fmtD(h.ts)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
// ═══════════════════════════════════════════════════════════
// OVERLAYS MOBILE — PAUSAR / CANCELAR / RECOORDINAR / FINALIZAR
// Diseñados para Android gama media/baja
// ═══════════════════════════════════════════════════════════

// Wrapper base para todos los overlays de acción
// ═══════════════════════════════════════════════════════════
// OVERLAYS MOBILE — Cada paso es una pantalla completa
// ═══════════════════════════════════════════════════════════

// Pantalla base reutilizable para todos los flujos de acción
const PantallaAccion = ({color, icono, titulo, subtitulo, pasoActual, totalPasos, children, botonLabel, botonDisabled, onBoton, onVolver, saving}) => (
  <div style={{
    position:"fixed", inset:0, zIndex:300,
    background:"#050507",
    display:"flex", flexDirection:"column",
    overflowY:"hidden",
  }}>
    {/* Franja color */}
    <div style={{height:5, background:color, flexShrink:0}}/>

    {/* Header */}
    <div style={{
      padding:"16px 20px 14px", flexShrink:0,
      borderBottom:`1px solid ${color}33`,
      background:"#0A0A0F",
    }}>
      <button onClick={onVolver}
        onMouseOver={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 10px 24px rgba(255,107,0,0.55)";e.currentTarget.style.filter="brightness(1.12)";}}
        onMouseOut={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6)";e.currentTarget.style.filter="";}}
        onMouseDown={e=>{e.currentTarget.style.transform="translateY(2px)";e.currentTarget.style.filter="brightness(0.85)";}}
        onMouseUp={e=>{e.currentTarget.style.transform="translateY(-3px)";}}
        style={{
          background:"linear-gradient(180deg,#FF9040 0%,#FF6B00 50%,#CC4400 100%)",
          color:"#050507",border:"none",
          borderTop:"1px solid #FFB060",borderBottom:"3px solid #882200",
          padding:"10px 18px",fontSize:10,fontWeight:700,
          fontFamily:"'Orbitron',sans-serif",letterSpacing:".1em",
          textTransform:"uppercase",borderRadius:3,cursor:"pointer",
          display:"flex",alignItems:"center",gap:8,marginBottom:14,
          boxShadow:"0 4px 14px rgba(255,107,0,0.35),0 2px 4px rgba(0,0,0,0.6)",
          transition:"transform .13s ease,filter .13s ease",
        }}>← VOLVER</button>

      {/* Barra de progreso */}
      {totalPasos>1&&(
        <div style={{display:"flex", gap:5, marginBottom:14}}>
          {Array.from({length:totalPasos}).map((_,i)=>(
            <div key={i} style={{
              flex:1, height:5, borderRadius:3,
              background: i<pasoActual-1 ? "#00E87A"
                : i===pasoActual-1 ? color
                : "#222",
              transition:"background .3s",
            }}/>
          ))}
        </div>
      )}

      <div style={{fontSize:11, color:"#666", marginBottom:4, letterSpacing:".1em"}}>
        {totalPasos>1?`PASO ${pasoActual} DE ${totalPasos}`:""} {subtitulo}
      </div>
      <div style={{
        fontSize:22, fontWeight:900, color,
        fontFamily:"'Orbitron',sans-serif", lineHeight:1.2,
        display:"flex", alignItems:"center", gap:10,
      }}>
        <span>{icono}</span> {titulo}
      </div>
    </div>

    {/* Contenido scrolleable */}
    <div style={{flex:1, overflowY:"auto", padding:"20px 20px 0"}}>
      {children}
    </div>

    {/* Botón fijo abajo */}
    <div style={{padding:16, flexShrink:0, background:"#0A0A0F", borderTop:`1px solid #1a1a1a`}}>
      <button onClick={onBoton} disabled={botonDisabled||saving}
        style={{
          width:"100%", padding:"22px 0",
          background: botonDisabled||saving ? "#333" : color,
          border:"none",
          cursor: botonDisabled||saving ? "not-allowed" : "pointer",
          fontFamily:"'Orbitron',sans-serif", fontWeight:900,
          fontSize:17, color: botonDisabled||saving ? "#666" : "#050507",
          letterSpacing:".06em", borderRadius:2,
          transition:"background .15s",
        }}>
        {saving ? "GUARDANDO..." : botonLabel}
      </button>
    </div>
  </div>
);

// ─── OVERLAY PAUSAR ─────────────────────────────────────────
const OverlayPausar = ({ caso, onVolver, onGuardar }) => {
  const [motivo,   setMotivo]  = useState("");
  const [motivos,  setMotivos] = useState([]);
  const [saving,   setSaving]  = useState(false);

  useEffect(()=>{
    supabase.from("motivos_config").select("*")
      .eq("tipo","PAUSA").eq("activo",true).order("orden")
      .then(({data})=>setMotivos(data||[]));
  },[]);

  return (
    <PantallaAccion
      color={B.purple} icono="⏸" titulo="PAUSAR CASO"
      subtitulo={caso.razon_social}
      pasoActual={1} totalPasos={1}
      botonLabel="CONFIRMAR PAUSA"
      botonDisabled={!motivo.trim()}
      saving={saving}
      onVolver={onVolver}
      onBoton={async()=>{ setSaving(true); await onGuardar(motivo); setSaving(false); }}>
      <div style={{marginBottom:8,fontSize:16,fontWeight:700,color:"#ccc"}}>¿Por qué pausás?</div>
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:20}}>
        {motivos.map(m=>(
          <button key={m.id} onClick={()=>setMotivo(m.texto)}
            style={{
              padding:"18px 16px", textAlign:"left",
              border:`2px solid ${motivo===m.texto?B.purple:"#2a2a2a"}`,
              background:motivo===m.texto?B.purple+"22":"#0e0e14",
              color:motivo===m.texto?B.purple:"#ccc",
              cursor:"pointer", fontSize:15, borderRadius:2,
              display:"flex", alignItems:"center", gap:14, transition:"all .15s",
            }}>
            <span style={{fontSize:22,flexShrink:0}}>{motivo===m.texto?"◉":"○"}</span>{m.texto}
          </button>
        ))}
      </div>
      <div style={{fontSize:13,color:"#666",marginBottom:8}}>O escribí otro motivo:</div>
      <textarea className="field" rows={3}
        placeholder="Describí el motivo..."
        value={motivo} onChange={e=>setMotivo(e.target.value)}
        style={{fontSize:16,resize:"none"}}/>
    </PantallaAccion>
  );
};

// ─── OVERLAY CANCELAR — 2 pasos ─────────────────────────────
const OverlayCancelar = ({ caso, onVolver, onGuardar }) => {
  const [paso,    setPaso]    = useState(1);
  const [motivo,  setMotivo]  = useState("");
  const [motivos, setMotivos] = useState([]);
  const [saving,  setSaving]  = useState(false);

  useEffect(()=>{
    supabase.from("motivos_config").select("*")
      .eq("tipo","CANCELACION").eq("activo",true).order("orden")
      .then(({data})=>setMotivos(data||[]));
  },[]);

  if(paso===1) return (
    <PantallaAccion
      color={B.red} icono="✗" titulo="CANCELAR CASO"
      subtitulo={caso.razon_social}
      pasoActual={1} totalPasos={2}
      botonLabel="SIGUIENTE →"
      botonDisabled={!motivo.trim()}
      onVolver={onVolver}
      onBoton={()=>setPaso(2)}>
      <div style={{marginBottom:8,fontSize:16,fontWeight:700,color:"#ccc"}}>¿Por qué cancelás?</div>
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:20}}>
        {motivos.map(m=>(
          <button key={m.id} onClick={()=>setMotivo(m.texto)}
            style={{
              padding:"18px 16px", textAlign:"left",
              border:`2px solid ${motivo===m.texto?B.red:"#2a2a2a"}`,
              background:motivo===m.texto?B.red+"22":"#0e0e14",
              color:motivo===m.texto?B.red:"#ccc",
              cursor:"pointer", fontSize:15, borderRadius:2,
              display:"flex", alignItems:"center", gap:14, transition:"all .15s",
            }}>
            <span style={{fontSize:22}}>{motivo===m.texto?"◉":"○"}</span>{m.texto}
          </button>
        ))}
      </div>
      <textarea className="field" rows={3}
        placeholder="O escribí otro motivo..."
        value={motivo} onChange={e=>setMotivo(e.target.value)}
        style={{fontSize:16,resize:"none"}}/>
    </PantallaAccion>
  );

  return (
    <PantallaAccion
      color={B.red} icono="⚠️" titulo="¿ESTÁS SEGURO?"
      subtitulo={caso.razon_social}
      pasoActual={2} totalPasos={2}
      botonLabel="✗ SÍ, CANCELAR DEFINITIVAMENTE"
      saving={saving}
      onVolver={()=>setPaso(1)}
      onBoton={async()=>{ setSaving(true); await onGuardar(motivo); setSaving(false); }}>
      <div style={{textAlign:"center",padding:"10px 0"}}>
        <div style={{fontSize:70,marginBottom:20}}>⚠️</div>
        <div style={{fontSize:18,color:"#FF2040",fontWeight:700,marginBottom:16}}>
          Esta acción no se puede deshacer
        </div>
        <div style={{padding:"16px",background:"#1a0000",border:"1px solid #FF204033",
          fontSize:15,color:"#ccc",textAlign:"left",lineHeight:1.7,borderRadius:2}}>
          <strong style={{color:"#FF2040"}}>Motivo:</strong><br/>{motivo}
        </div>
      </div>
    </PantallaAccion>
  );
};

// ─── OVERLAY RECOORDINAR — 3 pasos ──────────────────────────
const OverlayRecoordinar = ({ caso, onVolver, onGuardar }) => {
  const [paso,    setPaso]    = useState(1);
  const [fecha,   setFecha]   = useState("");
  const [franja,  setFranja]  = useState("");
  const [motivo,  setMotivo]  = useState("");
  const [motivos, setMotivos] = useState([]);
  const [saving,  setSaving]  = useState(false);

  useEffect(()=>{
    supabase.from("motivos_config").select("*")
      .eq("tipo","RECOORDINACION").eq("activo",true).order("orden")
      .then(({data})=>setMotivos(data||[]));
  },[]);
  const FRANJAS = [
    {id:"FH1 (8-12)",  label:"FH1", hora:"08:00 – 12:00", icono:"🌅"},
    {id:"FH2 (12-16)", label:"FH2", hora:"12:00 – 16:00", icono:"☀️"},
    {id:"FH3 (16-19)", label:"FH3", hora:"16:00 – 19:00", icono:"🌆"},
    {id:"FH4 (19-22)", label:"FH4", hora:"19:00 – 22:00", icono:"🌙"},
  ];

  if(paso===1) return (
    <PantallaAccion
      color={B.teal} icono="📅" titulo="NUEVA FECHA"
      subtitulo={caso.razon_social}
      pasoActual={1} totalPasos={3}
      botonLabel="SIGUIENTE →"
      botonDisabled={!fecha}
      onVolver={onVolver}
      onBoton={()=>setPaso(2)}>
      <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:20}}>¿Para qué día recoordinás?</div>
      <input type="date" className="field"
        value={fecha} onChange={e=>setFecha(e.target.value)}
        min={new Date().toISOString().split("T")[0]}
        style={{fontSize:20,padding:"18px 16px",textAlign:"center",letterSpacing:".05em"}}/>
      {fecha&&(
        <div style={{marginTop:14,padding:"12px 16px",background:"#001a1a",
          border:`1px solid ${B.teal}44`,fontSize:15,color:B.teal,textAlign:"center",borderRadius:2}}>
          ✓ {new Date(fecha+"T12:00:00").toLocaleDateString("es-UY",{weekday:"long",day:"numeric",month:"long"})}
        </div>
      )}
    </PantallaAccion>
  );

  if(paso===2) return (
    <PantallaAccion
      color={B.teal} icono="🕐" titulo="NUEVA FRANJA"
      subtitulo={caso.razon_social}
      pasoActual={2} totalPasos={3}
      botonLabel="SIGUIENTE →"
      botonDisabled={!franja}
      onVolver={()=>setPaso(1)}
      onBoton={()=>setPaso(3)}>
      <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:20}}>¿En qué horario?</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        {FRANJAS.map(f=>(
          <button key={f.id} onClick={()=>setFranja(f.id)}
            style={{
              padding:"20px 12px",
              border:`2px solid ${franja===f.id?B.teal:"#2a2a2a"}`,
              background:franja===f.id?B.teal+"22":"#0e0e14",
              color:franja===f.id?B.teal:"#ccc",
              cursor:"pointer", textAlign:"center", borderRadius:2,
              transition:"all .15s",
            }}>
            <div style={{fontSize:32,marginBottom:6}}>{f.icono}</div>
            <div style={{fontSize:16,fontWeight:700,marginBottom:2}}>{f.label}</div>
            <div style={{fontSize:12,color:"#666"}}>{f.hora}</div>
          </button>
        ))}
      </div>
    </PantallaAccion>
  );

  return (
    <PantallaAccion
      color={B.teal} icono="📝" titulo="MOTIVO"
      subtitulo={caso.razon_social}
      pasoActual={3} totalPasos={3}
      botonLabel="✓ CONFIRMAR RECOORDINACIÓN"
      botonDisabled={!motivo.trim()}
      saving={saving}
      onVolver={()=>setPaso(2)}
      onBoton={async()=>{ setSaving(true); await onGuardar({nuevaFecha:fecha,nuevaFranja:franja,motivo}); setSaving(false); }}>
      <div style={{marginBottom:10,padding:"12px 16px",background:"#001a1a",
        border:`1px solid ${B.teal}44`,fontSize:14,color:"#aaa",lineHeight:1.7,borderRadius:2}}>
        <div>📅 <strong style={{color:B.teal}}>{new Date(fecha+"T12:00:00").toLocaleDateString("es-UY",{weekday:"long",day:"numeric",month:"long"})}</strong></div>
        <div>🕐 <strong style={{color:B.teal}}>{franja}</strong></div>
      </div>
      <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:12}}>¿Por qué recoordinás?</div>
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:16}}>
        {motivos.map(m=>(
          <button key={m.id} onClick={()=>setMotivo(m.texto)}
            style={{
              padding:"16px 16px", textAlign:"left",
              border:`2px solid ${motivo===m.texto?B.teal:"#2a2a2a"}`,
              background:motivo===m.texto?B.teal+"22":"#0e0e14",
              color:motivo===m.texto?B.teal:"#ccc",
              cursor:"pointer", fontSize:15, borderRadius:2,
              display:"flex", alignItems:"center", gap:14, transition:"all .15s",
            }}>
            <span style={{fontSize:22,flexShrink:0}}>{motivo===m.texto?"◉":"○"}</span>{m.texto}
          </button>
        ))}
      </div>
      <textarea className="field" rows={4}
        placeholder="O escribí otro motivo..."
        value={motivo} onChange={e=>setMotivo(e.target.value)}
        style={{fontSize:16,resize:"none"}}/>
    </PantallaAccion>
  );
};

// ─── OVERLAY FINALIZAR — hasta 7 pasos ──────────────────────
const OverlayFinalizar = ({ caso, user, onVolver, onGuardar }) => {
  const tipo = caso.tipo_proceso?.toUpperCase();
  const esST  = ["SERVICIO_TECNICO","SOPORTE"].includes(tipo);
  const esINS = tipo === "INSTALACION";
  const esRET = tipo === "RETIRO";
  const esVTP = tipo === "VISITA_PROACTIVA";

  // ── SERVICIO TÉCNICO ────────────────────────────────────
  const FlujST = () => {
    const [paso,setPaso] = useState(1);
    const [resolvio,setRes] = useState(null);
    const [detProb,setDetProb] = useState("");
    const [modelo,setModelo] = useState("");
    const [serie,setSerie] = useState("");
    const [descProb,setDesc] = useState("");
    const [comoRes,setComo] = useState("");
    const [n2,setN2] = useState(null);
    const [showScan,setScan] = useState(false);
    const [saving,setSaving] = useState(false);

    const totalPasos = resolvio===true ? 6 : resolvio===false ? 4 : 1;

    const guardar = async() => {
      setSaving(true);
      await onGuardar({
        estado:"FINALIZADO",
        resolvio: resolvio===true,
        cierre_modelo_terminal: modelo,
        cierre_serie_terminal: serie,
        cierre_descripcion_problema: resolvio===true ? descProb : detProb,
        cierre_como_resolvio: comoRes||"",
        cierre_requirio_n2: n2||false,
        cierre_completado: true,
        cierre_at: new Date().toISOString(),
      });
      setSaving(false);
    };

    if(paso===1) return (
      <PantallaAccion color={B.green} icono="🏁" titulo="¿RESOLVISTE?"
        subtitulo={caso.razon_social} pasoActual={1} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={resolvio===null}
        onVolver={onVolver} onBoton={()=>setPaso(2)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿Resolviste el problema del cliente?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {[[true,"✅","SÍ, lo resolví",B.green],[false,"❌","NO pude resolverlo",B.red]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setRes(val)}
              style={{padding:"24px 20px",border:`3px solid ${resolvio===val?col:"#2a2a2a"}`,
                background:resolvio===val?col+"22":"#0e0e14",color:resolvio===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:18,transition:"all .15s"}}>
              <span style={{fontSize:44,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:18,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    // Si NO resolvió → detalla el problema
    if(paso===2 && resolvio===false) return (
      <PantallaAccion color={B.red} icono="📋" titulo="DETALLA EL PROBLEMA"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={!detProb.trim()}
        onVolver={()=>setPaso(1)} onBoton={()=>setPaso(3)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:16}}>
          ¿Cuál era el problema que no pudiste resolver?
        </div>
        <textarea className="field" rows={6}
          placeholder="Describí el problema encontrado..."
          value={detProb} onChange={e=>setDetProb(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
      </PantallaAccion>
    );

    // Modelo
    if((paso===2&&resolvio===true)||(paso===3&&resolvio===false)) return (
      <PantallaAccion color={B.orange} icono="🖥️" titulo="MODELO DEL EQUIPO"
        subtitulo={caso.razon_social}
        pasoActual={resolvio===true?2:3} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={!modelo}
        onVolver={()=>setPaso(resolvio===true?1:2)}
        onBoton={()=>setPaso(resolvio===true?3:4)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:20}}>¿Cuál es el modelo del equipo?</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {MODELOS_TERMINAL.map(m=>(
            <button key={m} onClick={()=>setModelo(m)}
              style={{padding:"20px 20px",border:`2px solid ${modelo===m?B.orange:"#2a2a2a"}`,
                background:modelo===m?B.orangeDim:"#0e0e14",color:modelo===m?B.orange:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:16,
                fontSize:17,fontWeight:modelo===m?700:400,transition:"all .15s"}}>
              <span style={{fontSize:24}}>{modelo===m?"◉":"○"}</span>{m}
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    // Serie
    if((paso===3&&resolvio===true)||(paso===4&&resolvio===false)) return (
      <>
        {showScan&&<EscanerBarras onScan={v=>{setSerie(v);setScan(false);}} onClose={()=>setScan(false)}/>}
        <PantallaAccion color={B.orange} icono="🔢" titulo="SERIE DEL EQUIPO"
          subtitulo={caso.razon_social}
          pasoActual={resolvio===true?3:4} totalPasos={totalPasos}
          botonLabel={resolvio===true?"SIGUIENTE →":"✓ FINALIZAR CASO"}
          botonDisabled={!serie.trim()} saving={saving}
          onVolver={()=>setPaso(resolvio===true?2:3)}
          onBoton={async()=>{
            if(resolvio===true){setPaso(4);}
            else { if(!confirmarCalidadNota(detProb)) return; await guardar(); }
          }}>
          <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:20}}>Serie del equipo</div>
          <button onClick={()=>setScan(true)}
            style={{width:"100%",padding:"22px 0",marginBottom:16,background:"#001a33",
              border:`2px solid ${B.blue}`,color:B.blue,cursor:"pointer",fontSize:17,fontWeight:700,
              borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",gap:14}}>
            <span style={{fontSize:32}}>📷</span> ESCANEAR CÓDIGO DE BARRAS
          </button>
          <div style={{fontSize:12,color:"#555",textAlign:"center",marginBottom:12}}>— o escribí la serie —</div>
          <input className="field" placeholder="Serie del equipo..."
            value={serie} onChange={e=>setSerie(e.target.value)}
            style={{fontSize:20,padding:"18px",textAlign:"center",letterSpacing:".1em"}}/>
          {serie&&<div style={{marginTop:14,padding:"14px",background:"#001a0a",
            border:`1px solid ${B.green}44`,fontSize:16,color:B.green,textAlign:"center",borderRadius:2}}>
            ✓ <strong>{serie}</strong></div>}
        </PantallaAccion>
      </>
    );

    // Solo si SÍ resolvió: pasos 4,5,6
    if(paso===4) return (
      <PantallaAccion color={B.blue} icono="🔍" titulo="EL PROBLEMA"
        subtitulo={caso.razon_social} pasoActual={4} totalPasos={6}
        botonLabel="SIGUIENTE →" botonDisabled={!descProb.trim()}
        onVolver={()=>setPaso(3)} onBoton={()=>setPaso(5)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:16}}>¿Cuál era el problema?</div>
        <textarea className="field" rows={7}
          placeholder="Describí el problema que tenía el equipo..."
          value={descProb} onChange={e=>setDesc(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
      </PantallaAccion>
    );

    if(paso===5) return (
      <PantallaAccion color={B.blue} icono="🔧" titulo="LA SOLUCIÓN"
        subtitulo={caso.razon_social} pasoActual={5} totalPasos={6}
        botonLabel="SIGUIENTE →" botonDisabled={!comoRes.trim()}
        onVolver={()=>setPaso(4)} onBoton={()=>setPaso(6)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:16}}>¿Cómo lo resolviste?</div>
        <textarea className="field" rows={7}
          placeholder="Describí la solución aplicada..."
          value={comoRes} onChange={e=>setComo(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
      </PantallaAccion>
    );

    if(paso===6) return (
      <PantallaAccion color={B.green} icono="🆘" titulo="SOPORTE N2"
        subtitulo={caso.razon_social} pasoActual={6} totalPasos={6}
        botonLabel="✓ FINALIZAR CASO" botonDisabled={n2===null} saving={saving}
        onVolver={()=>setPaso(5)} onBoton={async()=>{
          if(!confirmarCalidadNota(`${descProb} ${comoRes}`)) return;
          await guardar();
        }}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>¿Requirió soporte de nivel 2?</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          {[[true,"⚠️","SÍ",B.red],[false,"✓","NO",B.green]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setN2(val)}
              style={{padding:"28px 16px",border:`2px solid ${n2===val?col:"#2a2a2a"}`,
                background:n2===val?col+"22":"#0e0e14",color:n2===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,textAlign:"center",transition:"all .15s"}}>
              <div style={{fontSize:44,marginBottom:8}}>{ic}</div>
              <div style={{fontSize:20,fontWeight:700}}>{lbl}</div>
            </button>
          ))}
        </div>
        {n2===true&&<div style={{marginTop:16,padding:"14px",background:"#1a0000",
          border:"1px solid #FF204033",fontSize:14,color:"#FF2040",lineHeight:1.7,borderRadius:2}}>
          ⚠ Se registrará como caso con soporte N2 para análisis estadístico posterior
        </div>}
      </PantallaAccion>
    );
    return null;
  };

  // ── INSTALACIÓN ─────────────────────────────────────────
  const FlujINS = () => {
    const [paso,setPaso] = useState(1);
    const [completa,setCompleta] = useState(null);
    const [pruebas,setPruebas] = useState({venta:false,anulacion:false,lote:false,devolucion:false});
    const [modelo,setModelo] = useState("");
    const [serie,setSerie] = useState("");
    const [obs,setObs] = useState("");
    const [showScan,setScan] = useState(false);
    const [saving,setSaving] = useState(false);
    const [stockTerminales,setStockTerminales] = useState([]);
    const [terminalSel,setTerminalSel] = useState(null); // objeto terminal elegida del stock
    const [cargaManual,setCargaManual] = useState(false); // "no está en mi stock" — fallback

    useEffect(()=>{
      if(!user?.id) return;
      supabase.from("terminales").select("*, catalogo_modelos_terminal(nombre)")
        .eq("tecnico_id", user.id).eq("estado","TECNICO")
        .then(({data})=>setStockTerminales(data||[]));
    },[]);

    const PRUEBAS_LIST = [
      {id:"venta",     label:"Prueba de Venta exitosa"},
      {id:"anulacion", label:"Prueba de Anulación exitosa"},
      {id:"lote",      label:"Prueba de Cierre de Lote exitoso"},
      {id:"devolucion",label:"Prueba de Devolución exitosa"},
    ];
    const todasOk = Object.values(pruebas).every(Boolean);

    const guardar = async() => {
      setSaving(true);
      const modeloFinal = terminalSel ? terminalSel.catalogo_modelos_terminal?.nombre : modelo;
      const serieFinal = terminalSel ? terminalSel.numero_serie : serie;
      if(terminalSel){
        await supabase.from("terminales").update({
          estado:"INSTALADA", tecnico_id:null, caso_id:String(caso.id), updated_at:new Date().toISOString(),
        }).eq("id", terminalSel.id);
        await supabase.from("consumo_terminales").insert({
          terminal_id: terminalSel.id, caso_id:String(caso.id), tecnico_id:user?.id, tipo_operacion:"INSTALADA",
        });
      }
      await onGuardar({
        estado:"FINALIZADO",
        resolvio: completa===true,
        cierre_completado: completa===true,
        cierre_modelo_terminal: modeloFinal,
        cierre_serie_terminal: serieFinal,
        cierre_descripcion_problema: completa===false ? obs : "Instalación completa con pruebas exitosas",
        cierre_at: new Date().toISOString(),
        ...(completa===false ? {obs_supervisor: obs} : {}),
      });
      setSaving(false);
    };

    if(paso===1) return (
      <PantallaAccion color={B.green} icono="📦" titulo="¿INSTALACIÓN COMPLETA?"
        subtitulo={caso.razon_social} pasoActual={1} totalPasos={completa===true?3:2}
        botonLabel="SIGUIENTE →" botonDisabled={completa===null}
        onVolver={onVolver} onBoton={()=>setPaso(2)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿La instalación quedó completa?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {[[true,"✅","SÍ, quedó completa",B.green],[false,"❌","NO quedó completa",B.red]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setCompleta(val)}
              style={{padding:"24px 20px",border:`3px solid ${completa===val?col:"#2a2a2a"}`,
                background:completa===val?col+"22":"#0e0e14",color:completa===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:18,transition:"all .15s"}}>
              <span style={{fontSize:44,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:18,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    // Si SÍ → pruebas básicas
    if(paso===2 && completa===true) return (
      <PantallaAccion color={B.green} icono="✅" titulo="PRUEBAS BÁSICAS"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={3}
        botonLabel="SIGUIENTE →" botonDisabled={!todasOk}
        onVolver={()=>setPaso(1)} onBoton={()=>setPaso(3)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:8}}>
          Confirmá que todas las pruebas fueron exitosas:
        </div>
        <div style={{fontSize:13,color:"#666",marginBottom:20}}>
          Tocá cada prueba para confirmarla
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {PRUEBAS_LIST.map(p=>(
            <button key={p.id} onClick={()=>setPruebas(prev=>({...prev,[p.id]:!prev[p.id]}))}
              style={{padding:"20px 18px",textAlign:"left",
                border:`2px solid ${pruebas[p.id]?B.green:"#2a2a2a"}`,
                background:pruebas[p.id]?"#001a0a":"#0e0e14",
                color:pruebas[p.id]?B.green:"#ccc",
                cursor:"pointer",borderRadius:2,
                display:"flex",alignItems:"center",gap:16,
                fontSize:16,transition:"all .15s"}}>
              <span style={{fontSize:28,flexShrink:0}}>{pruebas[p.id]?"✅":"○"}</span>
              {p.label}
            </button>
          ))}
        </div>
        {!todasOk&&<div style={{marginTop:16,fontSize:13,color:"#666",textAlign:"center"}}>
          Confirmá todas las pruebas para continuar
        </div>}
      </PantallaAccion>
    );

    // Si SÍ → terminal instalada (del stock, o carga manual de respaldo)
    if(paso===3 && completa===true) return (
      <>
        {showScan&&<EscanerBarras onScan={v=>{setSerie(v);setScan(false);}} onClose={()=>setScan(false)}/>}
        <PantallaAccion color={B.green} icono="🖥️" titulo="TERMINAL INSTALADA"
          subtitulo={caso.razon_social} pasoActual={3} totalPasos={3}
          botonLabel="✓ FINALIZAR INSTALACIÓN"
          botonDisabled={cargaManual ? (!modelo||!serie.trim()) : !terminalSel}
          saving={saving} onVolver={()=>setPaso(2)} onBoton={guardar}>
          {!cargaManual ? (
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:12}}>
                Elegí de tu stock cuál instalaste:
              </div>
              {stockTerminales.length>0 ? (
                <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
                  {stockTerminales.map(t=>(
                    <button key={t.id} onClick={()=>setTerminalSel(t)}
                      style={{padding:"16px 18px",border:`2px solid ${terminalSel?.id===t.id?B.green:"#2a2a2a"}`,
                        background:terminalSel?.id===t.id?"#001a0a":"#0e0e14",
                        color:terminalSel?.id===t.id?B.green:"#ccc",
                        cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:14,
                        fontSize:14,textAlign:"left",transition:"all .15s"}}>
                      <span style={{fontSize:20,flexShrink:0}}>{terminalSel?.id===t.id?"◉":"○"}</span>
                      <span>
                        <b>{t.catalogo_modelos_terminal?.nombre}</b>
                        <div style={{fontSize:12,color:"#888"}}>S/N {t.numero_serie}</div>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{fontSize:13,color:"#888",marginBottom:16,lineHeight:1.6}}>
                  No tenés terminales en tu stock todavía.
                </div>
              )}
              <button onClick={()=>setCargaManual(true)}
                style={{background:"none",border:"none",color:B.blue,fontSize:12,cursor:"pointer",padding:6}}>
                No está en mi stock — cargar manualmente
              </button>
            </div>
          ) : (
            <div style={{display:"flex",flexDirection:"column",gap:20}}>
              <button onClick={()=>setCargaManual(false)}
                style={{background:"none",border:"none",color:B.blue,fontSize:12,cursor:"pointer",
                  padding:0,textAlign:"left",marginBottom:-8}}>
                ← Volver a elegir de mi stock
              </button>
              <div>
                <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:12}}>Modelo instalado</div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {MODELOS_TERMINAL.map(m=>(
                    <button key={m} onClick={()=>setModelo(m)}
                      style={{padding:"16px 18px",border:`2px solid ${modelo===m?B.green:"#2a2a2a"}`,
                        background:modelo===m?"#001a0a":"#0e0e14",color:modelo===m?B.green:"#ccc",
                        cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:14,
                        fontSize:15,fontWeight:modelo===m?700:400,transition:"all .15s"}}>
                      <span style={{fontSize:20}}>{modelo===m?"◉":"○"}</span>{m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:10}}>Serie del equipo</div>
                <button onClick={()=>setScan(true)}
                  style={{width:"100%",padding:"18px 0",marginBottom:12,background:"#001a33",
                    border:`2px solid ${B.blue}`,color:B.blue,cursor:"pointer",fontSize:16,fontWeight:700,
                    borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",gap:12}}>
                  <span style={{fontSize:28}}>📷</span> ESCANEAR
                </button>
              <input className="field" placeholder="O escribí la serie..."
                value={serie} onChange={e=>setSerie(e.target.value)}
                style={{fontSize:18,padding:"16px",textAlign:"center",letterSpacing:".08em"}}/>
              {serie&&<div style={{marginTop:10,padding:"12px",background:"#001a0a",
                border:`1px solid ${B.green}44`,fontSize:15,color:B.green,textAlign:"center",borderRadius:2}}>
                ✓ <strong>{serie}</strong></div>}
              </div>
            </div>
          )}
        </PantallaAccion>
      </>
    );

    // Si NO → observaciones
    if(paso===2 && completa===false) return (
      <PantallaAccion color={B.red} icono="📝" titulo="OBSERVACIONES"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={2}
        botonLabel="✓ FINALIZAR" botonDisabled={!obs.trim()}
        saving={saving} onVolver={()=>setPaso(1)} onBoton={async()=>{
          if(!confirmarCalidadNota(obs)) return;
          await guardar();
        }}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:8}}>
          ¿Por qué no quedó completa?
        </div>
        <div style={{marginBottom:16,padding:"12px 14px",background:"#1a0000",
          border:"1px solid #FF204033",fontSize:13,color:"#FF6060",lineHeight:1.6,borderRadius:2}}>
          ⚠ Esta observación será visible para tu Supervisor
        </div>
        <textarea className="field" rows={7}
          placeholder="Describí el motivo por el cual la instalación no pudo completarse..."
          value={obs} onChange={e=>setObs(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
      </PantallaAccion>
    );
    return null;
  };

  // ── RETIRO DE TERMINAL ──────────────────────────────────
  const FlujRET = () => {
    const [paso,setPaso] = useState(1);
    const [exitoso,setExitoso] = useState(null);
    const [motivoFallo,setMotivoFallo] = useState("");
    const [modelo,setModelo] = useState("");
    const [serie,setSerie] = useState("");
    const [accesorios,setAcc] = useState(null);
    const [remito,setRemito] = useState("");
    const [obs,setObs] = useState("");
    const [showScan,setScan] = useState(false);
    const [saving,setSaving] = useState(false);

    const totalPasos = exitoso===true ? 5 : 2;

    const guardar = async() => {
      setSaving(true);
      if(exitoso===false){
        await onGuardar({
          estado:"FINALIZADO",
          resolvio: false,
          cierre_completado: true,
          cierre_retiro_exitoso: false,
          cierre_descripcion_problema: `Retiro NO completado · Motivo: ${motivoFallo}`,
          cierre_at: new Date().toISOString(),
        });
        setSaving(false);
        return;
      }
      await onGuardar({
        estado:"FINALIZADO",
        resolvio: true,
        cierre_completado: true,
        cierre_retiro_exitoso: true,
        cierre_modelo_terminal: modelo,
        cierre_serie_terminal: serie,
        cierre_descripcion_problema: `Retiro completado · Accesorios: ${accesorios?"SÍ":"NO"} · Remito: ${remito}${obs?` · Obs: ${obs}`:""}`,
        cierre_at: new Date().toISOString(),
      });
      setSaving(false);
    };

    // Paso 0: ¿se pudo retirar el equipo?
    if(paso===1) return (
      <PantallaAccion color={B.orange} icono="🔄" titulo="¿RETIRASTE EL EQUIPO?"
        subtitulo={caso.razon_social} pasoActual={1} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={exitoso===null}
        onVolver={onVolver} onBoton={()=>setPaso(exitoso===true?1.5:99)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿Pudiste retirar el equipo del cliente?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {[[true,"✅","SÍ, lo retiré",B.green],[false,"❌","NO, no pude retirarlo",B.red]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setExitoso(val)}
              style={{padding:"24px 20px",border:`3px solid ${exitoso===val?col:"#2a2a2a"}`,
                background:exitoso===val?col+"22":"#0e0e14",color:exitoso===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:18,transition:"all .15s"}}>
              <span style={{fontSize:44,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:18,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    // Rama NO exitoso: motivo y listo, se finaliza como no resuelto
    if(paso===99) return (
      <PantallaAccion color={B.red} icono="📝" titulo="MOTIVO"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={2}
        botonLabel="✓ FINALIZAR" botonDisabled={!motivoFallo.trim()} saving={saving}
        onVolver={()=>{setExitoso(null);setPaso(1);}} onBoton={async()=>{
          if(!confirmarCalidadNota(motivoFallo)) return;
          await guardar();
        }}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:8}}>
          ¿Por qué no se pudo retirar el equipo?
        </div>
        <div style={{marginBottom:16,padding:"12px 14px",background:"#1a0000",
          border:"1px solid #FF204033",fontSize:13,color:"#FF6060",lineHeight:1.7,borderRadius:2}}>
          Ej: cliente ausente, equipo no ubicado, cliente se niega a entregarlo, local cerrado...
        </div>
        <textarea className="field" rows={6}
          placeholder="Describí qué pasó..."
          value={motivoFallo} onChange={e=>setMotivoFallo(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
      </PantallaAccion>
    );

    if(paso===1.5) return (
      <PantallaAccion color={B.orange} icono="🔄" titulo="MODELO DEL EQUIPO"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={!modelo}
        onVolver={()=>{setExitoso(null);setPaso(1);}} onBoton={()=>setPaso(2)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:20}}>¿Cuál es el modelo del equipo retirado?</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {MODELOS_TERMINAL.map(m=>(
            <button key={m} onClick={()=>setModelo(m)}
              style={{padding:"18px 18px",border:`2px solid ${modelo===m?B.orange:"#2a2a2a"}`,
                background:modelo===m?B.orangeDim:"#0e0e14",color:modelo===m?B.orange:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:14,
                fontSize:16,fontWeight:modelo===m?700:400,transition:"all .15s"}}>
              <span style={{fontSize:22}}>{modelo===m?"◉":"○"}</span>{m}
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    if(paso===2) return (
      <>
        {showScan&&<EscanerBarras onScan={v=>{setSerie(v);setScan(false);}} onClose={()=>setScan(false)}/>}
        <PantallaAccion color={B.orange} icono="🔢" titulo="SERIE DEL EQUIPO"
          subtitulo={caso.razon_social} pasoActual={3} totalPasos={totalPasos}
          botonLabel="SIGUIENTE →" botonDisabled={!serie.trim()}
          onVolver={()=>setPaso(1.5)} onBoton={()=>setPaso(3)}>
          <button onClick={()=>setScan(true)}
            style={{width:"100%",padding:"22px 0",marginBottom:16,background:"#001a33",
              border:`2px solid ${B.blue}`,color:B.blue,cursor:"pointer",fontSize:17,fontWeight:700,
              borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",gap:14}}>
            <span style={{fontSize:32}}>📷</span> ESCANEAR CÓDIGO DE BARRAS
          </button>
          <input className="field" placeholder="O escribí la serie..."
            value={serie} onChange={e=>setSerie(e.target.value)}
            style={{fontSize:20,padding:"18px",textAlign:"center",letterSpacing:".1em"}}/>
          {serie&&<div style={{marginTop:14,padding:"14px",background:"#001a0a",
            border:`1px solid ${B.green}44`,fontSize:16,color:B.green,textAlign:"center",borderRadius:2}}>
            ✓ <strong>{serie}</strong></div>}
        </PantallaAccion>
      </>
    );

    if(paso===3) return (
      <PantallaAccion color={B.orange} icono="📦" titulo="ACCESORIOS Y REMITO"
        subtitulo={caso.razon_social} pasoActual={4} totalPasos={totalPasos}
        botonLabel="SIGUIENTE →" botonDisabled={accesorios===null||!remito.trim()}
        onVolver={()=>setPaso(2)} onBoton={()=>setPaso(4)}>
        <div style={{display:"flex",flexDirection:"column",gap:24}}>
          <div>
            <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:14}}>¿Devuelve accesorios?</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
              {[[true,"SÍ",B.green,"📦"],[false,"NO",B.red,"✗"]].map(([val,lbl,col,ic])=>(
                <button key={String(val)} onClick={()=>setAcc(val)}
                  style={{padding:"22px 12px",border:`2px solid ${accesorios===val?col:"#2a2a2a"}`,
                    background:accesorios===val?col+"22":"#0e0e14",color:accesorios===val?col:"#ccc",
                    cursor:"pointer",borderRadius:2,textAlign:"center",transition:"all .15s"}}>
                  <div style={{fontSize:36,marginBottom:6}}>{ic}</div>
                  <div style={{fontSize:18,fontWeight:700}}>{lbl}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:10}}>Número de remito</div>
            <input className="field" type="number" placeholder="Ej: 00123456"
              value={remito} onChange={e=>setRemito(e.target.value)}
              style={{fontSize:22,padding:"18px",textAlign:"center",letterSpacing:".1em"}}/>
          </div>
        </div>
      </PantallaAccion>
    );

    if(paso===4) return (
      <PantallaAccion color={B.green} icono="📝" titulo="OBSERVACIONES"
        subtitulo={caso.razon_social} pasoActual={5} totalPasos={totalPasos}
        botonLabel="✓ FINALIZAR RETIRO" saving={saving}
        onVolver={()=>setPaso(3)} onBoton={async()=>{
          if(!confirmarCalidadNota(obs)) return;
          await guardar();
        }}>
        <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:10}}>
          Observaciones adicionales (opcional)
        </div>
        <textarea className="field" rows={6}
          placeholder="Alguna observación adicional sobre el retiro..."
          value={obs} onChange={e=>setObs(e.target.value)}
          style={{fontSize:16,resize:"none",lineHeight:1.7}}/>
        <div style={{marginTop:16,padding:"14px 16px",background:B.deep,
          border:`1px solid ${B.border}`,fontSize:13,color:B.t3,lineHeight:1.8,borderRadius:2}}>
          <div>🔄 Modelo: <strong style={{color:B.orange}}>{modelo}</strong></div>
          <div>🔢 Serie: <strong style={{color:B.orange}}>{serie}</strong></div>
          <div>📦 Accesorios: <strong style={{color:accesorios?B.green:B.red}}>{accesorios?"SÍ":"NO"}</strong></div>
          <div>📋 Remito: <strong style={{color:B.orange}}>#{remito}</strong></div>
        </div>
      </PantallaAccion>
    );
    return null;
  };

  // ── VISITA TÉCNICA PROACTIVA ────────────────────────────
  const FlujVTP = () => {
    const [paso,setPaso] = useState(1);
    const [problema,setProblema] = useState(null);
    const [descProb,setDescProb] = useState("");
    const [obs,setObs] = useState("");
    const [seguimiento,setSeg] = useState(null);
    const [fechaSeg,setFechaSeg] = useState("");
    const [resolvio,setResolvio] = useState(null);
    const [modelo,setModelo] = useState("");
    const [serie,setSerie] = useState("");
    const [n2,setN2] = useState(null);
    const [showScan,setScan] = useState(false);
    const [saving,setSaving] = useState(false);

    const guardar = async() => {
      setSaving(true);
      const updates = {
        estado:"FINALIZADO",
        resolvio: resolvio===true,
        cierre_completado: true,
        cierre_descripcion_problema: problema ? descProb : "Sin problemas detectados",
        cierre_como_resolvio: resolvio===true ? "Resuelto en visita proactiva" : "",
        cierre_requirio_n2: n2||false,
        cierre_modelo_terminal: modelo||"",
        cierre_serie_terminal: serie||"",
        cierre_at: new Date().toISOString(),
      };
      await onGuardar(updates, seguimiento===true ? {
        generarST: true,
        fechaSeguimiento: fechaSeg,
      } : null);
      setSaving(false);
    };

    if(paso===1) return (
      <PantallaAccion color={B.purple} icono="👁" titulo="¿PROBLEMA DETECTADO?"
        subtitulo={caso.razon_social} pasoActual={1} totalPasos={5}
        botonLabel="SIGUIENTE →" botonDisabled={problema===null}
        onVolver={onVolver} onBoton={()=>setPaso(2)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿Se detectó algún problema?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {[[true,"⚠️","SÍ, detecté un problema",B.red],[false,"✅","NO, todo en orden",B.green]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setProblema(val)}
              style={{padding:"24px 20px",border:`3px solid ${problema===val?col:"#2a2a2a"}`,
                background:problema===val?col+"22":"#0e0e14",color:problema===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:18,transition:"all .15s"}}>
              <span style={{fontSize:44,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:18,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    if(paso===2) return (
      <PantallaAccion color={B.purple} icono="📋" titulo="OBSERVACIONES"
        subtitulo={caso.razon_social} pasoActual={2} totalPasos={5}
        botonLabel="SIGUIENTE →" botonDisabled={problema&&!descProb.trim()}
        onVolver={()=>setPaso(1)} onBoton={()=>{
          if(problema && !confirmarCalidadNota(`${descProb} ${obs}`)) return;
          setPaso(3);
        }}>
        {problema&&(
          <div>
            <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:10}}>Descripción del problema</div>
            <textarea className="field" rows={5}
              placeholder="Describí el problema detectado..."
              value={descProb} onChange={e=>setDescProb(e.target.value)}
              style={{fontSize:16,resize:"none",marginBottom:20}}/>
          </div>
        )}
        <div style={{fontSize:16,fontWeight:700,color:"#ccc",marginBottom:10}}>Observaciones generales (opcional)</div>
        <textarea className="field" rows={4}
          placeholder="Observaciones adicionales de la visita..."
          value={obs} onChange={e=>setObs(e.target.value)}
          style={{fontSize:16,resize:"none"}}/>
      </PantallaAccion>
    );

    if(paso===3) return (
      <PantallaAccion color={B.purple} icono="📅" titulo="¿REQUIERE SEGUIMIENTO?"
        subtitulo={caso.razon_social} pasoActual={3} totalPasos={5}
        botonLabel="SIGUIENTE →" botonDisabled={seguimiento===null||(seguimiento&&!fechaSeg)}
        onVolver={()=>setPaso(2)} onBoton={()=>setPaso(4)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿El caso requiere un seguimiento con Servicio Técnico?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:14,marginBottom:20}}>
          {[[true,"🔧","SÍ, requiere ST",B.orange],[false,"✅","NO, caso cerrado",B.green]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setSeg(val)}
              style={{padding:"22px 20px",border:`3px solid ${seguimiento===val?col:"#2a2a2a"}`,
                background:seguimiento===val?col+"22":"#0e0e14",color:seguimiento===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:16,transition:"all .15s"}}>
              <span style={{fontSize:36,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:17,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
        {seguimiento===true&&(
          <div>
            <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:10}}>Fecha de visita de ST</div>
            <input type="date" className="field"
              value={fechaSeg} onChange={e=>setFechaSeg(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              style={{fontSize:18,padding:"16px"}}/>
            {fechaSeg&&<div style={{marginTop:10,padding:"10px 14px",background:"#001a0a",
              border:`1px solid ${B.orange}44`,fontSize:14,color:B.orange,borderRadius:2}}>
              🔧 Se generará un caso ST para el {new Date(fechaSeg+"T12:00:00").toLocaleDateString("es-UY",{weekday:"long",day:"numeric",month:"long"})}
            </div>}
          </div>
        )}
      </PantallaAccion>
    );

    if(paso===4) return (
      <PantallaAccion color={B.purple} icono="✅" titulo="¿RESOLVIÓ EN LA VISITA?"
        subtitulo={caso.razon_social} pasoActual={4} totalPasos={5}
        botonLabel="SIGUIENTE →" botonDisabled={resolvio===null}
        onVolver={()=>setPaso(3)} onBoton={()=>setPaso(resolvio===true?5:99)}>
        <div style={{fontSize:17,fontWeight:700,color:"#ccc",marginBottom:24}}>
          ¿Resolviste el problema durante la visita?
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {[[true,"✅","SÍ, lo resolví en la visita",B.green],[false,"❌","NO, requiere más trabajo",B.red]].map(([val,ic,lbl,col])=>(
            <button key={String(val)} onClick={()=>setResolvio(val)}
              style={{padding:"24px 20px",border:`3px solid ${resolvio===val?col:"#2a2a2a"}`,
                background:resolvio===val?col+"22":"#0e0e14",color:resolvio===val?col:"#ccc",
                cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:18,transition:"all .15s"}}>
              <span style={{fontSize:44,flexShrink:0}}>{ic}</span>
              <span style={{fontSize:18,fontWeight:700}}>{lbl}</span>
            </button>
          ))}
        </div>
      </PantallaAccion>
    );

    // Si resolvió: modelo + serie + N2
    if(paso===5) return (
      <>
        {showScan&&<EscanerBarras onScan={v=>{setSerie(v);setScan(false);}} onClose={()=>setScan(false)}/>}
        <PantallaAccion color={B.green} icono="🖥️" titulo="DATOS DEL EQUIPO"
          subtitulo={caso.razon_social} pasoActual={5} totalPasos={5}
          botonLabel="✓ FINALIZAR VISITA" botonDisabled={!modelo||!serie.trim()||n2===null}
          saving={saving} onVolver={()=>setPaso(4)} onBoton={guardar}>
          <div style={{display:"flex",flexDirection:"column",gap:20}}>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:10}}>Modelo del equipo</div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {MODELOS_TERMINAL.map(m=>(
                  <button key={m} onClick={()=>setModelo(m)}
                    style={{padding:"14px 16px",border:`2px solid ${modelo===m?B.green:"#2a2a2a"}`,
                      background:modelo===m?"#001a0a":"#0e0e14",color:modelo===m?B.green:"#ccc",
                      cursor:"pointer",borderRadius:2,display:"flex",alignItems:"center",gap:12,
                      fontSize:14,fontWeight:modelo===m?700:400,transition:"all .15s"}}>
                    <span style={{fontSize:18}}>{modelo===m?"◉":"○"}</span>{m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:10}}>Serie del equipo</div>
              <button onClick={()=>setScan(true)}
                style={{width:"100%",padding:"16px 0",marginBottom:10,background:"#001a33",
                  border:`2px solid ${B.blue}`,color:B.blue,cursor:"pointer",fontSize:15,fontWeight:700,
                  borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
                <span style={{fontSize:24}}>📷</span> ESCANEAR
              </button>
              <input className="field" placeholder="O escribí la serie..."
                value={serie} onChange={e=>setSerie(e.target.value)}
                style={{fontSize:18,padding:"14px",textAlign:"center"}}/>
            </div>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#ccc",marginBottom:12}}>¿Requirió soporte N2?</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                {[[true,"⚠️","SÍ",B.red],[false,"✓","NO",B.green]].map(([val,ic,lbl,col])=>(
                  <button key={String(val)} onClick={()=>setN2(val)}
                    style={{padding:"20px 12px",border:`2px solid ${n2===val?col:"#2a2a2a"}`,
                      background:n2===val?col+"22":"#0e0e14",color:n2===val?col:"#ccc",
                      cursor:"pointer",borderRadius:2,textAlign:"center",transition:"all .15s"}}>
                    <div style={{fontSize:32,marginBottom:6}}>{ic}</div>
                    <div style={{fontSize:16,fontWeight:700}}>{lbl}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </PantallaAccion>
      </>
    );

    // Si NO resolvió en visita → finalizar directo
    if(paso===99) {
      guardar();
      return <div style={{position:"fixed",inset:0,background:"#050507",display:"flex",
        alignItems:"center",justifyContent:"center",flexDirection:"column",gap:16}}>
        <Spin s={40}/><div style={{color:B.t2,fontSize:14}}>Guardando...</div>
      </div>;
    }
    return null;
  };

  // ── RENDER PRINCIPAL ────────────────────────────────────
  return (
    <>
      {esST  && <FlujST/>}
      {esINS && <FlujINS/>}
      {esRET && <FlujRET/>}
      {esVTP && <FlujVTP/>}
      {!esST&&!esINS&&!esRET&&!esVTP&&(
        // Flujo genérico para tipos no definidos
        <PantallaAccion color={B.green} icono="🏁" titulo="FINALIZAR CASO"
          subtitulo={caso.razon_social} pasoActual={1} totalPasos={1}
          botonLabel="✓ FINALIZAR" onVolver={onVolver}
          onBoton={()=>onGuardar({estado:"FINALIZADO",resolvio:true,cierre_completado:true,cierre_at:new Date().toISOString()})}>
          <div style={{fontSize:16,color:"#ccc",textAlign:"center",padding:"30px 0"}}>
            ¿Confirmás que el caso fue atendido?
          </div>
        </PantallaAccion>
      )}
    </>
  );
};

// ─── FUNCIONES DE GEOCODIFICACIÓN Y RUTA ─────────────────────
const geocodificarDireccion = async (direccion, departamento, localidad) => {
  if(!direccion) return {ok:false,lat:null,lng:null};
  try {
    const q = encodeURIComponent(`${direccion}${localidad?", "+localidad:""}${departamento?", "+departamento:""}, Uruguay`);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&countrycodes=uy`,
      {headers:{"Accept-Language":"es","User-Agent":"BooleanApp/1.0"}});
    const data = await res.json();
    if(data?.length){
      return {ok:true, lat:parseFloat(data[0].lat), lng:parseFloat(data[0].lon)};
    }
    return {ok:false,lat:null,lng:null};
  } catch(e) {
    return {ok:false,lat:null,lng:null};
  }
};

const ordenarPorCercania = (base, paradas) => {
  if(!paradas.length) return [];
  if(!base?.lat) return paradas;
  // Algoritmo del vecino más cercano (nearest neighbor)
  const pendientes = [...paradas];
  const resultado = [];
  let actual = base;
  while(pendientes.length > 0){
    let minDist = Infinity;
    let minIdx = 0;
    pendientes.forEach((p, i) => {
      const dist = Math.sqrt(Math.pow(p.lat - actual.lat, 2) + Math.pow(p.lng - actual.lng, 2));
      if(dist < minDist){ minDist = dist; minIdx = i; }
    });
    resultado.push(pendientes[minIdx]);
    actual = pendientes[minIdx];
    pendientes.splice(minIdx, 1);
  }
  return resultado;
};

const calcularRutaORS = async (puntos) => {
  // Sin API key ORS — devuelve ruta aproximada con líneas rectas
  if(puntos.length < 2) return {ok:false};
  try {
    // Prioridad: variable de entorno (funciona para todos los usuarios
    // automáticamente) > localStorage (override manual para pruebas)
    const orsKey = import.meta.env.VITE_ORS_API_KEY || localStorage.getItem("ors_api_key");
    if(orsKey){
      const coords = puntos.map(p => [p.lng, p.lat]);
      const res = await fetch("https://api.openrouteservice.org/v2/directions/driving-car/geojson", {
        method:"POST",
        headers:{"Content-Type":"application/json","Authorization":orsKey},
        body:JSON.stringify({coordinates:coords})
      });
      if(res.ok){
        const data = await res.json();
        const seg = data.features?.[0]?.properties?.segments;
        const totalKm = seg?.reduce((a,s)=>a+s.distance,0)/1000||0;
        const totalMin = seg?.reduce((a,s)=>a+s.duration,0)/60||0;
        const coords2d = data.features?.[0]?.geometry?.coordinates||[];
        const polyline = coords2d.map(([lng,lat])=>({lat,lng}));
        return {ok:true, polyline, totalKm:Math.round(totalKm*10)/10, totalMin:Math.round(totalMin)};
      }
    }
    // Fallback: línea recta entre puntos
    const polyline = puntos.map(p=>({lat:p.lat,lng:p.lng}));
    let totalKm = 0;
    for(let i=1;i<puntos.length;i++){
      const dlat = (puntos[i].lat-puntos[i-1].lat)*111;
      const dlng = (puntos[i].lng-puntos[i-1].lng)*111*Math.cos(puntos[i-1].lat*Math.PI/180);
      totalKm += Math.sqrt(dlat*dlat+dlng*dlng);
    }
    return {ok:true, polyline, totalKm:Math.round(totalKm*10)/10, totalMin:Math.round(totalKm*3), approx:true};
  } catch(e){
    return {ok:false};
  }
};

// ─── MAPA DE RUTA (Leaflet) ───────────────────────────────────
const MapaRuta = ({ base, paradas, polyline, destino }) => {
  const mapRef = useRef(null);
  const mapInstRef = useRef(null);
  const markersRef = useRef([]);
  const polyRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current) return;
    // Cargar Leaflet dinámicamente si no está cargado
    const initMap = () => {
      if (mapInstRef.current) return;
      const L = window.L;
      if (!L) return;
      const center = base?.lat ? [base.lat, base.lng] : [-32.5, -56.0];
      const map = L.map(mapRef.current, { zoomControl: true, scrollWheelZoom: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 18,
      }).addTo(map);
      map.setView(center, 10);
      mapInstRef.current = map;
    };

    if (!window.L) {
      // Cargar CSS de Leaflet
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }
      // Cargar JS de Leaflet
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = initMap;
      document.head.appendChild(script);
    } else {
      initMap();
    }
  }, []);

  // Actualizar marcadores y polilínea
  useEffect(() => {
    const map = mapInstRef.current;
    const L = window.L;
    if (!map || !L) return;

    // Limpiar marcadores anteriores
    markersRef.current.forEach(m => map.removeLayer(m));
    markersRef.current = [];
    if (polyRef.current) map.removeLayer(polyRef.current);

    const bounds = [];

    // Marcador base
    if (base?.lat) {
      const icon = L.divIcon({
        html: `<div style="background:#FF6B00;color:#fff;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid #fff;box-shadow:0 2px 8px #0008">🏠</div>`,
        iconSize: [32, 32], iconAnchor: [16, 16], className: ""
      });
      const m = L.marker([base.lat, base.lng], { icon })
        .addTo(map).bindPopup("📍 Base operativa");
      markersRef.current.push(m);
      bounds.push([base.lat, base.lng]);
    }

    // Marcadores de paradas
    paradas.forEach((p, i) => {
      if (!p.lat) return;
      const color = p.prioridad === "CRITICA" ? "#FF2040" : p.prioridad === "ALTA" ? "#FF6B00" : "#00A8FF";
      const icon = L.divIcon({
        html: `<div style="background:${color};color:#fff;border-radius:50%;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;border:2px solid #fff;box-shadow:0 2px 8px #0008">${i + 1}</div>`,
        iconSize: [30, 30], iconAnchor: [15, 15], className: ""
      });
      const m = L.marker([p.lat, p.lng], { icon })
        .addTo(map)
        .bindPopup(`<b>${p.razon_social}</b><br>${p.direccion}<br>${p.localidad}`);
      markersRef.current.push(m);
      bounds.push([p.lat, p.lng]);
    });

    // Polilínea de ruta
    if (polyline?.length > 1) {
      polyRef.current = L.polyline(
        polyline.map(p => [p.lat, p.lng]),
        { color: "#FF6B00", weight: 3, opacity: 0.8, dashArray: "6,4" }
      ).addTo(map);
    }

    // Marcador destino final (si es diferente a base)
    if (destino?.lat && destino.lat !== base?.lat) {
      const icon = L.divIcon({
        html: `<div style="background:#00D4B4;color:#fff;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid #fff;box-shadow:0 2px 8px #0008">🏁</div>`,
        iconSize: [32, 32], iconAnchor: [16, 16], className: ""
      });
      const m = L.marker([destino.lat, destino.lng], { icon })
        .addTo(map).bindPopup("🏁 Destino final");
      markersRef.current.push(m);
      bounds.push([destino.lat, destino.lng]);
    }

    // Ajustar vista
    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [30, 30] });
    }
  }, [base, paradas, polyline]);

  return (
    <div ref={mapRef} style={{
      width: "100%", height: 340,
      background: "#0a0a14",
      position: "relative",
    }}/>
  );
};

const MiRutaDelDia = ({ user, toast, perfil }) => {
  const [casos,       setCasos]      = useState([]);
  const [tecnicos,    setTecnicos]   = useState([]);
  const [tecnicoSel,  setTecnicoSel] = useState(null);
  // Base y destino
  const [baseTxt,     setBaseTxt]    = useState("");
  const [destinoTxt,  setDestinoTxt] = useState("");
  const [destinoDif,  setDestinoDif] = useState(false); // destino diferente a base
  const [base,        setBase]       = useState({lat:null,lng:null,direccion:""});
  const [destino,     setDestino]    = useState({lat:null,lng:null,direccion:""});
  // Paradas y ruta
  const [paradas,     setParadas]    = useState([]);
  const [orden,       setOrden]      = useState([]);
  const [polyline,    setPolyline]   = useState([]);
  const [rutaInfo,    setRutaInfo]   = useState(null);
  // Estados UI
  const [loadingPage, setLoadingPage]= useState(true);
  const [calculando,  setCalculando] = useState(false);
  const [dragging,    setDragging]   = useState(null);
  const [dragOver,    setDragOver]   = useState(null);
  const [editBase,    setEditBase]   = useState(false);

  const hoy = new Date().toISOString().split("T")[0];
  const esRolTecnico  = perfil?.rol === "TECNICO";
  const esRolSuperior = !esRolTecnico;

  // Guardar orden de ruta en Supabase
  const guardarOrden = async (nuevasParadas, baseOp, destinoOp, destinoDifOp) => {
    const tecId = perfil?.auth_id || perfil?.id;
    const ordenIds = nuevasParadas.map(p=>p.id);
    await supabase.from("ruta_orden").upsert({
      tecnico_id: tecId,
      fecha: hoy,
      orden_casos: ordenIds,
      base_txt: baseOp||baseTxt,
      destino_txt: destinoOp||destinoTxt,
      destino_dif: destinoDifOp!==undefined?destinoDifOp:destinoDif,
      updated_at: new Date().toISOString(),
    }, {onConflict:"tecnico_id,fecha"});
  };

  // Cargar orden guardado del día
  const cargarOrdenGuardado = async (casosActivos) => {
    const tecId = perfil?.auth_id || perfil?.id;
    const {data} = await supabase.from("ruta_orden")
      .select("*").eq("tecnico_id", tecId).eq("fecha", hoy).maybeSingle();
    if(data?.orden_casos?.length) {
      // Restaurar base y destino
      if(data.base_txt) { setBaseTxt(data.base_txt); }
      if(data.destino_txt) { setDestinoTxt(data.destino_txt); setDestinoDif(data.destino_dif||false); }
      // Reordenar casos según orden guardado
      const ordenGuardado = data.orden_casos;
      const casosOrdenados = [
        ...ordenGuardado.map(id=>casosActivos.find(c=>c.id===id)).filter(Boolean),
        ...casosActivos.filter(c=>!ordenGuardado.includes(c.id))
      ];
      return {casosOrdenados, baseTxtGuardado:data.base_txt, destinoTxtGuardado:data.destino_txt, destinoDifGuardado:data.destino_dif};
    }
    return null;
  };

  useEffect(() => { if(perfil) cargarDatos(); }, [perfil]);

  const cargarDatos = async () => {
    setLoadingPage(true);
    try {
      if(esRolSuperior) {
        const { data: tecs } = await supabase.from("usuarios").select("*")
          .eq("rol","TECNICO").eq("activo",true);
        setTecnicos(tecs||[]);
        if(tecs?.length > 0) await cargarCasosTecnico(tecs[0]);
        else setLoadingPage(false);
      } else {
        // Restaurar base desde perfil si existe
        if(perfil?.base_operativa) {
          setBaseTxt(perfil.base_operativa);
          const coords = await geocodificarDireccion(perfil.base_operativa,"","");
          setBase({...coords, direccion:perfil.base_operativa});
        }
        await cargarCasosTecnico(perfil);
      }
    } catch(e) {
      toast("Error cargando datos: "+e.message);
    } finally {
      setLoadingPage(false);
    }
  };

  const cargarCasosTecnico = async (tec) => {
    setTecnicoSel(tec);
    try {
      const tecId = tec.auth_id || tec.id;
      const { data: c } = await supabase.from("casos").select("*")
        .eq("tecnico_id", tecId)
        .not("estado","in","(FINALIZADO,CANCELADO)")
        .order("created_at", {ascending:true});
      const casosActivos = c||[];
      setCasos(casosActivos);
      if(casosActivos.length > 0) {
        // Cargar orden guardado para técnico propio
        if(tec.id===perfil?.id || tec.auth_id===perfil?.auth_id){
          const guardado = await cargarOrdenGuardado(casosActivos);
          if(guardado){
            const {casosOrdenados,baseTxtGuardado,destinoTxtGuardado,destinoDifGuardado} = guardado;
            if(baseTxtGuardado){
              setBaseTxt(baseTxtGuardado);
              const coords = await geocodificarDireccion(baseTxtGuardado,"","");
              const nuevaBase = {...coords, direccion:baseTxtGuardado};
              setBase(nuevaBase);
              if(destinoTxtGuardado){ setDestinoTxt(destinoTxtGuardado); setDestinoDif(destinoDifGuardado||false); }
              const conCoords = await Promise.all(casosOrdenados.map(async cc=>{
                const c2 = await geocodificarDireccion(cc.direccion,cc.departamento,cc.localidad);
                return {...cc,...c2};
              }));
              const validos = conCoords.filter(cc=>cc.ok&&cc.lat);
              setParadas(validos); setOrden(validos.map((_,i)=>i));
              await calcularRuta(validos, nuevaBase);
              return;
            }
          }
        }
        await geocodificarYOrdenar(casosActivos, base);
      } else {
        setParadas([]); setOrden([]); setPolyline([]); setRutaInfo(null);
      }
    } catch(e) { console.error("Error cargando casos:", e); }
  };


  const geocodificarYOrdenar = async (listaCasos, baseCoords) => {
    setCalculando(true);
    try {
      const conCoords = await Promise.all(
        listaCasos.map(async c => {
          const coords = await geocodificarDireccion(c.direccion, c.departamento, c.localidad);
          return {...c, ...coords};
        })
      );
      const validos = conCoords.filter(c => c.ok && c.lat);
      const base_c  = baseCoords?.lat ? baseCoords : {lat:-34.9, lng:-56.18};
      const ordenados = ordenarPorCercania(base_c, validos);
      setParadas(ordenados);
      setOrden(ordenados.map((_,i) => i));
      await calcularRuta(ordenados, base_c);
    } catch(e) {
      console.error("Error geocodificando:", e);
    } finally {
      setCalculando(false);
    }
  };

  const calcularRuta = async (stops, baseCoords, destinoCoords) => {
    const b = baseCoords || base;
    const d = destinoCoords || (destinoDif ? destino : b);
    if(!b?.lat || stops.length === 0) return;
    const stopsValidos = stops.filter(s => s.lat);
    const puntos = [b, ...stopsValidos, d].filter(p => p?.lat);
    const resultado = await calcularRutaORS(puntos);
    if(resultado?.ok) {
      setPolyline(resultado.polyline);
      setRutaInfo({
        km: resultado.totalKm,
        min: resultado.totalMin,
        approx: resultado.approx||false,
      });
    }
  };

  // Confirmar base operativa
  const confirmarBase = async () => {
    if(!baseTxt.trim()) return;
    setCalculando(true);
    const coords = await geocodificarDireccion(baseTxt,"","");
    if(!coords.ok) { toast("No se encontró la dirección"); setCalculando(false); return; }
    const nuevaBase = {...coords, direccion:baseTxt};
    setBase(nuevaBase);
    setEditBase(false);
    // Guardar en perfil
    await supabase.from("usuarios").update({base_operativa:baseTxt})
      .eq("auth_id", user.id);
    // Recalcular ruta con nueva base
    if(paradas.length > 0) await calcularRuta(paradas, nuevaBase);
    await guardarOrden(paradas, baseTxt);
    setCalculando(false);
    toast("✓ Base operativa guardada");
  };

  // Confirmar destino final
  const confirmarDestino = async () => {
    if(!destinoTxt.trim()) return;
    setCalculando(true);
    const coords = await geocodificarDireccion(destinoTxt,"","");
    if(!coords.ok) { toast("No se encontró la dirección"); setCalculando(false); return; }
    const nuevoDestino = {...coords, direccion:destinoTxt};
    setDestino(nuevoDestino);
    if(paradas.length > 0) await calcularRuta(paradas, base, nuevoDestino);
    setCalculando(false);
    toast("✓ Destino final configurado");
  };

  // Reordenar manualmente con drag
  const handleDragStart = (i) => setDragging(i);
  const handleDragOver = (e, i) => { e.preventDefault(); setDragOver(i); };
  const handleDrop = async (i) => {
    if(dragging === null || dragging === i) { setDragging(null); setDragOver(null); return; }
    const nuevo = [...orden];
    const [item] = nuevo.splice(dragging, 1);
    nuevo.splice(i, 0, item);
    setOrden(nuevo);
    setDragging(null); setDragOver(null);
    const nuevasParadas = nuevo.map(idx => paradas[idx]);
    setParadas(nuevasParadas);
    setOrden(nuevasParadas.map((_,i)=>i));
    await calcularRuta(nuevasParadas, base);
    await guardarOrden(nuevasParadas);
  };

  // Optimizar ruta automáticamente
  const optimizarRuta = async () => {
    setCalculando(true);
    const reordenadas = ordenarPorCercania(base?.lat ? base : {lat:-34.9,lng:-56.18}, paradas);
    setParadas(reordenadas);
    setOrden(reordenadas.map((_,i)=>i));
    await calcularRuta(reordenadas, base);
    await guardarOrden(reordenadas);
    setCalculando(false);
    toast("✓ Ruta optimizada automáticamente");
  };

  const ESTADO_COL = {ASIGNADO:B.blue, EN_PROCESO:B.yellow, PAUSADO:B.purple, RECOORDINADO:B.teal};
  const TIPO_IC = {INSTALACION:"📦", SERVICIO_TECNICO:"🔧", RETIRO:"🔄", VISITA_PROACTIVA:"👁"};

  if(loadingPage) return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"60vh",flexDirection:"column",gap:16}}>
      <Spin s={36}/>
      <div style={{fontSize:13,color:B.t3}}>Cargando módulo de ruta...</div>
    </div>
  );

  return (
    <div style={{padding:"0 0 40px"}}>
      {/* Header */}
      <div style={{marginBottom:20}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MÓDULO DE</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900}}>
          RUTA DEL DÍA
          {calculando&&<span style={{fontSize:11,color:B.orange,marginLeft:12,fontWeight:400}}>⟳ calculando...</span>}
        </h1>
      </div>

      {/* Selector de técnico (para superiores) */}
      {esRolSuperior && tecnicos.length > 0 && (
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 16px",marginBottom:16}}>
          <FL label="Ver ruta de técnico"/>
          <select className="field" value={tecnicoSel?.id||""}
            onChange={e=>{
              const tec=tecnicos.find(t=>t.id===e.target.value);
              if(tec) cargarCasosTecnico(tec);
            }}>
            {tecnicos.map(t=>(
              <option key={t.id} value={t.id}>{t.nombre} {t.apellido} — {t.empresa_codigo}</option>
            ))}
          </select>
        </div>
      )}

      {/* Configuración base y destino */}
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:16}}>
        {/* Base operativa */}
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 16px"}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:8}}>
            🏠 BASE OPERATIVA (INICIO)
          </div>
          <div style={{display:"flex",gap:8}}>
            <input className="field" style={{flex:1,fontSize:14}}
              placeholder="Ej: Rivera 1234, Montevideo"
              value={baseTxt} onChange={e=>setBaseTxt(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&confirmarBase()}/>
            <Bb label={calculando?"...":"✓"} onClick={confirmarBase}
              disabled={!baseTxt.trim()||calculando} small
              color={base.lat?B.green:B.orange}/>
          </div>
          {base.lat&&(
            <div style={{fontSize:11,color:B.green,marginTop:6,display:"flex",alignItems:"center",gap:6}}>
              ✓ Geocodificado · {base.lat.toFixed(4)}, {base.lng.toFixed(4)}
            </div>
          )}
        </div>

        {/* Destino final */}
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 16px"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
            <div style={{fontSize:10,color:B.teal,fontWeight:700,letterSpacing:".1em"}}>
              🏁 DESTINO FINAL
            </div>
            <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer",marginLeft:"auto"}}>
              <input type="checkbox" checked={destinoDif}
                onChange={e=>setDestinoDif(e.target.checked)}
                style={{accentColor:B.teal,width:14,height:14}}/>
              <span style={{fontSize:11,color:B.t2}}>Diferente a base</span>
            </label>
          </div>
          {destinoDif ? (
            <>
              <div style={{display:"flex",gap:8}}>
                <input className="field" style={{flex:1,fontSize:14}}
                  placeholder="Dirección de destino final..."
                  value={destinoTxt} onChange={e=>setDestinoTxt(e.target.value)}
                  onKeyDown={e=>e.key==="Enter"&&confirmarDestino()}/>
                <Bb label={calculando?"...":"✓"} onClick={confirmarDestino}
                  disabled={!destinoTxt.trim()||calculando} small color={B.teal}/>
              </div>
              {destino.lat&&(
                <div style={{fontSize:11,color:B.teal,marginTop:6}}>
                  ✓ Geocodificado · {destino.lat.toFixed(4)}, {destino.lng.toFixed(4)}
                </div>
              )}
            </>
          ) : (
            <div style={{fontSize:12,color:B.t3}}>
              La ruta termina en la base operativa
            </div>
          )}
        </div>
      </div>

      {/* Info de ruta */}
      {rutaInfo&&(
        <div style={{display:"flex",gap:10,marginBottom:16}}>
          {[
            {label:"DISTANCIA",val:`${rutaInfo.km} km`,color:B.orange},
            {label:"TIEMPO EST.",val:`${rutaInfo.min} min`,color:B.blue},
            {label:"PARADAS",val:paradas.length,color:B.green},
          ].map(k=>(
            <div key={k.label} style={{flex:1,background:B.card,border:`1px solid ${B.border}`,
              padding:"10px 12px",textAlign:"center"}}>
              <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".1em",marginBottom:4}}>{k.label}</div>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900,color:k.color}}>{k.val}</div>
            </div>
          ))}
        </div>
      )}
      {rutaInfo?.approx&&(
        <div style={{fontSize:10,color:B.t3,marginBottom:12,padding:"6px 12px",
          background:B.deep,border:`1px solid ${B.border}`}}>
          ⚠ Ruta aproximada (línea recta). Para rutas exactas configurá una API key de OpenRouteService.
        </div>
      )}

      {/* Mapa */}
      {paradas.length > 0 && (
        <div style={{background:B.card,border:`1px solid ${B.border}`,overflow:"hidden",marginBottom:16}}>
          <div style={{padding:"8px 14px",borderBottom:`1px solid ${B.border}`,fontSize:10,
            color:B.orange,fontWeight:700,letterSpacing:".1em"}}>◈ MAPA DE RUTA</div>
          <MapaRuta base={base} paradas={paradas} polyline={polyline} destino={destinoDif?destino:null}/>
        </div>
      )}

      {/* Lista de paradas con drag & drop */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,marginBottom:16}}>
        <div style={{padding:"10px 16px",borderBottom:`1px solid ${B.border}`,
          display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em"}}>
            ◈ ORDEN DE PARADAS ({paradas.length})
          </div>
          {paradas.length > 1&&(
            <Bb label={calculando?"CALCULANDO...":"⚡ OPTIMIZAR RUTA"} onClick={optimizarRuta}
              disabled={calculando} small/>
          )}
        </div>
        {paradas.length === 0 ? (
          <div style={{padding:40,textAlign:"center",color:B.t3}}>
            <div style={{fontSize:32,marginBottom:10}}>🗺</div>
            <div style={{fontSize:13}}>Sin casos activos para rutear</div>
            <div style={{fontSize:11,marginTop:6}}>Los casos asignados aparecerán aquí automáticamente</div>
          </div>
        ) : (
          <div>
            {/* Base */}
            <div style={{padding:"10px 16px",background:B.orangeDim,
              borderBottom:`1px solid ${B.border}`,display:"flex",gap:10,alignItems:"center"}}>
              <span style={{fontSize:18}}>🏠</span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:700,color:B.orange}}>BASE OPERATIVA</div>
                <div style={{fontSize:11,color:B.t3}}>{base.direccion||"Sin configurar"}</div>
              </div>
            </div>
            {/* Paradas */}
            {paradas.map((p, i) => (
              <div key={p.id}
                draggable
                onDragStart={()=>handleDragStart(i)}
                onDragOver={e=>handleDragOver(e,i)}
                onDrop={()=>handleDrop(i)}
                onDragEnd={()=>{setDragging(null);setDragOver(null);}}
                style={{
                  padding:"12px 16px",
                  borderBottom:`1px solid ${B.border}`,
                  display:"flex",gap:12,alignItems:"center",
                  background:dragOver===i?B.orangeDim:dragging===i?"#1a1a2a":B.card,
                  cursor:"grab",transition:"background .15s",
                  opacity:dragging===i?0.5:1,
                }}>
                {/* Número */}
                <div style={{
                  width:32,height:32,borderRadius:"50%",flexShrink:0,
                  background:({CRITICA:"#FF2040",ALTA:"#FF6B00",MEDIA:"#00A8FF",BAJA:"#00E87A"})[p.prioridad]||B.t3,
                  display:"flex",alignItems:"center",justifyContent:"center",
                  fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:900,color:"#050507",
                }}>
                  {i+1}
                </div>
                {/* Datos */}
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:700,color:B.t1,
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                    {TIPO_IC[p.tipo_proceso]||"◈"} {p.razon_social}
                  </div>
                  <div style={{fontSize:11,color:B.t2,marginTop:2}}>
                    📍 {p.direccion}{p.localidad?` · ${p.localidad}`:""}
                  </div>
                  <div style={{display:"flex",gap:8,marginTop:4,flexWrap:"wrap"}}>
                    <Tg label={p.estado} color={ESTADO_COL[p.estado]||B.t3}/>
                    {p.franja_horaria&&<span style={{fontSize:10,color:"#CC7700",fontWeight:600}}>🕐 {p.franja_horaria}</span>}
                    {!p.lat&&<span style={{fontSize:10,color:B.red}}>⚠ Sin coordenadas</span>}
                  </div>
                </div>
                {/* Handle drag */}
                <div style={{color:B.t3,fontSize:18,flexShrink:0,cursor:"grab"}}>⠿</div>
              </div>
            ))}
            {/* Destino */}
            <div style={{padding:"10px 16px",background:destinoDif&&destino.lat?"#001a1a":B.deep,
              display:"flex",gap:10,alignItems:"center"}}>
              <span style={{fontSize:18}}>🏁</span>
              <div style={{flex:1}}>
                <div style={{fontSize:12,fontWeight:700,color:B.teal}}>DESTINO FINAL</div>
                <div style={{fontSize:11,color:B.t3}}>
                  {destinoDif&&destino.lat ? destino.direccion : base.direccion||"Base operativa"}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Instrucciones drag */}
      {paradas.length > 1&&(
        <div style={{fontSize:11,color:B.t3,textAlign:"center",padding:"8px 0"}}>
          ⠿ Arrastrá las paradas para reordenarlas manualmente
        </div>
      )}
    </div>
  );
};

// ─── COMUNICACIONES ──────────────────────────────────────
// ─── CHAT — subcomponentes externos para evitar re-renders ──
// ── CHAT INPUT — componente completamente independiente ─────
const ChatInput = ({ onEnviar }) => {
  const [texto, setTexto] = useState("");
  const ref = useRef(null);

  const enviar = () => {
    const t = texto.trim();
    if(!t) return;
    onEnviar(t);
    setTexto("");
    // Mantener foco sin causar re-render del padre
    requestAnimationFrame(()=>ref.current?.focus());
  };

  return (
    <div style={{
      padding:"10px 12px",
      borderTop:"2px solid #1a1a1a",
      display:"flex",gap:8,
      background:"#0A0A0F",
      flexShrink:0,
      // Evitar que el teclado de Android desplace el contenido
      position:"relative",
      zIndex:1,
    }}>
      <textarea
        ref={ref}
        rows={1}
        style={{
          flex:1,fontSize:16,padding:"12px 14px",
          background:"#141420",
          border:"2px solid #2a2a2a",
          color:"#fff",borderRadius:8,
          outline:"none",fontFamily:"inherit",
          resize:"none",lineHeight:1.4,
          maxHeight:100,overflowY:"auto",
          WebkitUserSelect:"text",
          // Evitar zoom en iOS/Android al enfocar
          fontSize:"16px",
        }}
        placeholder="Escribí un mensaje..."
        value={texto}
        onChange={e=>{
          setTexto(e.target.value);
          // Auto-resize
          e.target.style.height="auto";
          e.target.style.height=Math.min(e.target.scrollHeight,100)+"px";
        }}
        onKeyDown={e=>{
          if(e.key==="Enter"&&!e.shiftKey){
            e.preventDefault();
            enviar();
          }
        }}
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        enterKeyHint="send"
      />
      <button
        onClick={enviar}
        disabled={!texto.trim()}
        style={{
          padding:"0 20px",
          background:texto.trim()?"#FF6B00":"#1a1a1a",
          border:`2px solid ${texto.trim()?"#FF6B00":"#2a2a2a"}`,
          cursor:texto.trim()?"pointer":"not-allowed",
          color:texto.trim()?"#050507":"#444",
          fontWeight:900,fontSize:22,
          borderRadius:8,flexShrink:0,
          minWidth:54,alignSelf:"flex-end",
          minHeight:48,
        }}>
        ➤
      </button>
    </div>
  );
};

// ── CHAT MENSAJES — componente completamente independiente ──
const ChatMensajes = ({ mensajes, usuarios, miId }) => {
  const endRef = useRef(null);
  const ROL_C = {DIRECTOR:"#FF6B00",REGIONAL:"#00A8FF",SUPERVISOR:"#9B6DFF",TECNICO:"#00E87A"};
  useEffect(()=>{
    endRef.current?.scrollIntoView({behavior:"smooth"});
  },[mensajes]);
  return (
    <div style={{flex:1,overflowY:"auto",padding:14,
      display:"flex",flexDirection:"column",gap:10}}>
      {mensajes.length===0&&(
        <div style={{textAlign:"center",color:"#555",padding:40,fontSize:13}}>
          ¡Empezá la conversación!
        </div>
      )}
      {mensajes.map(m=>{
        const esMio = m.autor_id===miId;
        const usu   = usuarios.find(u=>u.id===m.autor_id);
        const col   = ROL_C[usu?.rol]||"#555";
        return(
          <div key={m.id} style={{display:"flex",
            justifyContent:esMio?"flex-end":"flex-start",gap:8}}>
            {!esMio&&(
              <div style={{width:30,height:30,borderRadius:"50%",flexShrink:0,
                background:`${col}22`,border:`1px solid ${col}`,
                display:"flex",alignItems:"center",justifyContent:"center",
                fontSize:11,fontWeight:900,color:col,alignSelf:"flex-end"}}>
                {(m.autor_nombre||"?")[0]}
              </div>
            )}
            <div style={{maxWidth:"75%"}}>
              {!esMio&&<div style={{fontSize:10,color:col,fontWeight:700,
                marginBottom:3,paddingLeft:4}}>
                {m.autor_nombre||m.autor_email}
              </div>}
              <div style={{padding:"10px 14px",
                background:esMio?"#FF6B0033":"#0e0e14",
                border:`1px solid ${esMio?"#FF6B0055":"#2a2a2a"}`,
                borderRadius:esMio?"16px 16px 4px 16px":"16px 16px 16px 4px",
                fontSize:15,color:"#ccc",lineHeight:1.5,
                opacity:m.id?.startsWith("tmp_")?0.7:1}}>
                {m.texto}
              </div>
              <div style={{fontSize:9,color:"#555",marginTop:3,
                textAlign:esMio?"right":"left",paddingLeft:4,paddingRight:4}}>
                {new Date(m.created_at).toLocaleTimeString("es-UY",
                  {hour:"2-digit",minute:"2-digit",hour12:false})}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={endRef}/>
    </div>
  );
};

// ── LISTA DE CANALES — componente externo ───────────────────
const ChatListaCanales = ({canales,canalAct,noLeidos,onAbrirCanal}) => {
  const totalNL = Object.values(noLeidos).reduce((a,b)=>a+b,0);
  const ROL_C   = {DIRECTOR:"#FF6B00",REGIONAL:"#00A8FF",SUPERVISOR:"#9B6DFF",TECNICO:"#00E87A"};
  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%"}}>
      <div style={{padding:"14px 16px",borderBottom:"1px solid #1a1a1a",
        background:"#0A0A0F",flexShrink:0}}>
        <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,color:"#FF6B00"}}>
          💬 COMUNICACIONES
          {totalNL>0&&<span style={{marginLeft:8,background:"#FF2040",color:"#fff",
            borderRadius:10,padding:"1px 7px",fontSize:11,fontWeight:900}}>{totalNL}</span>}
        </div>
        <div style={{fontSize:10,color:"#555",marginTop:2}}>{canales.length} canales</div>
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {canales.filter(c=>c.tipo==="grupo").length>0&&(
          <div>
            <div style={{padding:"8px 14px 4px",fontSize:9,color:"#555",
              fontWeight:700,letterSpacing:".1em"}}>GRUPOS</div>
            {canales.filter(c=>c.tipo==="grupo").map(c=>{
              const nl=noLeidos[c.id]||0;
              const activo=canalAct?.id===c.id;
              return(
                <button key={c.id} onClick={()=>onAbrirCanal(c)}
                  style={{width:"100%",padding:"12px 16px",textAlign:"left",
                    background:activo?"#1a0a00":"transparent",border:"none",
                    borderLeft:`3px solid ${activo?"#FF6B00":"transparent"}`,
                    cursor:"pointer",display:"flex",alignItems:"center",gap:12}}>
                  <div style={{width:40,height:40,borderRadius:"50%",flexShrink:0,
                    background:c.color+"22",border:`2px solid ${c.color}`,
                    display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>🏢</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:700,color:activo?"#FF6B00":"#ccc",
                      overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.nombre}</div>
                    <div style={{fontSize:10,color:"#555"}}>{c.miembros} miembros</div>
                  </div>
                  {nl>0&&<span style={{background:"#FF6B00",color:"#050507",
                    borderRadius:10,padding:"2px 7px",fontSize:11,fontWeight:900}}>{nl}</span>}
                </button>
              );
            })}
          </div>
        )}
        {canales.filter(c=>c.tipo==="privado").length>0&&(
          <div>
            <div style={{padding:"8px 14px 4px",fontSize:9,color:"#555",
              fontWeight:700,letterSpacing:".1em"}}>MENSAJES DIRECTOS</div>
            {canales.filter(c=>c.tipo==="privado").map(c=>{
              const nl=noLeidos[c.id]||0;
              const activo=canalAct?.id===c.id;
              const col=ROL_C[c.contraparte?.rol]||"#555";
              const ini=`${(c.contraparte?.nombre||"?")[0]}${(c.contraparte?.apellido||"?")[0]}`.toUpperCase();
              return(
                <button key={c.id} onClick={()=>onAbrirCanal(c)}
                  style={{width:"100%",padding:"12px 16px",textAlign:"left",
                    background:activo?"#1a0a00":"transparent",border:"none",
                    borderLeft:`3px solid ${activo?"#FF6B00":"transparent"}`,
                    cursor:"pointer",display:"flex",alignItems:"center",gap:12}}>
                  <div style={{position:"relative",flexShrink:0}}>
                    <div style={{width:40,height:40,borderRadius:"50%",
                      background:`${col}22`,border:`2px solid ${col}`,
                      display:"flex",alignItems:"center",justifyContent:"center",
                      fontSize:13,fontWeight:900,color:col,fontFamily:"'Orbitron',sans-serif"}}>{ini}</div>
                    {nl>0&&<span style={{position:"absolute",top:-4,right:-4,
                      background:"#FF2040",color:"#fff",borderRadius:"50%",
                      width:18,height:18,fontSize:10,fontWeight:900,
                      display:"flex",alignItems:"center",justifyContent:"center"}}>
                      {nl>9?"9+":nl}</span>}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:nl>0?700:600,
                      color:activo?"#FF6B00":nl>0?"#ccc":"#888",
                      overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.nombre}</div>
                    <div style={{fontSize:10,color:"#555"}}>{c.subtitulo}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {canales.length===0&&(
          <div style={{padding:24,textAlign:"center",color:"#555",fontSize:12}}>Sin canales</div>
        )}
      </div>
    </div>
  );
};

// ── COMUNICACIONES — solo orquesta, no define subcomponentes ─
const Comunicaciones=({user,perfil,toast,onLeer})=>{
  const [canales,   setCanales]   = useState([]);
  const [canalAct,  setCanalAct]  = useState(null);
  const [mensajes,  setMensajes]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [usuarios,  setUsuarios]  = useState([]);
  const [noLeidos,  setNoLeidos]  = useState({});
  const [vistaMovil,setVistaMovil]= useState(()=>{
    // Restaurar vista al refrescar
    try{ return localStorage.getItem(`boolean_chat_vista_${perfil?.id}`)||"lista"; }
    catch{ return "lista"; }
  });
  const [canalActId, setCanalActId] = useState(()=>{
    try{ return localStorage.getItem(`boolean_chat_canal_${perfil?.id}`)||null; }
    catch{ return null; }
  });
  const subRef = useRef(null);
  const canalActRef = useRef(null); // track current canal for filtering
  const isMobile = useMobile();

  // Suscripción GLOBAL única — filtra por canal activo en el cliente
  useEffect(()=>{
    const sub = supabase.channel("chat_global_boolean")
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"mensajes_chat"},
        payload=>{
          const canalActual = canalActRef.current;
          if(!canalActual) return;
          if(payload.new.canal_id !== canalActual.id) return;
          setMensajes(prev=>{
            // Evitar duplicados
            if(prev.find(m=>m.id===payload.new.id)) return prev;
            // Reemplazar mensaje optimista si tiene el mismo texto y autor
            const filtrado = prev.filter(m=>
              !(m.id?.startsWith("tmp_") &&
                m.texto===payload.new.texto &&
                m.autor_id===payload.new.autor_id)
            );
            return [...filtrado, payload.new];
          });
          marcarLeido(canalActual.id);
        }
      ).subscribe();
    subRef.current = sub;
    return ()=>{ supabase.removeChannel(sub); };
  },[]);

  const rol     = perfil?.rol;
  const empresa = perfil?.empresa_codigo;
  const miId    = perfil?.id;
  const miNombre= `${perfil?.nombre||""} ${perfil?.apellido||""}`.trim();

  useEffect(()=>{
    supabase.from("usuarios").select("*").eq("activo",true)
      .then(({data})=>setUsuarios(data||[]));
    // Resetear badge al entrar al chat
    if(onLeer) onLeer();
  },[]);

  useEffect(()=>{
    if(!perfil||!usuarios.length) return;
    construirCanales();
  },[perfil,usuarios]);

  const canalPrivadoId=(id1,id2)=>`privado_${[id1,id2].sort().join("_")}`;

  const construirCanales=()=>{
    const lista=[];
    if(rol==="DIRECTOR"){
      EMPRESAS.forEach(e=>{
        const mb=usuarios.filter(u=>u.empresa_codigo===e.codigo);
        if(mb.length>0) lista.push({id:`grupo_${e.codigo}`,tipo:"grupo",
          nombre:`🏢 Equipo ${e.nombre}`,empresa:e.codigo,color:e.color,miembros:mb.length});
      });
    } else {
      const empData=EMPRESAS.find(e=>e.codigo===empresa);
      const mb=usuarios.filter(u=>u.empresa_codigo===empresa);
      if(mb.length>0) lista.push({id:`grupo_${empresa}`,tipo:"grupo",
        nombre:`🏢 Equipo ${empData?.nombre||empresa}`,
        empresa,color:empData?.color||"#FF6B00",miembros:mb.length});
    }
    if(rol==="DIRECTOR"){
      usuarios.filter(u=>u.rol==="REGIONAL").forEach(reg=>{
        lista.push({id:canalPrivadoId(miId,reg.id),tipo:"privado",
          nombre:`${reg.nombre} ${reg.apellido}`,
          subtitulo:`Regional · ${reg.empresa_codigo}`,contraparte:reg});
      });
    }
    if(rol==="REGIONAL"){
      const dir=usuarios.find(u=>u.rol==="DIRECTOR");
      if(dir) lista.push({id:canalPrivadoId(miId,dir.id),tipo:"privado",
        nombre:`${dir.nombre} ${dir.apellido}`,subtitulo:"Director Operativo",contraparte:dir});
      usuarios.filter(u=>u.rol==="SUPERVISOR"&&u.empresa_codigo===empresa).forEach(sup=>{
        lista.push({id:canalPrivadoId(miId,sup.id),tipo:"privado",
          nombre:`${sup.nombre} ${sup.apellido}`,subtitulo:"Supervisor",contraparte:sup});
      });
    }
    if(rol==="SUPERVISOR"){
      const reg=usuarios.find(u=>u.rol==="REGIONAL"&&u.empresa_codigo===empresa);
      if(reg) lista.push({id:canalPrivadoId(miId,reg.id),tipo:"privado",
        nombre:`${reg.nombre} ${reg.apellido}`,subtitulo:"Representante Regional",contraparte:reg});
      usuarios.filter(u=>u.rol==="TECNICO"&&u.supervisor_id===miId).forEach(tec=>{
        lista.push({id:canalPrivadoId(miId,tec.id),tipo:"privado",
          nombre:`${tec.nombre} ${tec.apellido}`,subtitulo:"Técnico de campo",contraparte:tec});
      });
    }
    if(rol==="TECNICO"){
      const sup=usuarios.find(u=>u.id===perfil?.supervisor_id);
      if(sup) lista.push({id:canalPrivadoId(miId,sup.id),tipo:"privado",
        nombre:`${sup.nombre} ${sup.apellido}`,subtitulo:"Tu Supervisor",contraparte:sup});
    }
    setCanales(lista);
    cargarNoLeidos(lista);
    setLoading(false);
    // Restaurar canal activo si existía
    if(canalActId){
      const canalGuardado = lista.find(c=>c.id===canalActId);
      if(canalGuardado){
        setTimeout(()=>abrirCanal(canalGuardado), 100);
      }
    }
  };

  const cargarNoLeidos=async(lista)=>{
    const key=`boolean_chat_leido_${miId}`;
    let ul={};
    try{ ul=JSON.parse(localStorage.getItem(key)||"{}"); }catch{}
    const counts={};
    for(const c of lista){
      const {count}=await supabase.from("mensajes_chat")
        .select("*",{count:"exact",head:true})
        .eq("canal_id",c.id).neq("autor_id",miId)
        .gt("created_at",ul[c.id]||"2000-01-01");
      counts[c.id]=count||0;
    }
    setNoLeidos(counts);
  };

  const marcarLeido=(canalId)=>{
    const key=`boolean_chat_leido_${miId}`;
    let ul={};
    try{ ul=JSON.parse(localStorage.getItem(key)||"{}"); }catch{}
    ul[canalId]=new Date().toISOString();
    try{ localStorage.setItem(key,JSON.stringify(ul)); }catch{}
    setNoLeidos(prev=>({...prev,[canalId]:0}));
  };

  const abrirCanal=async(canal)=>{
    setCanalAct(canal);
    canalActRef.current = canal; // actualizar ref para filtro realtime
    setCanalActId(canal.id);
    if(isMobile) setVistaMovil("chat");
    try{
      localStorage.setItem(`boolean_chat_canal_${miId}`, canal.id);
      localStorage.setItem(`boolean_chat_vista_${miId}`, "chat");
    }catch{}
    // Cargar mensajes históricos
    const {data}=await supabase.from("mensajes_chat")
      .select("*").eq("canal_id",canal.id)
      .order("created_at",{ascending:true}).limit(100);
    setMensajes(data||[]);
    marcarLeido(canal.id);
  };

  const enviarMensaje=async(texto)=>{
    if(!canalAct) return;
    const msg={canal_id:canalAct.id,tipo_canal:canalAct.tipo,
      autor_id:miId,autor_email:user?.email,
      autor_nombre:miNombre,texto,
      created_at:new Date().toISOString()};
    setMensajes(prev=>[...prev,{...msg,id:`tmp_${Date.now()}`}]);
    await supabase.from("mensajes_chat").insert(msg);
  };

  if(loading) return <div style={{display:"flex",alignItems:"center",
    justifyContent:"center",height:"60vh"}}><Spin s={36}/></div>;

  if(isMobile){
    if(vistaMovil==="lista") return (
      <div style={{height:"calc(100vh - 70px)",overflow:"hidden"}}>
        <ChatListaCanales canales={canales} canalAct={canalAct}
          noLeidos={noLeidos} onAbrirCanal={abrirCanal}/>
      </div>
    );
    return (
      <div style={{
        position:"fixed",top:0,left:0,right:0,bottom:0,
        display:"flex",flexDirection:"column",
        background:"#050507",zIndex:250,
      }}>
        {/* Header fijo arriba */}
        <div style={{
          padding:"12px 16px",borderBottom:"1px solid #1a1a1a",
          display:"flex",alignItems:"center",gap:12,
          background:"#0A0A0F",flexShrink:0,
          paddingTop:"max(12px, env(safe-area-inset-top))",
        }}>
          <button onClick={()=>{
            setVistaMovil("lista");setCanalAct(null);setCanalActId(null);
            try{
              localStorage.setItem(`boolean_chat_vista_${miId}`,"lista");
              localStorage.removeItem(`boolean_chat_canal_${miId}`);
            }catch{}
          }} style={{
            background:"linear-gradient(180deg,#FF6B00EE 0%,#FF6B00 60%,#CC5500 100%)",
            border:"1px solid #FF6B00",
            color:"#050507",cursor:"pointer",padding:"10px 16px",
            fontSize:16,borderRadius:2,flexShrink:0,fontWeight:700,
            fontFamily:"'Orbitron',sans-serif",
            boxShadow:"0 1px 0 rgba(255,255,255,0.15) inset,0 -2px 0 rgba(0,0,0,0.35) inset,0 4px 12px rgba(255,107,0,0.2),0 2px 4px rgba(0,0,0,0.5)",
          }}>←</button>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700,color:"#ccc",
              overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
              {canalAct?.nombre}
            </div>
            <div style={{fontSize:10,color:"#555"}}>
              {canalAct?.tipo==="grupo"
                ?`${canalAct?.miembros} miembros`
                :canalAct?.subtitulo}
            </div>
          </div>
        </div>

        {/* Mensajes — área scrolleable */}
        <div style={{flex:1,overflowY:"auto",
          paddingBottom:"80px", // espacio para el input fijo
        }}>
          <ChatMensajes mensajes={mensajes} usuarios={usuarios} miId={miId}/>
        </div>

        {/* Input FIJO en la parte inferior — siempre visible sobre el teclado */}
        <div style={{
          position:"fixed",
          bottom:0,left:0,right:0,
          padding:"8px 12px",
          paddingBottom:"max(8px, env(safe-area-inset-bottom))",
          borderTop:"2px solid #1a1a1a",
          background:"#0A0A0F",
          zIndex:260,
          display:"flex",gap:8,
        }}>
          <textarea
            rows={1}
            style={{
              flex:1,fontSize:16,padding:"12px 14px",
              background:"#141420",
              border:"2px solid #333",
              color:"#fff",borderRadius:8,
              outline:"none",fontFamily:"inherit",
              resize:"none",lineHeight:1.4,
              maxHeight:120,overflowY:"auto",
              // Crítico para Android — evita zoom y pérdida de foco
              fontSize:"16px",
              touchAction:"manipulation",
            }}
            placeholder="Escribí un mensaje..."
            onChange={e=>{
              // Usar ref local
              e.target.style.height="auto";
              e.target.style.height=Math.min(e.target.scrollHeight,120)+"px";
            }}
            onKeyDown={e=>{
              if(e.key==="Enter"&&!e.shiftKey){
                e.preventDefault();
                const val=e.target.value.trim();
                if(val){ enviarMensaje(val); e.target.value=""; e.target.style.height="auto"; }
              }
            }}
            onBlur={e=>{
              // En Android el blur puede ser del teclado — no perder el valor
              e.preventDefault();
            }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            enterKeyHint="send"
          />
          <button
            onTouchEnd={e=>{
              e.preventDefault();
              // Usar el textarea hermano
              const ta=e.currentTarget.previousSibling;
              const val=ta?.value?.trim();
              if(val){ enviarMensaje(val); ta.value=""; ta.style.height="auto"; ta.focus(); }
            }}
            onClick={e=>{
              const ta=e.currentTarget.previousSibling;
              const val=ta?.value?.trim();
              if(val){ enviarMensaje(val); ta.value=""; ta.style.height="auto"; }
            }}
            style={{
              padding:"0 18px",
              background:"#FF6B00",
              border:"none",
              cursor:"pointer",
              color:"#050507",
              fontWeight:900,fontSize:22,
              borderRadius:8,flexShrink:0,
              minWidth:54,minHeight:48,
              alignSelf:"flex-end",
              touchAction:"manipulation",
            }}>
            ➤
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{display:"flex",height:"calc(100vh - 120px)",
      border:"1px solid #1a1a1a",background:"#050507"}}>
      <div style={{width:280,flexShrink:0,borderRight:"1px solid #1a1a1a"}}>
        <ChatListaCanales canales={canales} canalAct={canalAct}
          noLeidos={noLeidos} onAbrirCanal={abrirCanal}/>
      </div>
      <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
        {canalAct ? (
          <>
            <div style={{padding:"12px 16px",borderBottom:"1px solid #1a1a1a",
              background:"#0A0A0F",flexShrink:0}}>
              <div style={{fontSize:14,fontWeight:700,color:"#ccc"}}>{canalAct?.nombre}</div>
              <div style={{fontSize:10,color:"#555"}}>
                {canalAct?.tipo==="grupo"?`${canalAct?.miembros} miembros`:canalAct?.subtitulo}
              </div>
            </div>
            <ChatMensajes mensajes={mensajes} usuarios={usuarios} miId={miId}/>
            <ChatInput onEnviar={enviarMensaje}/>
          </>
        ) : (
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",
            height:"100%",flexDirection:"column",gap:14,color:"#555"}}>
            <div style={{fontSize:48}}>💬</div>
            <div style={{fontSize:14}}>Seleccioná un canal para comenzar</div>
          </div>
        )}
      </div>
    </div>
  );
};

const Usuarios=({user,perfil,toast,casos})=>{
  const [usuarios,   setUsuarios]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [showForm,   setShowForm]   = useState(false);
  const [editUser,   setEditUser]   = useState(null); // null = nuevo, obj = editar
  const [saving,     setSaving]     = useState(false);
  const [filtroEmp,  setFiltroEmp]  = useState("");
  const [filtroRol,  setFiltroRol]  = useState("");
  const [busqueda,   setBusqueda]   = useState("");
  const [tab,        setTab]        = useState("usuarios"); // usuarios | equipos
  const [equiposDB,  setEquiposDB]  = useState([]); // filas de tabla empresas
  const [editEquipo, setEditEquipo] = useState(null); // codigo del equipo en edición

  const esDirector  = perfil?.rol==="DIRECTOR";
  const esRegional  = perfil?.rol==="REGIONAL";
  const esSupervisor= perfil?.rol==="SUPERVISOR";
  const puedeEditar = esDirector||esRegional;

  const FORM_INIT = {
    nombre:"", apellido:"", email:"", password:"",
    rol:"TECNICO", empresa_codigo:perfil?.empresa_codigo||"",
    supervisor_id:"", activo:true, departamentos:[], subzonas:[],
  };
  const [form, setForm] = useState(FORM_INIT);
  const sf = (k,v) => setForm(p=>({...p,[k]:v}));

  useEffect(()=>{ cargar(); },[]);

  const cargar = async()=>{
    setLoading(true);
    let q = supabase.from("usuarios").select("*").order("empresa_codigo").order("rol").order("nombre");
    if(esRegional) q = q.eq("empresa_codigo", perfil?.empresa_codigo);
    if(esSupervisor) q = q.eq("empresa_codigo", perfil?.empresa_codigo);
    const {data} = await q;
    setUsuarios(data||[]);
    // Cargar equipos (tabla empresas) con departamentos, escudo y lema
    const {data:emps} = await supabase.from("empresas").select("*");
    setEquiposDB(emps||[]);
    setLoading(false);
  };

  const abrirNuevo = ()=>{
    setForm({...FORM_INIT, empresa_codigo:esRegional?perfil?.empresa_codigo:""});
    setEditUser(null);
    setShowForm(true);
  };

  const abrirEditar = (u)=>{
    setForm({
      nombre:u.nombre||"", apellido:u.apellido||"",
      email:u.email||"", password:"",
      rol:u.rol||"TECNICO",
      empresa_codigo:u.empresa_codigo||"",
      supervisor_id:u.supervisor_id||"",
      activo:u.activo!==false,
      departamentos:u.departamentos||[],
      subzonas:u.subzonas||[],
    });
    setEditUser(u);
    setShowForm(true);
  };

  const guardar = async()=>{
    if(!form.nombre||!form.apellido||!form.email||!form.empresa_codigo){
      toast("Completá todos los campos obligatorios"); return;
    }
    if(!editUser && !form.password){
      toast("La contraseña es obligatoria para usuarios nuevos"); return;
    }
    setSaving(true);
    try {
      if(editUser){
        // Editar usuario existente
        const {error} = await supabase.from("usuarios").update({
          nombre:form.nombre, apellido:form.apellido,
          rol:form.rol, empresa_codigo:form.empresa_codigo,
          supervisor_id:form.supervisor_id||null,
          activo:form.activo,
          departamentos:form.departamentos||[],
          subzonas:form.subzonas||[],
          updated_at:new Date().toISOString(),
        }).eq("id",editUser.id);
        if(error){ toast("Error: "+error.message); return; }
        // Resetear contraseña si se ingresó una nueva
        if(form.password.trim()){
          const res = await fetch(`https://mvavxxhjazwfovjvjnbm.supabase.co/auth/v1/admin/users/${editUser.auth_id}`,{
            method:"PUT",
            headers:{"Content-Type":"application/json",
              "apikey":import.meta.env.VITE_SUPABASE_ANON_KEY,
              "Authorization":`Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`},
            body:JSON.stringify({password:form.password}),
          });
          if(!res.ok) toast("Usuario actualizado pero no se pudo cambiar la contraseña");
        }
        toast("✓ Usuario actualizado");
      } else {
        // Crear usuario nuevo en Supabase Auth
        const {data:authData, error:authError} = await supabase.auth.admin?.createUser?.({
          email:form.email, password:form.password, email_confirm:true,
        }) || {};

        if(authError){ toast("Error creando auth: "+authError.message); return; }

        const authId = authData?.user?.id;
        if(!authId){ toast("No se pudo obtener el ID del usuario"); return; }

        const {error} = await supabase.from("usuarios").insert({
          id:authId, auth_id:authId,
          email:form.email, nombre:form.nombre, apellido:form.apellido,
          rol:form.rol, empresa_codigo:form.empresa_codigo,
          supervisor_id:form.supervisor_id||null,
          departamentos:form.departamentos||[],
          subzonas:form.subzonas||[],
          activo:true, created_at:new Date().toISOString(),
        });
        if(error){ toast("Error: "+error.message); return; }
        toast("✓ Usuario creado");
      }
      await cargar();
      setShowForm(false);
    } catch(e){
      toast("Error: "+e.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActivo = async(u)=>{
    await supabase.from("usuarios").update({activo:!u.activo}).eq("id",u.id);
    await cargar();
    toast(u.activo?"Usuario desactivado":"Usuario activado");
  };

  const ROL_COLOR = {DIRECTOR:"#FF6B00",REGIONAL:"#00A8FF",SUPERVISOR:"#9B6DFF",TECNICO:"#00E87A"};
  const supervisores = usuarios.filter(u=>u.rol==="SUPERVISOR"&&u.empresa_codigo===form.empresa_codigo);

  const usuariosFiltrados = usuarios.filter(u=>{
    if(filtroEmp && u.empresa_codigo!==filtroEmp) return false;
    if(filtroRol && u.rol!==filtroRol) return false;
    if(busqueda){
      const b=busqueda.toLowerCase();
      if(!`${u.nombre} ${u.apellido} ${u.email}`.toLowerCase().includes(b)) return false;
    }
    return true;
  });

  // Agrupar por empresa
  const porEmpresa = {};
  usuariosFiltrados.forEach(u=>{
    if(!porEmpresa[u.empresa_codigo]) porEmpresa[u.empresa_codigo]=[];
    porEmpresa[u.empresa_codigo].push(u);
  });

  if(showForm) return (
    <div style={{maxWidth:520}}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:28}}>
        <BtnVolver onClick={()=>setShowForm(false)}/>
        <div>
          <div style={{fontSize:9,color:B.t3,letterSpacing:".18em"}}>
            {editUser?"EDITAR":"NUEVO"} USUARIO
          </div>
          <h2 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900,margin:0}}>
            {editUser?`${editUser.nombre} ${editUser.apellido}`:"Crear Usuario"}
          </h2>
        </div>
      </div>

      <div style={{display:"flex",flexDirection:"column",gap:14}}>
        {/* Nombre y Apellido */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
          <div><FL label="Nombre" req/>
            <input className="field" value={form.nombre} onChange={e=>sf("nombre",e.target.value)} placeholder="Ej: Juan"/></div>
          <div><FL label="Apellido" req/>
            <input className="field" value={form.apellido} onChange={e=>sf("apellido",e.target.value)} placeholder="Ej: García"/></div>
        </div>

        {/* Email */}
        {!editUser&&(
          <div><FL label="Email" req/>
            <input className="field" type="email" value={form.email}
              onChange={e=>sf("email",e.target.value)} placeholder="usuario@empresa.com"/></div>
        )}

        {/* Contraseña */}
        <div><FL label={editUser?"Nueva Contraseña (opcional)":"Contraseña"} req={!editUser}/>
          <input className="field" type="password" value={form.password}
            onChange={e=>sf("password",e.target.value)}
            placeholder={editUser?"Dejá vacío para no cambiar":"Mínimo 6 caracteres"}/></div>

        {/* Rol y Empresa */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
          <div><FL label="Rol" req/>
            <select className="field" value={form.rol} onChange={e=>sf("rol",e.target.value)}>
              {(esDirector?["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"]:["SUPERVISOR","TECNICO"]).map(r=>(
                <option key={r} value={r}>{r}</option>
              ))}
            </select></div>
          <div><FL label="Empresa" req/>
            <select className="field" value={form.empresa_codigo}
              onChange={e=>{sf("empresa_codigo",e.target.value);sf("supervisor_id","");}}
              disabled={esRegional}>
              <option value="">Seleccioná...</option>
              {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
            </select></div>
        </div>

        {/* Supervisor — solo si es Técnico */}
        {form.rol==="TECNICO"&&form.empresa_codigo&&(
          <div><FL label="Supervisor"/>
            <select className="field" value={form.supervisor_id} onChange={e=>sf("supervisor_id",e.target.value)}>
              <option value="">Sin supervisor asignado</option>
              {supervisores.map(s=>(
                <option key={s.id} value={s.id}>{s.nombre} {s.apellido}</option>
              ))}
            </select></div>
        )}

        {/* Zonas operativas — solo Técnico/Supervisor, limitadas al equipo */}
        {["TECNICO","SUPERVISOR"].includes(form.rol)&&form.empresa_codigo&&(()=>{
          const equipoDB = equiposDB.find(e=>e.codigo===form.empresa_codigo);
          const habilitados = equipoDB?.departamentos||[];
          if(habilitados.length===0) return (
            <div style={{padding:"12px 16px",background:B.card,border:`1px solid ${B.border}`,
              fontSize:12,color:B.t3,lineHeight:1.6}}>
              ⚠ El equipo <strong style={{color:B.orange}}>{form.empresa_codigo}</strong> no tiene
              zonas operativas habilitadas. Configuralas primero en la pestaña EQUIPOS.
            </div>
          );
          // Zonas con subzonas que el técnico tiene seleccionadas
          const zonasConSubzonas = (form.departamentos||[]).filter(z=>SUBZONAS[z]);
          return (
            <>
            <div>
              <FL label={`Zonas donde opera (habilitadas en ${form.empresa_codigo})`}/>
              <div style={{display:"flex",flexWrap:"wrap",gap:8,padding:"12px",
                background:B.card,border:`1px solid ${B.border}`}}>
                {habilitados.map(d=>{
                  const on = (form.departamentos||[]).includes(d);
                  return (
                    <label key={d} style={{display:"flex",alignItems:"center",gap:6,
                      padding:"6px 12px",cursor:"pointer",borderRadius:2,
                      background:on?B.orangeDim:B.deep,
                      border:`1px solid ${on?B.orange:B.border}`,
                      transition:"all .15s"}}>
                      <input type="checkbox" checked={on}
                        onChange={()=>{
                          const cur = form.departamentos||[];
                          const next = on?cur.filter(x=>x!==d):[...cur,d];
                          sf("departamentos", next);
                          // Limpiar subzonas de zonas deseleccionadas
                          if(on&&SUBZONAS[d]){
                            const subsDeZona = Object.keys(SUBZONAS[d]);
                            sf("subzonas",(form.subzonas||[]).filter(s=>!subsDeZona.includes(s)));
                          }
                        }}
                        style={{accentColor:B.orange,width:14,height:14}}/>
                      <span style={{fontSize:12,fontWeight:600,color:on?B.orange:B.t2}}>{d}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            {/* Subzonas — cuando el técnico opera en Montevideo o Canelones Metropolitana */}
            {zonasConSubzonas.map(zona=>(
              <div key={zona}>
                <FL label={`Subzonas de ${zona}`}/>
                <div style={{display:"flex",flexDirection:"column",gap:6,padding:"12px",
                  background:B.card,border:`1px solid ${B.teal}33`,borderLeft:`3px solid ${B.teal}`}}>
                  {Object.entries(SUBZONAS[zona]).map(([sub,locs])=>{
                    const on = (form.subzonas||[]).includes(sub);
                    return (
                      <label key={sub} style={{display:"flex",alignItems:"flex-start",gap:8,
                        padding:"8px 12px",cursor:"pointer",borderRadius:2,
                        background:on?`${B.teal}14`:B.deep,
                        border:`1px solid ${on?B.teal:B.border}`,
                        transition:"all .15s"}}>
                        <input type="checkbox" checked={on}
                          onChange={()=>{
                            const cur = form.subzonas||[];
                            sf("subzonas", on?cur.filter(x=>x!==sub):[...cur,sub]);
                          }}
                          style={{accentColor:B.teal,width:14,height:14,marginTop:2}}/>
                        <div style={{minWidth:0}}>
                          <div style={{fontSize:12,fontWeight:700,color:on?B.teal:B.t1}}>{sub}</div>
                          <div style={{fontSize:10,color:B.t3,lineHeight:1.5}}>
                            {locs.slice(0,6).join(" · ")}{locs.length>6?` · +${locs.length-6} más`:""}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                  <div style={{fontSize:10,color:B.t3}}>
                    Sin subzonas marcadas, el técnico cubre toda la zona {zona}
                  </div>
                </div>
              </div>
            ))}
            </>
          );
        })()}

        {/* Activo — solo al editar */}
        {editUser&&(
          <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",
            padding:"12px 16px",background:B.card,border:`1px solid ${B.border}`}}>
            <input type="checkbox" checked={form.activo} onChange={e=>sf("activo",e.target.checked)}
              style={{accentColor:B.green,width:16,height:16}}/>
            <div>
              <div style={{fontSize:13,fontWeight:700,color:form.activo?B.green:B.red}}>
                {form.activo?"Usuario Activo":"Usuario Inactivo"}
              </div>
              <div style={{fontSize:11,color:B.t3}}>Los usuarios inactivos no pueden iniciar sesión</div>
            </div>
          </label>
        )}
      </div>

      {/* Botón guardar */}
      <div style={{marginTop:24}}>
        <Bb label={editUser?"GUARDAR CAMBIOS":"CREAR USUARIO"} onClick={guardar}
          saving={saving} full color={B.green}/>
      </div>
    </div>
  );

  // ── PESTAÑA EQUIPOS ─────────────────────────────────────
  const EquipoEditor = ({codigo}) => {
    const emp = EMPRESAS.find(e=>e.codigo===codigo);
    const db = equiposDB.find(e=>e.codigo===codigo) || {};
    const [lema, setLema] = useState(db.lema||"");
    const [deptos, setDeptos] = useState(db.departamentos||[]);
    const [escudo, setEscudo] = useState(db.escudo||{forma:"clasico",color1:emp?.color||"#FF6B00",color2:"#0A0A0F",simbolo:"⚡"});
    const [guardando, setGuardando] = useState(false);
    const se = (k,v)=>setEscudo(p=>({...p,[k]:v}));

    const guardarEquipo = async()=>{
      setGuardando(true);
      try{
        // Cascada: detectar deptos removidos con técnicos asignados
        const antes = db.departamentos||[];
        const removidos = antes.filter(d=>!deptos.includes(d));
        if(removidos.length>0){
          const afectados = usuarios.filter(u=>u.empresa_codigo===codigo&&
            (u.departamentos||[]).some(d=>removidos.includes(d)));
          if(afectados.length>0){
            const ok = window.confirm(
              `⚠ Estás quitando: ${removidos.join(", ")}.\n`+
              `${afectados.length} integrante(s) del equipo tienen esos departamentos asignados `+
              `y se les quitarán automáticamente:\n\n`+
              afectados.map(u=>`• ${u.nombre} ${u.apellido}`).join("\n")+
              `\n\n¿Confirmás?`
            );
            if(!ok){ setGuardando(false); return; }
            // Quitar en cascada
            for(const u of afectados){
              const nuevos = (u.departamentos||[]).filter(d=>!removidos.includes(d));
              await supabase.from("usuarios").update({departamentos:nuevos}).eq("id",u.id);
            }
          }
        }
        const {error} = await supabase.from("empresas")
          .upsert({codigo, nombre:emp?.nombre||codigo, lema, departamentos:deptos, escudo},{onConflict:"codigo"});
        if(error){ toast("Error: "+error.message); }
        else { toast(`✓ Equipo ${emp?.nombre} actualizado`); await cargar(); setEditEquipo(null); }
      } finally { setGuardando(false); }
    };

    const COLORES = ["#FF6B00","#00A8FF","#9B6DFF","#00E87A","#FFD020","#FF2040","#00D4B4","#A855F7","#FFFFFF","#0A0A0F"];

    return (
      <div style={{maxWidth:560}}>
        <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
          <BtnVolver onClick={()=>setEditEquipo(null)}/>
          <div>
            <div style={{fontSize:9,color:B.t3,letterSpacing:".18em"}}>EDITAR EQUIPO</div>
            <h2 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900,margin:0,color:emp?.color}}>
              {emp?.nombre}
            </h2>
          </div>
        </div>

        {/* Vista previa del escudo */}
        <div style={{display:"flex",alignItems:"center",gap:20,padding:20,
          background:B.card,border:`1px solid ${B.border}`,borderLeft:`4px solid ${emp?.color}`,
          marginBottom:16}}>
          <EscudoEquipo escudo={escudo} color={emp?.color} size={84}/>
          <div>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:900,color:emp?.color}}>
              {emp?.nombre?.toUpperCase()}
            </div>
            <div style={{fontSize:12,color:B.t2,fontStyle:"italic",marginTop:4}}>
              {lema||"« Sin lema todavía »"}
            </div>
          </div>
        </div>

        {/* Editor de escudo */}
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>◈ ESCUDO</div>
          <FL label="Forma"/>
          <div style={{display:"flex",gap:10,marginBottom:14}}>
            {Object.keys(ESCUDO_FORMAS).map(f=>(
              <div key={f} onClick={()=>se("forma",f)}
                style={{cursor:"pointer",padding:8,borderRadius:2,
                  border:`2px solid ${escudo.forma===f?B.orange:B.border}`,
                  background:escudo.forma===f?B.orangeDim:"transparent"}}>
                <EscudoEquipo escudo={{...escudo,forma:f}} color={emp?.color} size={40}/>
              </div>
            ))}
          </div>
          <FL label="Color principal"/>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:14}}>
            {COLORES.map(c=>(
              <div key={c} onClick={()=>se("color1",c)}
                style={{width:28,height:28,background:c,cursor:"pointer",borderRadius:2,
                  border:`2px solid ${escudo.color1===c?"#fff":B.border}`}}/>
            ))}
          </div>
          <FL label="Color secundario"/>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:14}}>
            {COLORES.map(c=>(
              <div key={"s"+c} onClick={()=>se("color2",c)}
                style={{width:28,height:28,background:c,cursor:"pointer",borderRadius:2,
                  border:`2px solid ${escudo.color2===c?"#fff":B.border}`}}/>
            ))}
          </div>
          <FL label="Símbolo"/>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {ESCUDO_SIMBOLOS.map(s=>(
              <div key={s} onClick={()=>se("simbolo",s)}
                style={{width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",
                  fontSize:20,cursor:"pointer",borderRadius:2,
                  background:escudo.simbolo===s?B.orangeDim:B.deep,
                  border:`2px solid ${escudo.simbolo===s?B.orange:B.border}`}}>{s}</div>
            ))}
          </div>
        </div>

        {/* Lema */}
        <div style={{marginBottom:16}}>
          <FL label="Lema del equipo"/>
          <input className="field" value={lema} onChange={e=>setLema(e.target.value)}
            placeholder='Ej: "Siempre en ruta, siempre a tiempo"' maxLength={80}/>
        </div>

        {/* Zonas operativas */}
        <div style={{marginBottom:20}}>
          <FL label="Zonas operativas donde trabaja el equipo"/>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,padding:12,
            background:B.card,border:`1px solid ${B.border}`}}>
            {ZONAS_OPERATIVAS.map(d=>{
              const on = deptos.includes(d);
              const esCanelones = d.startsWith("Canelones");
              return (
                <label key={d} style={{display:"flex",alignItems:"center",gap:6,
                  padding:"6px 12px",cursor:"pointer",borderRadius:2,
                  background:on?B.orangeDim:B.deep,
                  border:`1px solid ${on?B.orange:esCanelones?"#FFD02044":B.border}`,
                  transition:"all .15s"}}>
                  <input type="checkbox" checked={on}
                    onChange={()=>setDeptos(p=>on?p.filter(x=>x!==d):[...p,d])}
                    style={{accentColor:B.orange,width:14,height:14}}/>
                  <span style={{fontSize:12,fontWeight:600,color:on?B.orange:B.t2}}>{d}</span>
                </label>
              );
            })}
            {/* Zonas obsoletas guardadas que ya no existen en la lista actual */}
            {deptos.filter(d=>!ZONAS_OPERATIVAS.includes(d)).map(d=>(
              <label key={"obs-"+d} style={{display:"flex",alignItems:"center",gap:6,
                padding:"6px 12px",cursor:"pointer",borderRadius:2,
                background:"#FF204014",border:`1px solid ${B.red}`,
                transition:"all .15s"}}>
                <input type="checkbox" checked={true}
                  onChange={()=>setDeptos(p=>p.filter(x=>x!==d))}
                  style={{accentColor:B.red,width:14,height:14}}/>
                <span style={{fontSize:12,fontWeight:600,color:B.red}}>⚠ {d} (obsoleta)</span>
              </label>
            ))}
          </div>
          <div style={{fontSize:10,color:B.t3,marginTop:6}}>
            {deptos.length} zona{deptos.length!==1?"s":""} habilitada{deptos.length!==1?"s":""} ·
            Canelones está dividido en Oeste, Este y Metropolitana
          </div>
        </div>

        <Bb label="GUARDAR EQUIPO" onClick={guardarEquipo} saving={guardando} full color={B.green}/>
      </div>
    );
  };

  if(tab==="equipos"&&editEquipo) return <EquipoEditor codigo={editEquipo}/>;

  if(tab==="equipos") return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
        marginBottom:20,flexWrap:"wrap",gap:12}}>
        <div>
          <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>GESTIÓN DE</div>
          <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,margin:0}}>EQUIPOS</h1>
        </div>
      </div>
      {/* Tabs */}
      <div style={{display:"flex",gap:0,marginBottom:20,borderBottom:`1px solid ${B.border}`}}>
        <button className="tab-btn" onClick={()=>setTab("usuarios")}>USUARIOS</button>
        <button className="tab-btn on">EQUIPOS</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}}>
        {EMPRESAS.map(emp=>{
          const db = equiposDB.find(e=>e.codigo===emp.codigo)||{};
          const miembros = usuarios.filter(u=>u.empresa_codigo===emp.codigo).length;
          const deptos = db.departamentos||[];
          return (
            <div key={emp.codigo} style={{background:B.card,border:`1px solid ${B.border}`,
              borderTop:`3px solid ${emp.color}`,padding:18,display:"flex",flexDirection:"column",gap:12}}>
              <div style={{display:"flex",alignItems:"center",gap:14}}>
                <EscudoEquipo escudo={db.escudo} color={emp.color} size={56}/>
                <div style={{minWidth:0}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,color:emp.color}}>
                    {emp.nombre.toUpperCase()}
                  </div>
                  <div style={{fontSize:11,color:B.t2,fontStyle:"italic",marginTop:2,
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                    {db.lema||"« Sin lema »"}
                  </div>
                </div>
              </div>
              <div style={{fontSize:11,color:B.t3}}>
                👥 {miembros} integrante{miembros!==1?"s":""} · 📍 {deptos.length} departamento{deptos.length!==1?"s":""}
              </div>
              {deptos.length>0&&(
                <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                  {deptos.slice(0,4).map(d=>(
                    <span key={d} style={{fontSize:9,padding:"2px 8px",borderRadius:2,
                      background:`${emp.color}18`,color:emp.color,fontWeight:700}}>{d}</span>
                  ))}
                  {deptos.length>4&&<span style={{fontSize:9,color:B.t3,padding:"2px 4px"}}>+{deptos.length-4}</span>}
                </div>
              )}
              {esDirector&&(
                <Bb label="✎ EDITAR EQUIPO" onClick={()=>setEditEquipo(emp.codigo)} small ghost color={emp.color}/>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
        marginBottom:20,flexWrap:"wrap",gap:12}}>
        <div>
          <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>GESTIÓN DE</div>
          <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,margin:0}}>
            USUARIOS
          </h1>
        </div>
        {puedeEditar&&(
          <Bb label="+ NUEVO USUARIO" onClick={abrirNuevo} color={B.orange}/>
        )}
      </div>
      {/* Tabs */}
      <div style={{display:"flex",gap:0,marginBottom:20,borderBottom:`1px solid ${B.border}`}}>
        <button className="tab-btn on">USUARIOS</button>
        <button className="tab-btn" onClick={()=>setTab("equipos")}>EQUIPOS</button>
      </div>

      {/* Filtros */}
      <div style={{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap"}}>
        <input className="field" style={{flex:1,minWidth:180,fontSize:13}}
          placeholder="Buscar por nombre o email..."
          value={busqueda} onChange={e=>setBusqueda(e.target.value)}/>
        {esDirector&&(
          <select className="field" style={{width:160,fontSize:13}}
            value={filtroEmp} onChange={e=>setFiltroEmp(e.target.value)}>
            <option value="">Todas las empresas</option>
            {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
          </select>
        )}
        <select className="field" style={{width:140,fontSize:13}}
          value={filtroRol} onChange={e=>setFiltroRol(e.target.value)}>
          <option value="">Todos los roles</option>
          {["DIRECTOR","REGIONAL","SUPERVISOR","TECNICO"].map(r=>(
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* Conteo */}
      <div style={{fontSize:11,color:B.t3,marginBottom:16}}>
        {usuariosFiltrados.length} usuarios · {usuariosFiltrados.filter(u=>u.activo!==false).length} activos
      </div>

      {loading ? <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={36}/></div> : (
        <div style={{display:"flex",flexDirection:"column",gap:20}}>
          {Object.entries(porEmpresa).map(([emp,lista])=>{
            const empData = EMPRESAS.find(e=>e.codigo===emp);
            const dbEq = equiposDB.find(e=>e.codigo===emp)||{};
            return (
              <div key={emp}>
                <div style={{fontSize:10,color:empData?.color||B.orange,fontWeight:700,
                  letterSpacing:".14em",marginBottom:10,display:"flex",
                  alignItems:"center",gap:10}}>
                  <EscudoEquipo escudo={dbEq.escudo} color={empData?.color} size={26}/>
                  {empData?.nombre||emp} · {lista.length} usuarios
                  {dbEq.lema&&<span style={{fontSize:10,color:B.t3,fontStyle:"italic",fontWeight:400,letterSpacing:0}}>— "{dbEq.lema}"</span>}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:2}}>
                  {lista.map(u=>{
                    const rolCol = ROL_COLOR[u.rol]||B.t3;
                    const sup = usuarios.find(s=>s.id===u.supervisor_id);
                    const cargaCasos = casos?.filter(c=>c.tecnico_id===(u.auth_id||u.id)&&
                      !["FINALIZADO","CANCELADO"].includes(c.estado||"")).length||0;
                    return(
                      <div key={u.id} style={{
                        display:"flex",alignItems:"center",gap:12,
                        padding:"12px 16px",
                        background:u.activo===false?"#080810":B.card,
                        border:`1px solid ${u.activo===false?"#1a1a1a":B.border}`,
                        borderLeft:`3px solid ${u.activo===false?"#2a2a2a":rolCol}`,
                        opacity:u.activo===false?0.5:1,
                        transition:"all .15s",
                      }}>
                        {/* Avatar */}
                        <div style={{width:38,height:38,borderRadius:"50%",flexShrink:0,
                          background:`${rolCol}22`,border:`2px solid ${rolCol}`,
                          display:"flex",alignItems:"center",justifyContent:"center",
                          fontSize:12,fontWeight:900,color:rolCol,
                          fontFamily:"'Orbitron',sans-serif"}}>
                          {(u.nombre?.[0]||"?")}{ (u.apellido?.[0]||"")}
                        </div>
                        {/* Info */}
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                            <span style={{fontSize:13,fontWeight:700,color:u.activo===false?B.t3:B.t1}}>
                              {u.nombre} {u.apellido}
                            </span>
                            <span style={{fontSize:9,fontWeight:700,
                              color:rolCol,background:`${rolCol}18`,
                              padding:"2px 7px",borderRadius:2,letterSpacing:".08em"}}>
                              {u.rol}
                            </span>
                            {u.activo===false&&(
                              <span style={{fontSize:9,color:B.red,background:"#FF204018",
                                padding:"2px 7px",borderRadius:2}}>INACTIVO</span>
                            )}
                          </div>
                          <div style={{fontSize:11,color:B.t3,marginTop:2}}>
                            {u.email}
                            {sup&&<span style={{marginLeft:8,color:B.t3}}>· Sup: {sup.nombre}</span>}
                            {cargaCasos>0&&<span style={{marginLeft:8,color:B.orange}}>· {cargaCasos} casos activos</span>}
                          </div>
                        </div>
                        {/* Acciones */}
                        {puedeEditar&&(
                          <div style={{display:"flex",gap:8,flexShrink:0}}>
                            <Bb label="EDITAR" onClick={()=>abrirEditar(u)} small ghost color={B.blue}/>
                            <Bb label={u.activo===false?"ACTIVAR":"DESACTIVAR"}
                              onClick={()=>toggleActivo(u)} small ghost
                              color={u.activo===false?B.green:B.red}/>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {usuariosFiltrados.length===0&&(
            <div style={{textAlign:"center",padding:60,color:B.t3}}>
              <div style={{fontSize:32,marginBottom:12}}>👤</div>
              <div style={{fontSize:14}}>Sin usuarios que coincidan</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


// ─── BULK UPLOAD (importador de exportaciones de SGTS) ───────
const bkNorm = s => String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const bkTxt  = v => (v==null || v instanceof Date) ? "" : String(v).trim();

// Uruguay es UTC-3 todo el año: la hora local h equivale a h+3 en UTC.
const bkMk = (y,mo,d,h,mi) => {
  if(mo<1||mo>12||d<1||d>31) return null;
  const dt = new Date(Date.UTC(y,mo-1,d,h+3,mi));
  return isNaN(dt) ? null : dt;
};
const bkFecha = (v) => {
  if(v instanceof Date && !isNaN(v)) return bkMk(v.getFullYear(),v.getMonth()+1,v.getDate(),v.getHours(),v.getMinutes());
  if(typeof v==="number" && v>20000){
    const dt = new Date(Math.round((v-25569)*86400*1000));
    return bkMk(dt.getUTCFullYear(),dt.getUTCMonth()+1,dt.getUTCDate(),dt.getUTCHours(),dt.getUTCMinutes());
  }
  const s = String(v??"").trim();
  if(!s) return null;
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);
  if(m){ let y=+m[3]; if(y<100) y+=2000; return bkMk(y,+m[2],+m[1],+(m[4]||0),+(m[5]||0)); }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if(m) return bkMk(+m[1],+m[2],+m[3],+(m[4]||0),+(m[5]||0));
  return null;
};

// CSV / TSV / texto pegado desde Excel. Detecta el separador por la primera línea.
const bkParseTexto = (texto) => {
  const t = String(texto||"").replace(/^﻿/,"");
  const primera = t.split(/\r?\n/)[0]||"";
  const cuenta = c => primera.split(c).length-1;
  const delim = [["\t",cuenta("\t")],[";",cuenta(";")],[",",cuenta(",")]].sort((a,b)=>b[1]-a[1])[0][0];
  const filas=[]; let fila=[], cel="", q=false;
  for(let i=0;i<t.length;i++){
    const ch=t[i];
    if(q){ if(ch==='"'){ if(t[i+1]==='"'){cel+='"';i++;} else q=false; } else cel+=ch; }
    else if(ch==='"') q=true;
    else if(ch===delim){ fila.push(cel); cel=""; }
    else if(ch==="\n"||ch==="\r"){
      if(ch==="\r"&&t[i+1]==="\n") i++;
      fila.push(cel); cel="";
      if(fila.some(c=>c.trim()!=="")) filas.push(fila);
      fila=[];
    } else cel+=ch;
  }
  fila.push(cel);
  if(fila.some(c=>c.trim()!=="")) filas.push(fila);
  if(filas.length<2) return [];
  const heads = filas[0].map(h=>h.trim());
  return filas.slice(1).map(f=>{ const o={}; heads.forEach((h,i)=>{ if(h) o[h]=(f[i]??"").trim(); }); return o; });
};

const bkDepto = (txt) => {
  const n = bkNorm(txt);
  return DEPARTAMENTOS_UY.find(d=>bkNorm(d)===n) || bkTxt(txt);
};

// Zonas operativas de un caso. Canelones se resuelve por localidad; si no se reconoce, es "dudoso".
const bkZonas = (dep, loc) => {
  if(dep==="Canelones"){
    const l = bkNorm(loc);
    if(l){
      for(const [zona,locs] of Object.entries(LOCALIDADES_ZONA)){
        if(locs.some(x=>bkNorm(x)===l)) return {zonas:[zona], dudoso:false};
      }
      for(const [zona,locs] of Object.entries(LOCALIDADES_ZONA)){
        if(locs.some(x=>{const n=bkNorm(x); return l.includes(n)||n.includes(l);})) return {zonas:[zona], dudoso:false};
      }
    }
    return {zonas:["Canelones Oeste","Canelones Este","Canelones Metropolitana"], dudoso:true};
  }
  return {zonas: dep?[dep]:[], dudoso:false};
};

const BK_TIPOS = {
  SERVICIO_TECNICO:{ label:"Servicio Técnico",     icono:"🔧", conId:true,  filtraEstado:true,
    criticas:["id","estado","departamento","creacion"] },
  RETIRO:{           label:"Recupero de Terminal", icono:"🔄", conId:true,  filtraEstado:true,
    criticas:["id","estado","departamento","creacion"] },
  INSTALACION:{      label:"Instalaciones",        icono:"📦", conId:false, filtraEstado:false,
    criticas:["terminal","departamento","fchcreacion"] },
};

const BulkUpload = ({ user, toast }) => {
  const [tipo, setTipo]           = useState("SERVICIO_TECNICO");
  const [empSel, setEmpSel]       = useState("PINVERDE");
  const [filas, setFilas]         = useState([]);
  const [nombreArch, setNombre]   = useState("");
  const [pegado, setPegado]       = useState("");
  const [an, setAn]               = useState(null);
  const [analizando, setAnalizando] = useState(false);
  const [incluirDudosos, setIncDud] = useState(false);
  const [loading, setLoading]     = useState(false);
  const [resultado, setRes]       = useState(null);
  const [errLectura, setErrLect]  = useState("");

  const cfg = BK_TIPOS[tipo];

  const leerArchivo = async (e) => {
    const file = e.target.files?.[0];
    if(!file) return;
    setErrLect(""); setRes(null); setNombre(file.name); setPegado("");
    try{
      if(/\.(xlsx|xls)$/i.test(file.name)){
        const XLSX = await import("xlsx");
        const wb = XLSX.read(await file.arrayBuffer(), {type:"array", cellDates:true});
        const ws = wb.Sheets[wb.SheetNames[0]];
        setFilas(XLSX.utils.sheet_to_json(ws, {defval:"", raw:true}));
      } else {
        setFilas(bkParseTexto(await file.text()));
      }
    }catch(ex){ setErrLect("No se pudo leer el archivo: "+ex.message); setFilas([]); }
  };

  const usarPegado = (txt) => {
    setPegado(txt); setNombre(""); setRes(null); setErrLect("");
    setFilas(bkParseTexto(txt));
  };

  // Analiza las filas: normaliza, valida, detecta duplicados y calcula el SLA.
  useEffect(()=>{
    let cancelado = false;
    (async()=>{
      if(!filas.length){ setAn(null); return; }
      setAnalizando(true);
      const feriados = await cargarFeriados();
      const slaCfg   = await cargarSlaDias();
      const diasHab  = slaCfg[tipo] || 3;
      const ahora    = new Date();
      const target   = empSel==="TODAS" ? null : EMPRESAS.find(e=>e.codigo===empSel);

      const claves = new Set(Object.keys(filas[0]||{}).map(bkNorm));
      const faltan = cfg.criticas.filter(c=>!claves.has(c));
      if(faltan.length){
        if(!cancelado){ setAn({faltan, items:[], resumen:{}}); setAnalizando(false); }
        return;
      }

      const vistos = new Set();
      const items = filas.map((raw,i)=>{
        const r = {}; Object.entries(raw).forEach(([k,v])=>{ r[bkNorm(k)] = v; });
        const g = (...ks)=>{ for(const k of ks){ const v=bkTxt(r[k]); if(v) return v; } return ""; };
        const dep = bkDepto(g("departamento"));
        const loc = g("localidad");
        const f   = bkFecha(r.creacion ?? r.fchcreacion);
        const terminal = g("terminal");
        const etiquetas = g("etiquetas");

        let id_externo = "", cliente="", telefono="", serie="", rubro="", tier="", modelo="", desc="", extra={};
        if(tipo==="INSTALACION"){
          id_externo = terminal && f ? `INS-${terminal}-${f.toISOString().slice(0,16).replace(/[-:T]/g,"")}` : "";
          cliente = g("razonsocial","alias"); telefono = g("tel","telefono");
          serie = g("serieinstalada","serie"); rubro = g("tipoactividad"); tier = g("tier"); modelo = g("modelo");
          desc = [`Terminal: ${terminal}`, g("alias")&&`Alias: ${g("alias")}`, modelo&&`Modelo: ${modelo}`,
                  g("dispositivo")&&`Dispositivo: ${g("dispositivo")}`, g("vendedor")&&`Vendedor: ${g("vendedor")}`,
                  g("sim")&&`SIM: ${g("sim")}`].filter(Boolean).join("\n");
          extra = {alias:g("alias"), dispositivo:g("dispositivo"), vendedor:g("vendedor"), sim:g("sim"),
                   cp:g("cp"), estado_sgts:g("estado"), fecha_version:bkTxt(r.fechaversion), ultimo_ic:bkTxt(r.ultimoic),
                   ult_inicializacion:bkTxt(r.ultinicializacion)};
        } else {
          id_externo = g("id");
          cliente = g("cliente"); serie = g("serie");
          telefono = g("telefonost") || g("telefono");
          desc = [terminal&&`Terminal: ${terminal}`,
                  g("problemaaparente")&&`Problema aparente: ${g("problemaaparente")}`,
                  g("detalle")&&`Detalle: ${g("detalle")}`,
                  etiquetas&&`Etiquetas: ${etiquetas}`].filter(Boolean).join("\n");
          extra = {estado_sgts:g("estado"), problema_aparente:g("problemaaparente"), detalle:g("detalle"),
                   telefono_cliente:g("telefono"), telefono_st:g("telefonost")};
        }

        const {zonas, dudoso} = bkZonas(dep, loc);
        let empresa = null;
        if(target) empresa = zonas.some(z=>target.deps.includes(z)) ? target : null;
        else       empresa = EMPRESAS.find(e=>e.deps.some(d=>zonas.includes(d))) || null;

        let estado_imp = "nuevo", motivo = "";
        const estadoSgts = bkNorm(g("estado"));
        if(cfg.conId && !id_externo){ estado_imp="error"; motivo="Sin ID"; }
        else if(!f){ estado_imp="error"; motivo="Fecha de creación inválida"; }
        else if(tipo==="INSTALACION" && !terminal){ estado_imp="error"; motivo="Sin terminal"; }
        else if(!dep){ estado_imp="error"; motivo="Sin departamento"; }
        else if(cfg.filtraEstado && estadoSgts!=="enproceso"){ estado_imp="descartado"; motivo=`Estado "${g("estado")||"vacío"}"`; }
        else if(!empresa){ estado_imp="fuera"; motivo=`${dep}${loc?" · "+loc:""}`; }
        else if(dudoso){ estado_imp="dudoso"; motivo=`Localidad no reconocida: ${loc||"(vacía)"}`; }
        else if(vistos.has(id_externo)){ estado_imp="dup_archivo"; motivo="Repetido en el archivo"; }
        if(id_externo && ["nuevo","dudoso"].includes(estado_imp)) vistos.add(id_externo);

        let deadline=null, vencido=false;
        if(f){
          const dl = sumarDiasHabiles(f, diasHab, feriados); dl.setHours(23,59,59,999);
          deadline = dl; vencido = dl < ahora;
        }

        const registro = (estado_imp==="nuevo"||estado_imp==="dudoso") ? {
          tipo_proceso:tipo, estado:"PENDIENTE", prioridad:"MEDIUM",
          empresa_id: empresa?.codigo || null, id_externo,
          razon_social:cliente||null, rut:g("rut")||null, telefono:telefono||null,
          rubro:rubro||null, tier:tier||null, departamento:dep, localidad:loc||null,
          direccion:g("direccion")||null, numero_serie:serie||null, obs_modelo:modelo||null,
          descripcion:desc||null,
          metadata:{origen:"SGTS", terminal, etiquetas, creacion_sgts:f.toISOString(), ...extra},
          sla_horas:diasHab*8, sla_dias_habiles:diasHab, sla_deadline:deadline.toISOString(),
          creado_por:user?.id||null,
          created_at:f.toISOString(), updated_at:new Date().toISOString(),
          historial:[{id:Date.now()+i,tipo:"CREACION",
            texto:`Importado de SGTS${id_externo?` (ID ${id_externo})`:""} · SLA: ${diasHab} días hábiles desde ${f.toLocaleDateString("es-UY")}`,
            usuario:user?.email, ts:new Date().toISOString()}],
        } : null;

        return {i, id_externo, cliente, dep, loc, f, estado_imp, motivo, deadline, vencido, registro, terminal};
      });

      // Duplicados contra la base
      const ids = items.filter(x=>x.registro && x.id_externo).map(x=>x.id_externo);
      const existentes = new Set();
      for(let k=0;k<ids.length;k+=150){
        const {data} = await supabase.from("casos").select("id_externo").in("id_externo", ids.slice(k,k+150));
        (data||[]).forEach(d=>existentes.add(d.id_externo));
      }
      items.forEach(x=>{
        if(x.registro && existentes.has(x.id_externo)){ x.estado_imp="dup_bd"; x.motivo="Ya está cargado"; x.registro=null; }
      });

      const resumen = {};
      items.forEach(x=>{ resumen[x.estado_imp]=(resumen[x.estado_imp]||0)+1; });
      const locsDudosas = [...new Set(items.filter(x=>x.estado_imp==="dudoso").map(x=>x.loc||"(vacía)"))];
      if(!cancelado){ setAn({faltan:[], items, resumen, locsDudosas}); setAnalizando(false); }
    })();
    return ()=>{ cancelado = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[filas, tipo, empSel]);

  const aImportar = an ? an.items.filter(x=>x.estado_imp==="nuevo" || (incluirDudosos && x.estado_imp==="dudoso")) : [];

  const importar = async () => {
    if(!aImportar.length) return;
    setLoading(true);
    let ok=0; const errores=[];
    for(let k=0;k<aImportar.length;k+=50){
      const lote = aImportar.slice(k,k+50);
      const {error} = await supabase.from("casos").insert(lote.map(x=>x.registro));
      if(!error){ ok += lote.length; continue; }
      for(const x of lote){
        const {error:e2} = await supabase.from("casos").insert(x.registro);
        if(e2) errores.push({id:x.id_externo, msg:e2.message}); else ok++;
      }
    }
    setRes({ok, errores, total:aImportar.length});
    setLoading(false);
    if(ok>0){ setFilas([]); setAn(null); setNombre(""); setPegado(""); await toast(`✓ ${ok} casos importados`); }
    if(errores.length) toast(`⚠ ${errores.length} casos con error`);
  };

  const ETQ = {
    nuevo:["NUEVOS A IMPORTAR",B.green], dudoso:["LOCALIDAD NO RECONOCIDA",B.yellow],
    dup_bd:["YA CARGADOS",B.t3], dup_archivo:["REPETIDOS EN EL ARCHIVO",B.t3],
    descartado:["NO ESTÁN EN PROCESO",B.t3], fuera:["FUERA DE TERRITORIO",B.t3], error:["CON ERROR",B.red],
  };
  const card = {background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16};
  const lbl  = {fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10};

  return (
    <div style={{maxWidth:820,padding:"0 0 40px"}}>
      <div style={{marginBottom:20}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>IMPORTACIÓN</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>CARGA DE CASOS DESDE SGTS</h1>
      </div>

      <div style={card}>
        <div style={lbl}>◈ 1 · TIPO DE ARCHIVO</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
          {Object.entries(BK_TIPOS).map(([k,t])=>(
            <button key={k} onClick={()=>{setTipo(k);setRes(null);}}
              style={{background:tipo===k?B.orange:B.deep,color:tipo===k?"#000":B.t1,
                border:`1px solid ${tipo===k?B.orange:B.border}`,cursor:"pointer",padding:"9px 16px",
                fontSize:12,fontWeight:700,borderRadius:2}}>{t.icono} {t.label}</button>
          ))}
        </div>
        <div style={{fontSize:11,color:B.t3,marginBottom:6}}>REPRESENTANTE (solo se cargan casos de su territorio)</div>
        <select className="field" value={empSel} onChange={e=>{setEmpSel(e.target.value);setRes(null);}} style={{maxWidth:320}}>
          {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre} — {e.deps.join(", ")}</option>)}
          <option value="TODAS">Todos (asignar según territorio)</option>
        </select>
        <div style={{fontSize:11,color:B.t3,marginTop:10,lineHeight:1.6}}>
          {cfg.filtraEstado
            ? "Solo se cargan las filas con Estado = En Proceso. Los casos ya cargados (mismo ID) se omiten."
            : "Instalaciones no trae ID: se evita duplicar con Terminal + fecha de creación."}
        </div>
      </div>

      <div style={card}>
        <div style={lbl}>◈ 2 · ARCHIVO</div>
        <input type="file" accept=".xlsx,.xls,.csv,.txt,.tsv" onChange={leerArchivo}
          style={{fontSize:13,color:B.t1,marginBottom:10,display:"block"}}/>
        {nombreArch&&<div style={{fontSize:11,color:B.t2,marginBottom:8}}>Archivo: {nombreArch} · {filas.length} filas</div>}
        <div style={{fontSize:11,color:B.t3,margin:"8px 0 6px"}}>…o pegá acá las filas copiadas desde Excel (con la fila de encabezados):</div>
        <textarea className="field" rows={4} value={pegado} onChange={e=>usarPegado(e.target.value)}
          placeholder="ID	Estado	Cliente	RUT	..." style={{width:"100%",fontFamily:"monospace",fontSize:11}}/>
        {errLectura&&<div style={{color:B.red,fontSize:12,marginTop:8}}>{errLectura}</div>}
      </div>

      {analizando&&<div style={{...card,fontSize:12,color:B.t2}}>Analizando…</div>}

      {an&&an.faltan.length>0&&(
        <div style={{...card,borderLeft:`3px solid ${B.red}`}}>
          <div style={{fontSize:13,fontWeight:700,color:B.red,marginBottom:6}}>El archivo no parece de tipo "{cfg.label}"</div>
          <div style={{fontSize:12,color:B.t2,lineHeight:1.6}}>
            Faltan las columnas: {an.faltan.join(", ")}.<br/>
            Columnas detectadas: {Object.keys(filas[0]||{}).join(", ")}
          </div>
        </div>
      )}

      {an&&an.faltan.length===0&&!analizando&&(
        <>
          <div style={card}>
            <div style={lbl}>◈ 3 · QUÉ VA A PASAR ({an.items.length} filas)</div>
            <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
              {Object.entries(ETQ).filter(([k])=>an.resumen[k]).map(([k,[t,c]])=>(
                <div key={k} style={{background:B.deep,border:`1px solid ${B.border}`,padding:"10px 14px",minWidth:120}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:22,fontWeight:900,color:c}}>{an.resumen[k]}</div>
                  <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>{t}</div>
                </div>
              ))}
            </div>
            {an.resumen.dudoso>0&&(
              <label style={{display:"flex",gap:8,alignItems:"flex-start",marginTop:14,fontSize:12,color:B.t2,cursor:"pointer"}}>
                <input type="checkbox" checked={incluirDudosos} onChange={e=>setIncDud(e.target.checked)} style={{marginTop:3}}/>
                <span>Incluir también los {an.resumen.dudoso} casos de Canelones cuya localidad no está en la lista de zonas
                  ({an.locsDudosas.slice(0,8).join(", ")}{an.locsDudosas.length>8?"…":""}). Pueden pertenecer a otra zona de Canelones.</span>
              </label>
            )}
            {aImportar.filter(x=>x.vencido).length>0&&(
              <div style={{fontSize:11,color:B.yellow,marginTop:12}}>
                ⚠ {aImportar.filter(x=>x.vencido).length} de los casos a importar ya están fuera de SLA (el plazo corre desde la creación en SGTS).
              </div>
            )}
          </div>

          {aImportar.length>0&&(
            <div style={card}>
              <div style={lbl}>◈ VISTA PREVIA (primeros {Math.min(8,aImportar.length)}) — verificá fechas y datos</div>
              <div style={{overflowX:"auto"}}>
                <table><thead><tr><th>ID</th><th>Cliente</th><th>Depto · Localidad</th><th>Creación SGTS</th><th>Vence SLA</th></tr></thead>
                  <tbody>{aImportar.slice(0,8).map(x=>(
                    <tr key={x.i}>
                      <td>{x.id_externo}</td><td>{x.cliente}</td><td>{x.dep}{x.loc?` · ${x.loc}`:""}</td>
                      <td>{x.f.toLocaleString("es-UY",{timeZone:"America/Montevideo"})}</td>
                      <td style={{color:x.vencido?B.red:B.t1}}>{x.deadline.toLocaleDateString("es-UY")}{x.vencido?" (vencido)":""}</td>
                    </tr>))}
                  </tbody></table>
              </div>
            </div>
          )}

          {an.items.filter(x=>["error","fuera","descartado"].includes(x.estado_imp)).length>0&&(
            <details style={card}>
              <summary style={{cursor:"pointer",fontSize:12,color:B.t2}}>Ver filas que no se cargan y por qué</summary>
              <div style={{overflowX:"auto",marginTop:10}}>
                <table><thead><tr><th>Fila</th><th>ID</th><th>Situación</th><th>Detalle</th></tr></thead>
                  <tbody>{an.items.filter(x=>["error","fuera","descartado"].includes(x.estado_imp)).slice(0,40).map(x=>(
                    <tr key={x.i}><td>{x.i+2}</td><td>{x.id_externo||x.terminal}</td><td>{ETQ[x.estado_imp][0]}</td><td>{x.motivo}</td></tr>))}
                  </tbody></table>
              </div>
            </details>
          )}
        </>
      )}

      {resultado&&(
        <div style={card}>
          <div style={{fontSize:13,fontWeight:700,color:B.t1,marginBottom:8}}>Resultado de la importación</div>
          <div style={{display:"flex",gap:16}}>
            <div style={{textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:28,color:B.green,fontWeight:900}}>{resultado.ok}</div>
              <div style={{fontSize:10,color:B.t3}}>IMPORTADOS</div>
            </div>
            <div style={{textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:28,color:resultado.errores.length>0?B.red:B.t3,fontWeight:900}}>{resultado.errores.length}</div>
              <div style={{fontSize:10,color:B.t3}}>ERRORES</div>
            </div>
          </div>
          {resultado.errores.slice(0,10).map((e,i)=>(
            <div key={i} style={{fontSize:11,color:B.red,marginTop:6}}>{e.id}: {e.msg}</div>
          ))}
        </div>
      )}

      {an&&an.faltan.length===0&&aImportar.length>0&&(
        <Bb label={loading?"IMPORTANDO...":`⬆ IMPORTAR ${aImportar.length} CASOS`} onClick={importar} disabled={loading} full/>
      )}
    </div>
  );
};

// ─── ANALÍTICA ───────────────────────────────────────────────
// ─── ANÁLISIS AVANZADO — RADIOGRAFÍA OPERATIVA (Bloque A) ───
const ANALYTICS_API_URL = import.meta.env.VITE_ANALYTICS_API_URL || "";
const ANALYTICS_API_SECRET = import.meta.env.VITE_ANALYTICS_API_SECRET || "";

const TIPO_LABEL = {
  INSTALACION:"📦 Instalación", SERVICIO_TECNICO:"🔧 Servicio Técnico",
  RETIRO:"🔄 Retiro", VISITA_PROACTIVA:"👁 Visita Proactiva",
};
const TIPO_COLOR = {
  INSTALACION:B.green, SERVICIO_TECNICO:B.blue, RETIRO:B.orange, VISITA_PROACTIVA:B.purple,
};

const EJEMPLOS_BLOQUE8 = {
  SERVICIO_TECNICO: [
    {problema:"Fallas recurrentes de lectura en terminales con más de 3 años de uso",
     accion_sugerida:"Programar reemplazo preventivo de las unidades más antiguas del parque"},
    {problema:"Reinicio espontáneo por fuente de alimentación defectuosa",
     accion_sugerida:"Auditar el lote de fuentes instaladas en 2024 con el proveedor"},
  ],
  INSTALACION: [
    {problema:"Clientes reportan falta de capacitación post-instalación",
     accion_sugerida:"Estandarizar un checklist de capacitación de 10 minutos al cierre"},
  ],
  RETIRO: [
    {problema:"Accesorios faltantes al momento del retiro (cargador, base)",
     accion_sugerida:"Confirmar inventario de accesorios con el cliente antes de coordinar visita"},
  ],
  VISITA_PROACTIVA: [
    {problema:"Cables de alimentación con desgaste detectado en visitas de rutina",
     accion_sugerida:"Incluir reemplazo de cable como parte del kit estándar de visita"},
  ],
};

const SimBadge = () => (
  <span style={{fontSize:8,background:"#FFD02022",color:B.yellow,padding:"1px 6px",
    borderRadius:2,fontWeight:700,letterSpacing:".04em",marginLeft:6}}>SIMULADO</span>
);

const RadiografiaOperativa = ({toast, perfil}) => {
  const isMobile = useMobile();
  const esRegional = perfil?.rol==="REGIONAL";
  const esDirector = perfil?.rol==="DIRECTOR";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [equipoSel, setEquipoSel] = useState(esRegional ? (perfil?.empresa_codigo||"") : "");
  const [vistaTendencia, setVistaTendencia] = useState("semanas");

  const cargar = async () => {
    if(!ANALYTICS_API_URL){
      setError("Falta configurar VITE_ANALYTICS_API_URL en las variables de entorno de Vercel");
      setLoading(false);
      return;
    }
    setLoading(true); setError(null);
    try{
      const params = new URLSearchParams({vista_tendencia:vistaTendencia});
      if(equipoSel) params.set("equipo", equipoSel);
      const res = await fetch(`${ANALYTICS_API_URL}/radiografia?${params}`, {
        headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`},
      });
      if(!res.ok){
        const txt = await res.text().catch(()=>"");
        throw new Error(`${res.status} — ${txt.slice(0,200)}`);
      }
      const json = await res.json();
      setData(json);
    }catch(e){
      setError(e.message||"Error al conectar con el motor de análisis");
    }finally{
      setLoading(false);
    }
  };

  useEffect(()=>{ cargar(); },[equipoSel, vistaTendencia]);

  if(loading) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      height:300,gap:12}}>
      <Spin s={36}/>
      <div style={{fontSize:11,color:B.t3}}>Calculando radiografía operativa...</div>
    </div>
  );

  if(error) return (
    <div style={{background:B.redDim,border:`1px solid ${B.red}44`,borderLeft:`3px solid ${B.red}`,
      padding:20,display:"flex",flexDirection:"column",gap:10}}>
      <div style={{fontSize:13,fontWeight:700,color:B.red}}>⚠ No se pudo cargar el análisis avanzado</div>
      <div style={{fontSize:12,color:B.t2,lineHeight:1.6,fontFamily:"'Share Tech Mono',monospace"}}>{error}</div>
      <div><Bb label="REINTENTAR" onClick={cargar} small color={B.red}/></div>
    </div>
  );

  if(!data) return null;

  const kpis = data.kpis_por_proceso || {};
  const agregado = kpis._agregado || {};
  const sla = data.sla_responsables || {};
  const tendencia = data.tendencia_sla?.puntos || [];
  const ranking = data.ranking_por_equipo || {};
  const zonas = data.demanda_por_zona?.zonas || [];

  return (
    <div>
      {/* Header con filtros */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
        marginBottom:4,flexWrap:"wrap",gap:10}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <Dot c={B.green} pulse s={7}/>
          <span style={{fontSize:9,color:B.green,fontWeight:700,letterSpacing:".1em"}}>PYTHON ENGINE</span>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",width:isMobile?"100%":"auto"}}>
          {esRegional ? (
            <div style={{fontSize:11,color:B.t2,background:B.deep,border:`1px solid ${B.border}`,
              padding:"7px 12px"}}>
              🛡 {EMPRESAS.find(e=>e.codigo===perfil?.empresa_codigo)?.nombre||perfil?.empresa_codigo}
            </div>
          ) : (
            <select className="field" style={{width:isMobile?"100%":170,fontSize:12,padding:"6px 10px"}}
              value={equipoSel} onChange={e=>setEquipoSel(e.target.value)}>
              <option value="">Todos los equipos</option>
              {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
            </select>
          )}
          <Bb label="↻" onClick={cargar} small ghost color={B.orange}/>
        </div>
      </div>
      <div style={{fontSize:11,color:B.t3,marginBottom:20,lineHeight:1.5}}>
        Mes en curso ({data.ventana_actual?.dias_habiles_transcurridos} días hábiles transcurridos) ·
        comparado vs mismo período mes anterior y mismo mes año anterior · actualizado{" "}
        {data.generado_en ? new Date(data.generado_en).toLocaleTimeString("es-UY",{hour:"2-digit",minute:"2-digit"}) : ""}
      </div>

      {/* ── BLOQUE 1: KPIs por proceso ── */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ 1 · TIEMPO DE RESOLUCIÓN Y 1ª VISITA — POR PROCESO
      </div>
      <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fit,minmax(200px,1fr))",gap:8,marginBottom:10}}>
        {TIPOS_PROCESO.map(tp=>{
          const k = kpis[tp.codigo];
          if(!k) return null;
          const color = TIPO_COLOR[tp.codigo];
          return (
            <div key={tp.codigo} style={{background:B.card,border:`1px solid ${B.border}`,
              borderTop:`2px solid ${color}`,padding:12}}>
              <div style={{fontSize:10,color:B.t2,marginBottom:4,fontWeight:600}}>{TIPO_LABEL[tp.codigo]}</div>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:22,fontWeight:900,color}}>
                {k.tiempo_resolucion_dias!=null ? Math.round(k.tiempo_resolucion_dias) : "—"}<span style={{fontSize:11}}>d</span>
                {k.casos_cerrados!=null && <span style={{fontSize:11,color:B.t2,fontWeight:400,marginLeft:6}}>({k.casos_cerrados} casos)</span>}
              </div>
              <div style={{fontSize:12,color:B.t2,marginTop:2}}>
                {k.vs_mes_anterior_pp!=null && (
                  <span style={{color:k.vs_mes_anterior_pp>=0?B.green:B.red,fontWeight:600}}>
                    {k.vs_mes_anterior_pp>=0?"▼":"▲"}{Math.abs(k.vs_mes_anterior_pp)}pp* vs mes ant.
                    {k.mes_anterior_simulado && <SimBadge/>}
                  </span>
                )}
              </div>
              <div style={{fontSize:12,color:B.t2}}>
                {k.vs_anio_anterior_pp!=null && (
                  <span style={{color:k.vs_anio_anterior_pp>=0?B.green:B.red,fontWeight:600}}>
                    {k.vs_anio_anterior_pp>=0?"▼":"▲"}{Math.abs(k.vs_anio_anterior_pp)}pp* vs año ant.
                    {k.anio_anterior_simulado && <SimBadge/>}
                  </span>
                )}
              </div>
              {k.riesgo && (
                <div style={{fontSize:12,marginTop:4,color:k.riesgo.startsWith("⚠")?B.red:B.green,lineHeight:1.5,fontWeight:500}}>
                  {k.riesgo}
                </div>
              )}
              <div style={{fontSize:11,color:B.t2,marginTop:6,borderTop:`1px solid ${B.border}`,paddingTop:6}}>
                1ª visita: <b style={{color}}>{k.primera_visita_pct ?? "—"}%</b>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"10px 14px",
        marginBottom:20,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:6}}>
        <span style={{fontSize:11,color:B.t2}}>⚙ Casos cerrados / técnico / día (todos los procesos):</span>
        <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:900,color:B.green}}>
          {agregado.casos_tecnico_dia!=null ? agregado.casos_tecnico_dia.toFixed(1) : "—"}
        </span>
        <span style={{fontSize:10,color:B.t2}}>
          {agregado.vs_mes_anterior!=null && `${agregado.vs_mes_anterior>=0?"▲":"▼"}${Math.abs(agregado.vs_mes_anterior).toFixed(1)} vs mes ant.`}
        </span>
        <span style={{fontSize:10,color:B.t2,borderLeft:`1px solid ${B.border}`,paddingLeft:10}}>
          👥 {agregado.tecnicos_activos ?? "—"} técnicos · {agregado.casos_totales ?? "—"} casos gestionados en el período
        </span>
      </div>

      {/* ── BLOQUE 2: SLA con responsables ── */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ 2 · PROMEDIO MES vs SLA — RESPONSABLES Y META CORRECTIVA
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:20,
        display:"flex",flexDirection:"column",gap:14}}>
        {TIPOS_PROCESO.map(tp=>{
          const s = sla[tp.codigo];
          if(!s || s.promedio_dias==null) return null;
          const pct = Math.min(100, Math.round((s.promedio_dias/s.sla_objetivo_dias)*100));
          const color = s.en_riesgo ? (s.promedio_dias>s.sla_objetivo_dias?B.red:B.yellow) : B.green;
          return (
            <div key={tp.codigo}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:4}}>
                <span>{TIPO_LABEL[tp.codigo]}</span>
                <span style={{fontFamily:"'Share Tech Mono',monospace",color}}>
                  {Math.round(s.promedio_dias)} / SLA {s.sla_objetivo_dias}
                </span>
              </div>
              <div style={{height:8,background:B.deep,position:"relative"}}>
                <div style={{height:8,width:`${pct}%`,background:color,transition:"width .5s"}}/>
              </div>
              {s.responsables?.length>0 && (
                <div style={{background:B.redDim,borderLeft:`3px solid ${B.red}`,padding:"8px 10px",
                  marginTop:8,fontSize:10,lineHeight:1.7}}>
                  ⚠ <b style={{color:B.red}}>En zona de riesgo</b> — afectado por:{" "}
                  {s.responsables.map((r,i)=>(
                    <span key={r.empresa}>
                      {i>0&&", "}<b style={{color:B.yellow}}>{r.empresa}</b> ({Math.round(r.promedio_dias)}d)
                    </span>
                  ))}.
                  <div style={{marginTop:4}}>
                    Meta correctiva: {s.responsables.map((r,i)=>(
                      <span key={r.empresa}>
                        {i>0&&" · "}<b style={{color:B.yellow}}>{r.empresa}</b> debe bajar a{" "}
                        <b style={{color:B.green}}>≤{Math.round(r.meta_correctiva_dias)}d</b>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── BLOQUE 3: Tendencia con toggle ── */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
          ◈ 3 · TENDENCIA DE CUMPLIMIENTO SLA
        </span>
        <div style={{display:"flex",border:`1px solid ${B.border}`}}>
          {[["semanas","8 SEMANAS"],["meses","12 MESES"]].map(([v,l])=>(
            <button key={v} onClick={()=>setVistaTendencia(v)}
              style={{background:vistaTendencia===v?B.orange:B.deep,
                color:vistaTendencia===v?"#050507":B.t2,border:"none",
                padding:"4px 12px",fontSize:9,fontWeight:700,cursor:"pointer"}}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:20}}>
        {tendencia.length>0 ? (
          <TendenciaSVG puntos={tendencia} vista={vistaTendencia}/>
        ) : (
          <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:30}}>Sin datos suficientes todavía</div>
        )}
      </div>

      {/* ── BLOQUE 4: Ranking por equipo ── */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ 4 · RANKING DE TÉCNICOS — DENTRO DE CADA EQUIPO · MES EN CURSO
      </div>
      <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fit,minmax(240px,1fr))",gap:10,marginBottom:20}}>
        {Object.entries(ranking).map(([codEquipo, lista])=>{
          const emp = EMPRESAS.find(e=>e.codigo===codEquipo);
          const medallas = ["🥇","🥈","🥉"];
          return (
            <div key={codEquipo} style={{background:B.card,border:`1px solid ${B.border}`,
              borderTop:`2px solid ${emp?.color||B.orange}`,padding:12}}>
              <div style={{fontSize:11,fontWeight:900,color:emp?.color||B.orange,marginBottom:8}}>
                🛡 {emp?.nombre||codEquipo}
              </div>
              {lista.map((t,i)=>(
                <div key={t.id} style={{display:"flex",justifyContent:"space-between",
                  fontSize:11,padding:"4px 0",borderBottom:i<lista.length-1?`1px solid ${B.border}`:"none"}}>
                  <span>{medallas[i]||`${i+1}.`} {t.nombre}</span>
                  <span style={{fontFamily:"'Share Tech Mono',monospace",
                    color:t.score>=80?B.green:t.score>=60?B.yellow:B.red}}>{t.score} pts</span>
                </div>
              ))}
              {lista.length===0 && <div style={{fontSize:10,color:B.t3}}>Sin técnicos activos</div>}
            </div>
          );
        })}
        {Object.keys(ranking).length===0 && (
          <div style={{color:B.t3,fontSize:12,padding:20}}>Sin datos de equipos todavía</div>
        )}
      </div>

      {/* ── BLOQUE 5: Demanda por zona ── */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
          ◈ 5 · DEMANDA POR ZONA × TIPO DE PROCESO
        </span>
        <span style={{fontSize:9,color:B.t3,background:B.deep,border:`1px solid ${B.border}`,padding:"3px 8px"}}>
          📅 ÚLTIMOS {data.demanda_por_zona?.ventana_dias||90} DÍAS
        </span>
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,display:"flex",
        flexDirection:"column",gap:14}}>
        {zonas.map(z=>{
          const total = z.total_casos||1;
          // Orden SIEMPRE fijo — no depende de en qué orden llegaron los datos
          const ORDEN_TIPOS = ["INSTALACION","SERVICIO_TECNICO","RETIRO","VISITA_PROACTIVA","OTRO"];
          const ABREV = {INSTALACION:"INST",SERVICIO_TECNICO:"ST",RETIRO:"RET",VISITA_PROACTIVA:"VTP",OTRO:"OTRO"};
          const tipos = ORDEN_TIPOS
            .filter(tp => (z.por_tipo||{})[tp] > 0)
            .map(tp => [tp, z.por_tipo[tp]]);
          const coberturaColor = z.cobertura_pct==null ? B.t3
            : z.cobertura_pct>=90 ? B.green : z.cobertura_pct>=60 ? B.yellow : B.red;
          return (
            <div key={z.zona}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:4,flexWrap:"wrap",gap:4}}>
                <span><b>{z.zona}</b> · {z.total_casos} casos</span>
                <span style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                  {tipos.map(([tp,n])=>(
                    <span key={tp} style={{fontSize:8,background:`${TIPO_COLOR[tp]||B.t3}22`,
                      color:TIPO_COLOR[tp]||B.t3,padding:"1px 6px"}}>
                      {ABREV[tp]||tp.slice(0,4)} {n}
                    </span>
                  ))}
                </span>
              </div>
              <div style={{height:10,background:B.deep,display:"flex",overflow:"hidden"}}>
                {tipos.map(([tp,n])=>(
                  <div key={tp} style={{width:`${(n/total)*100}%`,background:TIPO_COLOR[tp]||B.t3}}/>
                ))}
              </div>
              <div style={{fontSize:9,marginTop:3,color:coberturaColor}}>
                {z.cobertura_pct==null
                  ? `${z.tecnicos_asignados} técnico(s) asignado(s)`
                  : z.cobertura_pct>=90
                    ? `✓ Capacidad adecuada · ${z.tecnicos_asignados} técnico(s) cubren demanda al ${z.cobertura_pct}%`
                    : `⚠ Capacidad limitada · ${z.tecnicos_asignados} técnico(s) cubren demanda al ${z.cobertura_pct}% (meta: ${z.meta_casos_dia} casos/técnico/día)`
                }
              </div>
            </div>
          );
        })}
        {zonas.length===0 && <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:20}}>Sin casos en los últimos 90 días</div>}
      </div>

      {/* ── BLOQUE 6: Reincidencia por terminal ── */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:24,marginBottom:10}}>
        <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
          ◈ 6 · REINCIDENCIA POR TERMINAL — CAUSA vs SÍNTOMA
        </span>
        <span style={{fontSize:9,color:B.t2,background:B.deep,border:`1px solid ${B.border}`,padding:"3px 8px"}}>
          📅 ÚLTIMOS {data.reincidencia_terminales?.ventana_dias||30} DÍAS
        </span>
      </div>
      <div style={{fontSize:11,color:B.t2,marginBottom:10,lineHeight:1.6}}>
        Terminales con 2 o más Servicios Técnicos en la ventana — señal de posible equipo defectuoso,
        falta de capacitación del cliente o diagnóstico incompleto en la visita anterior.
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
        {(data.reincidencia_terminales?.terminales||[]).length>0 ? (
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {data.reincidencia_terminales.terminales.map(t=>{
              const empData = EMPRESAS.find(e=>e.codigo===t.empresa);
              const critico = t.cantidad_st>=3;
              return (
                <div key={t.numero_serie} style={{
                  display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8,
                  padding:"10px 12px",background:critico?B.redDim:B.yellowDim,
                  borderLeft:`3px solid ${critico?B.red:B.yellow}`,
                }}>
                  <div>
                    <div style={{fontSize:12,fontWeight:700,color:B.t1}}>
                      {t.razon_social} <span style={{color:B.t2,fontWeight:400}}>· S/N {t.numero_serie}</span>
                    </div>
                    <div style={{fontSize:10,color:B.t2,marginTop:2}}>
                      {empData?.nombre||t.empresa} · visitas: {t.fechas?.join(" · ")}
                    </div>
                  </div>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900,
                    color:critico?B.red:B.yellow}}>
                    {t.cantidad_st}<span style={{fontSize:10}}> ST</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:20}}>
            ✓ Sin terminales reincidentes en la ventana — buena señal
          </div>
        )}
      </div>

      <div style={{fontSize:9,color:B.t3,marginTop:14,padding:"0 2px",lineHeight:1.6}}>
        * pp = puntos porcentuales (diferencia absoluta entre dos porcentajes) · Meta de productividad
        ajustable por departamento · Los valores marcados <SimBadge/> son una estimación mientras no se
        carguen los casos históricos reales.
      </div>

      {/* ── BLOQUE 7: Calidad de notas por técnico — solo Director/Regional ── */}
      {(esDirector||esRegional) && (
        <>
          <div style={{marginTop:24,marginBottom:10}}>
            <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
              ◈ 7 · CALIDAD DE NOTAS AL CIERRE — POR TÉCNICO
            </span>
          </div>
          <div style={{fontSize:11,color:B.t2,marginBottom:10,lineHeight:1.6}}>
            % de cierres con una nota que realmente aporta información (no vacía, no genérica tipo "ok").
            Notas de calidad ayudan a detectar patrones y mejorar el servicio al cliente.
          </div>
          <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
            {(data.calidad_notas_tecnico||[]).length>0 ? (
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {data.calidad_notas_tecnico.map(t=>{
                  const empData = EMPRESAS.find(e=>e.codigo===t.empresa);
                  const color = t.pct_notas_de_calidad>=80?B.green:t.pct_notas_de_calidad>=60?B.yellow:B.red;
                  return (
                    <div key={t.tecnico_id} style={{display:"flex",alignItems:"center",gap:10,
                      padding:"8px 10px",background:t.necesita_mejora?B.redDim:"transparent",
                      borderLeft:t.necesita_mejora?`3px solid ${B.red}`:`3px solid transparent`}}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:12,fontWeight:600,color:B.t1}}>
                          {t.nombre} <span style={{fontSize:10,color:B.t2,fontWeight:400}}>· {empData?.nombre||t.empresa}</span>
                        </div>
                        <div style={{fontSize:9,color:B.t2}}>{t.casos_evaluados} casos evaluados</div>
                      </div>
                      <div style={{width:120,height:8,background:B.deep}}>
                        <div style={{height:8,width:`${t.pct_notas_de_calidad}%`,background:color}}/>
                      </div>
                      <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,
                        color,width:50,textAlign:"right"}}>
                        {t.pct_notas_de_calidad}%
                      </div>
                      {t.necesita_mejora && <span style={{fontSize:9,color:B.red,fontWeight:700}}>⚠ MEJORAR</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:20}}>Sin datos suficientes todavía</div>
            )}
          </div>
        </>
      )}

      {/* ── BLOQUE 8: Análisis semanal de comentarios (IA) — Director/Regional ── */}
      {(esDirector||esRegional) && (
        <>
          <div style={{marginTop:24,marginBottom:10}}>
            <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
              ◈ 8 · PATRONES DETECTADOS EN COMENTARIOS — ANÁLISIS SEMANAL (IA)
            </span>
          </div>
          <div style={{fontSize:11,color:B.t2,marginBottom:10,lineHeight:1.6}}>
            Lee automáticamente los comentarios de cierre de la semana y detecta los problemas más
            frecuentes por tipo de proceso, con una acción correctiva sugerida. Se actualiza un tipo
            de proceso por día (lun: Servicio Técnico · mar: Instalación · mié: Retiro · jue: Visita Proactiva).
          </div>
          <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"repeat(auto-fit,minmax(280px,1fr))",gap:10}}>
            {TIPOS_PROCESO.map(tp=>{
              const an = (data.analisis_comentarios||{})[tp.codigo];
              const color = TIPO_COLOR[tp.codigo];
              return (
                <div key={tp.codigo} style={{background:B.card,border:`1px solid ${B.border}`,
                  borderTop:`2px solid ${color}`,padding:14}}>
                  <div style={{fontSize:11,fontWeight:700,color,marginBottom:8}}>{TIPO_LABEL[tp.codigo]}</div>
                  {!an ? (
                    <div>
                      <div style={{fontSize:10,color:B.t3,lineHeight:1.6,marginBottom:8}}>
                        Todavía no corrió el análisis real para este proceso — se genera
                        automáticamente su primer día programado.
                      </div>
                      <div style={{border:`1px dashed ${B.t3}55`,padding:"8px 10px"}}>
                        <div style={{fontSize:8,color:B.t3,fontWeight:700,letterSpacing:".08em",marginBottom:6}}>
                          EJEMPLO ILUSTRATIVO
                        </div>
                        {(EJEMPLOS_BLOQUE8[tp.codigo]||[]).map((ej,i)=>(
                          <div key={i} style={{marginBottom:i<EJEMPLOS_BLOQUE8[tp.codigo].length-1?8:0,fontStyle:"italic"}}>
                            <div style={{fontSize:11,color:B.t2}}>{ej.problema}</div>
                            <div style={{fontSize:10,color:B.t3}}>💡 {ej.accion_sugerida}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : an.problemas?.length>0 ? (
                    <div style={{display:"flex",flexDirection:"column",gap:10}}>
                      {an.problemas.map((p,i)=>{
                        const freqColor = p.frecuencia==="alta"?B.red:p.frecuencia==="media"?B.yellow:B.t2;
                        return (
                          <div key={i} style={{paddingBottom:10,borderBottom:i<an.problemas.length-1?`1px solid ${B.border}`:"none"}}>
                            <div style={{display:"flex",justifyContent:"space-between",gap:6,marginBottom:3}}>
                              <span style={{fontSize:12,fontWeight:600,color:B.t1}}>{p.problema}</span>
                              <span style={{fontSize:8,color:freqColor,fontWeight:700,flexShrink:0,
                                textTransform:"uppercase"}}>{p.frecuencia}</span>
                            </div>
                            <div style={{fontSize:11,color:B.t2,lineHeight:1.5}}>
                              💡 {p.accion_sugerida}
                            </div>
                          </div>
                        );
                      })}
                      <div style={{fontSize:9,color:B.t3,marginTop:2}}>
                        {an.casos_analizados} casos analizados · {an.generado_en ? new Date(an.generado_en).toLocaleDateString("es-UY") : ""}
                      </div>
                    </div>
                  ) : (
                    <div style={{fontSize:11,color:B.t3,lineHeight:1.6}}>
                      ✓ Sin patrones problemáticos detectados esta semana
                      {an.casos_analizados!=null && <div style={{fontSize:9,marginTop:4}}>{an.casos_analizados} casos analizados</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

// SVG simple de línea para la tendencia (sin librerías externas)
const TendenciaSVG = ({puntos, vista}) => {
  const vals = puntos.map(p=>p.sla_cumplido_pct).filter(v=>v!=null);
  if(vals.length===0) return <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:30}}>Sin datos</div>;
  const w = 600, h = 130, pad = 20;
  const min = 50, max = 100;
  const xStep = (w-pad*2)/(puntos.length-1||1);
  const yFor = v => h-40 - ((v-min)/(max-min))*(h-60);
  const pathPts = puntos.map((p,i)=>{
    const x = pad + i*xStep;
    const y = p.sla_cumplido_pct!=null ? yFor(p.sla_cumplido_pct) : null;
    return {x,y,val:p.sla_cumplido_pct,periodo:p.periodo};
  }).filter(p=>p.y!=null);
  const path = pathPts.map((p,i)=>`${i===0?"M":"L"}${p.x},${p.y}`).join(" ");
  const ultimo = pathPts[pathPts.length-1];

  const formatearFecha = (periodo) => {
    if(!periodo) return "";
    if(vista==="meses"){
      const [y,m] = periodo.split("-");
      const nombres = ["","Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
      return `${nombres[parseInt(m)]} ${y.slice(2)}`;
    }
    const d = new Date(periodo+"T12:00:00");
    return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}`;
  };
  // Mostrar cada N etiquetas para no amontonar si hay muchos puntos
  const mostrarCada = pathPts.length > 10 ? 2 : 1;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{width:"100%",height:"auto"}}>
      {[100,85,70].map(v=>(
        <g key={v}>
          <line x1={pad} y1={yFor(v)} x2={w-pad} y2={yFor(v)} stroke={B.border} strokeWidth={1}/>
          <text x={2} y={yFor(v)-2} fontSize={7} fill={B.t3}>{v}%</text>
        </g>
      ))}
      <polyline points={pathPts.map(p=>`${p.x},${p.y}`).join(" ")} fill="none" stroke={B.blue} strokeWidth={2.5}/>
      {ultimo && <circle cx={ultimo.x} cy={ultimo.y} r={4} fill={B.blue}/>}
      {ultimo && <text x={ultimo.x-24} y={ultimo.y-10} fontSize={10} fill={B.green} fontWeight="bold">{ultimo.val}%</text>}
      {/* Marcas de límite de semana/mes en el eje X */}
      {pathPts.map((p,i)=>(
        (i%mostrarCada===0 || i===pathPts.length-1) && (
          <g key={i}>
            <line x1={p.x} y1={h-38} x2={p.x} y2={h-32} stroke={B.t3} strokeWidth={1}/>
            <text x={p.x} y={h-18} fontSize={7} fill={B.t3} textAnchor="middle">{formatearFecha(p.periodo)}</text>
          </g>
        )
      ))}
    </svg>
  );
};


// ─── ANÁLISIS PROACTIVO — Bloque B ───────────────────────────
const AnalisisProactivo = ({toast, perfil}) => {
  const isMobile = useMobile();
  const esRegional = perfil?.rol==="REGIONAL";
  const esDirector = perfil?.rol==="DIRECTOR";
  const esSupervisor = perfil?.rol==="SUPERVISOR";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [justificandoId, setJustificandoId] = useState(null);
  const [textoJustif, setTextoJustif] = useState("");
  const [guardandoJustif, setGuardandoJustif] = useState(false);
  const equipoSel = (esRegional||esSupervisor) ? (perfil?.empresa_codigo||"") : "";

  const cargar = async () => {
    if(!ANALYTICS_API_URL){
      setError("Falta configurar VITE_ANALYTICS_API_URL");
      setLoading(false); return;
    }
    setLoading(true); setError(null);
    try{
      const params = new URLSearchParams();
      if(equipoSel) params.set("equipo", equipoSel);
      const res = await fetch(`${ANALYTICS_API_URL}/alertas?${params}`, {
        headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`},
      });
      if(!res.ok){
        const txt = await res.text().catch(()=>"");
        throw new Error(`${res.status} — ${txt.slice(0,200)}`);
      }
      setData(await res.json());
    }catch(e){
      setError(e.message||"Error al conectar con el motor de análisis");
    }finally{
      setLoading(false);
    }
  };

  useEffect(()=>{ cargar(); },[]);

  if(loading) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      height:300,gap:12}}>
      <Spin s={36}/>
      <div style={{fontSize:11,color:B.t3}}>Analizando desvíos y patrones del día...</div>
    </div>
  );

  if(error) return (
    <div style={{background:B.redDim,border:`1px solid ${B.red}44`,borderLeft:`3px solid ${B.red}`,
      padding:20,display:"flex",flexDirection:"column",gap:10}}>
      <div style={{fontSize:13,fontWeight:700,color:B.red}}>⚠ No se pudo cargar el análisis proactivo</div>
      <div style={{fontSize:12,color:B.t2,lineHeight:1.6,fontFamily:"'Share Tech Mono',monospace"}}>{error}</div>
      <div><Bb label="REINTENTAR" onClick={cargar} small color={B.red}/></div>
    </div>
  );

  if(!data) return null;

  const b1 = data.desvio_individual||[];
  const b2 = data.clusters_geograficos||[];
  const b3 = data.casos_outlier||[];
  const SEV_COLOR = {alta:B.red, media:B.yellow};

  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <Dot c={B.green} pulse s={7}/>
          <span style={{fontSize:9,color:B.green,fontWeight:700,letterSpacing:".1em"}}>MONITOREO ACTIVO · SE ACTUALIZA A DIARIO</span>
        </div>
        <Bb label="↻" onClick={cargar} small ghost color={B.orange}/>
      </div>
      <div style={{fontSize:10,color:B.t3,marginBottom:20}}>
        {esRegional ? `Equipo: ${EMPRESAS.find(e=>e.codigo===equipoSel)?.nombre||equipoSel}` : "Todos los equipos"}
        {" · "}Sin ruido innecesario: solo aparece acá lo que realmente se aparta de lo esperado.
      </div>

      {/* B1 */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ 1 · DESVÍO INDIVIDUAL — vs el propio promedio de 6 semanas
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:20}}>
        {b1.length>0 ? (
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {b1.map((a,i)=>(
              <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",
                padding:"10px 12px",background:a.severidad==="alta"?B.redDim:B.yellowDim,
                borderLeft:`3px solid ${SEV_COLOR[a.severidad]||B.t3}`}}>
                <span style={{fontSize:16,flexShrink:0}}>{a.severidad==="alta"?"🔴":"🟡"}</span>
                <span style={{fontSize:12,color:B.t1,lineHeight:1.5}}>{a.mensaje}</span>
              </div>
            ))}
          </div>
        ) : (
          <div>
            <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:"10px 0"}}>✓ Sin desvíos relevantes hoy</div>
            <div style={{display:"flex",gap:10,alignItems:"flex-start",padding:"10px 12px",
              background:"transparent",border:`1px dashed ${B.t3}55`,marginTop:6}}>
              <span style={{fontSize:16,flexShrink:0,opacity:0.5}}>🔴</span>
              <span style={{fontSize:12,color:B.t3,lineHeight:1.5,fontStyle:"italic"}}>
                <b>Ejemplo de cómo se vería una alerta real:</b> "Juan Pérez — tiempo de resolución subió
                de 1.2 a 2.4 días esta semana (+100% vs su propio promedio)"
              </span>
            </div>
          </div>
        )}
      </div>

      {/* B2 — solo Director, es geográfico sin dueño de equipo */}
      {esDirector && (
        <>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
            ◈ 2 · CLUSTERS GEOGRÁFICOS/TEMPORALES
          </div>
          <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:20}}>
            {b2.length>0 ? (
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {b2.map((a,i)=>(
                  <div key={i} style={{padding:"10px 12px",background:a.severidad==="alta"?B.redDim:B.yellowDim,
                    borderLeft:`3px solid ${SEV_COLOR[a.severidad]||B.t3}`,fontSize:12,color:B.t1,lineHeight:1.6}}>
                    {a.mensaje}
                  </div>
                ))}
              </div>
            ) : (
              <div>
                <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:"10px 0"}}>✓ Sin picos anormales detectados</div>
                <div style={{padding:"10px 12px",background:"transparent",border:`1px dashed ${B.t3}55`,
                  fontSize:12,color:B.t3,lineHeight:1.6,fontStyle:"italic",marginTop:6}}>
                  <b>Ejemplo de cómo se vería una alerta real:</b> "⚠ 8 casos de Servicio Técnico en
                  Ciudad de la Costa en los últimos 3 días — 3.2x lo habitual para esa zona. Posible
                  causa común (corte de luz, lote de hardware, problema de conectividad)."
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* B3 */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ 3 · CASOS OUTLIER — candidatos a revisión manual
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
        {b3.length>0 ? (
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {b3.map((o,i)=>{
              const abierto = justificandoId===o.caso_id;
              return (
                <div key={i} style={{background:B.deep,padding:"8px 10px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                    fontSize:12,flexWrap:"wrap",gap:6}}>
                    <span style={{color:B.t1}}>{o.razon_social} <span style={{color:B.t3}}>· {TIPO_LABEL[o.tipo_proceso]||o.tipo_proceso}</span></span>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontFamily:"'Share Tech Mono',monospace",color:B.red,fontWeight:700}}>
                        {o.tiempo_dias}d ({o.veces_promedio}x el promedio)
                      </span>
                      {o.justificado ? (
                        <span style={{fontSize:9,color:B.green,background:`${B.green}18`,padding:"2px 7px",fontWeight:700}}>
                          ✓ JUSTIFICADO
                        </span>
                      ) : (
                        <span style={{fontSize:9,color:B.yellow,background:`${B.yellow}18`,padding:"2px 7px",fontWeight:700}}>
                          ⚠ PENDIENTE
                        </span>
                      )}
                      {esSupervisor && !o.justificado && (
                        <Bb label={abierto?"CANCELAR":"JUSTIFICAR"} small ghost
                          color={abierto?B.t3:B.teal}
                          onClick={()=>{setJustificandoId(abierto?null:o.caso_id);setTextoJustif("");}}/>
                      )}
                    </div>
                  </div>
                  {o.justificado && o.justificacion && (
                    <div style={{fontSize:11,color:B.t2,marginTop:6,paddingTop:6,
                      borderTop:`1px solid ${B.border}`,fontStyle:"italic"}}>
                      "{o.justificacion}" — {o.justificado_por||"Supervisor"}
                    </div>
                  )}
                  {abierto && (
                    <div style={{marginTop:8,paddingTop:8,borderTop:`1px solid ${B.border}`,display:"flex",gap:8}}>
                      <input className="field" style={{flex:1,fontSize:12,padding:"7px 10px"}}
                        placeholder="Motivo breve del desvío..."
                        value={textoJustif} onChange={e=>setTextoJustif(e.target.value)}
                        maxLength={200}/>
                      <Bb label="GUARDAR" small color={B.teal} saving={guardandoJustif}
                        onClick={async()=>{
                          if(!textoJustif.trim()){ toast("Escribí un motivo breve"); return; }
                          setGuardandoJustif(true);
                          const {error} = await supabase.from("justificaciones_outlier").upsert({
                            caso_id: String(o.caso_id),
                            supervisor_id: perfil?.id,
                            supervisor_nombre: `${perfil?.nombre||""} ${perfil?.apellido||""}`.trim(),
                            justificacion: textoJustif.trim(),
                          }, {onConflict:"caso_id"});
                          setGuardandoJustif(false);
                          if(error){ toast("Error: "+error.message); return; }
                          toast("✓ Justificación guardada");
                          setJustificandoId(null);
                          cargar(); // refresca para traer el estado actualizado
                        }}/>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:20}}>✓ Sin casos atípicos</div>
        )}
      </div>
    </div>
  );
};

// ─── ANÁLISIS PREDICTIVO — Bloque C (Fase 1) ─────────────────
const CONFIANZA_COLOR = {alta:B.green, media:B.yellow, baja:B.red};
const CONFIANZA_LABEL = {alta:"ALTA", media:"MEDIA", baja:"BAJA"};

const AnalisisPredictivo = ({toast, perfil}) => {
  const [eventos, setEventos] = useState([]);
  const [pred, setPred] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [tipoVista, setTipoVista] = useState("proceso"); // proceso | zona
  const [tipoSel, setTipoSel] = useState("TOTAL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cargar = async () => {
    setLoading(true); setError(null);
    try{
      const {data} = await supabase.from("calendario_eventos").select("*").eq("activo",true).order("fecha");
      setEventos(data||[]);

      if(ANALYTICS_API_URL){
        const equipoParam = perfil?.rol==="REGIONAL" ? `equipo=${perfil.empresa_codigo}` : "";
        const [resTend, resForecast] = await Promise.all([
          fetch(`${ANALYTICS_API_URL}/radiografia${equipoParam?"?"+equipoParam:""}`, {
            headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`}}),
          fetch(`${ANALYTICS_API_URL}/prediccion${equipoParam?"?"+equipoParam:""}`, {
            headers:{Authorization:`Bearer ${ANALYTICS_API_SECRET}`}}),
        ]);
        if(resTend.ok){ const j = await resTend.json(); setPred(j.tendencia_historica||null); }
        if(resForecast.ok){ const j = await resForecast.json(); setForecast(j.forecast||null); }
      }
    }catch(e){
      setError(e.message);
    }finally{
      setLoading(false);
    }
  };

  useEffect(()=>{ cargar(); },[]);

  const hoy = new Date();
  const proximos = eventos.filter(e=>{
    const f = new Date(e.fecha+"T12:00:00");
    const diff = (f - hoy) / 86400000;
    return diff >= -1 && diff <= 60;
  });
  const IMPACTO_COLOR = {alto:B.red, medio:B.yellow, bajo:B.t2};

  if(loading) return <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:300}}><Spin s={36}/></div>;

  const conf = pred?.confianza || "baja";
  const NOMBRES_MES = ["","Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

  return (
    <div>
      {/* Confianza dinámica — ya no un cartel fijo, refleja los datos reales */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,borderLeft:`3px solid ${CONFIANZA_COLOR[conf]}`,
        padding:16,marginBottom:20,display:"flex",gap:12,alignItems:"flex-start",flexWrap:"wrap"}}>
        <span style={{fontSize:20}}>{conf==="alta"?"✓":conf==="media"?"◐":"ℹ"}</span>
        <div style={{fontSize:12,color:B.t2,lineHeight:1.6,flex:1,minWidth:220}}>
          <b style={{color:CONFIANZA_COLOR[conf]}}>Confianza: {CONFIANZA_LABEL[conf]}</b>
          {pred?.disponible ? (
            <> — basado en <b style={{color:B.t1}}>{pred.meses_analizados} meses</b> de historia operativa real.</>
          ) : (
            <> — {pred?.motivo || "todavía no hay suficiente historia cargada"}.</>
          )}
        </div>
        <Bb label="↻" onClick={cargar} small ghost color={B.orange}/>
      </div>

      {pred?.disponible && (
        <>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
            ◈ TENDENCIA HISTÓRICA — VOLUMEN Y SLA POR MES
          </div>
          <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:20}}>
            <div style={{display:"flex",gap:20,marginBottom:16,flexWrap:"wrap"}}>
              <div>
                <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>VOLUMEN</div>
                <div style={{fontSize:13,fontWeight:700,
                  color:pred.tendencia_volumen==="creciente"?B.orange:pred.tendencia_volumen==="decreciente"?B.blue:B.t2}}>
                  {pred.tendencia_volumen==="creciente"?"📈 Creciente":pred.tendencia_volumen==="decreciente"?"📉 Decreciente":"➡ Estable"}
                </div>
              </div>
              <div>
                <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>SLA</div>
                <div style={{fontSize:13,fontWeight:700,
                  color:pred.tendencia_sla==="mejorando"?B.green:pred.tendencia_sla==="empeorando"?B.red:B.t2}}>
                  {pred.tendencia_sla==="mejorando"?"↑ Mejorando":pred.tendencia_sla==="empeorando"?"↓ Empeorando":"➡ Estable"}
                  {pred.sla_actual!=null && ` (${pred.sla_hace_n_meses}% → ${pred.sla_actual}%)`}
                </div>
              </div>
              <div>
                <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>PROYECCIÓN PRÓXIMO MES</div>
                <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:900,color:B.purple}}>
                  ~{pred.proyeccion_proximo_mes} casos
                </div>
              </div>
            </div>

            {/* Mini gráfico de barras del volumen mensual */}
            <div style={{display:"flex",alignItems:"flex-end",gap:4,height:70,marginBottom:6}}>
              {pred.puntos.map((p,i)=>{
                const max = Math.max(...pred.puntos.map(x=>x.total));
                const alto = Math.max((p.total/max)*100, 4);
                return (
                  <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                    <div style={{width:"100%",height:`${alto}%`,background:i===pred.puntos.length-1?B.orange:B.blue,
                      borderRadius:"2px 2px 0 0",transition:"height .5s"}} title={`${p.total} casos`}/>
                    <div style={{fontSize:6,color:B.t3}}>{NOMBRES_MES[p.mes]}</div>
                  </div>
                );
              })}
            </div>
            <div style={{fontSize:9,color:B.t3,marginTop:8}}>
              Tendencia lineal simple, mes a mes — el panel de abajo (Prophet) ya da la
              proyección semanal con estacionalidad y bandas de confianza reales.
            </div>
          </div>
        </>
      )}

      {/* ── Forecast real con Prophet ── */}
      {forecast && (
        <>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
            marginBottom:10,flexWrap:"wrap",gap:8}}>
            <span style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em"}}>
              ◈ PROYECCIÓN SEMANAL (6 SEMANAS) — PROPHET
            </span>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{display:"flex",border:`1px solid ${B.border}`}}>
                {[["proceso","POR PROCESO"],["zona","POR ZONA"]].map(([v,l])=>(
                  <button key={v} onClick={()=>{setTipoVista(v);setTipoSel(v==="proceso"?"TOTAL":Object.keys(forecast.por_zona||{})[0]||"");}}
                    style={{background:tipoVista===v?B.orange:B.deep,color:tipoVista===v?"#050507":B.t2,
                      border:"none",padding:"6px 12px",fontSize:10,fontWeight:700,cursor:"pointer"}}>
                    {l}
                  </button>
                ))}
              </div>
              {tipoVista==="proceso" ? (
                <select className="field" style={{width:180,fontSize:12,padding:"6px 10px"}}
                  value={tipoSel} onChange={e=>setTipoSel(e.target.value)}>
                  <option value="TOTAL">Todos los procesos</option>
                  {TIPOS_PROCESO.map(t=><option key={t.codigo} value={t.codigo}>{TIPO_LABEL[t.codigo]}</option>)}
                </select>
              ) : (
                <select className="field" style={{width:180,fontSize:12,padding:"6px 10px"}}
                  value={tipoSel} onChange={e=>setTipoSel(e.target.value)}>
                  {Object.keys(forecast.por_zona||{}).map(z=><option key={z} value={z}>{z}</option>)}
                </select>
              )}
            </div>
          </div>
          {(() => {
            const f = tipoVista==="proceso" ? forecast.por_proceso?.[tipoSel] : forecast.por_zona?.[tipoSel];
            if(!f?.disponible) return (
              <div style={{background:B.card,border:`1px solid ${B.border}`,padding:20,
                textAlign:"center",color:B.t3,fontSize:12}}>
                {f?.motivo || "Sin datos suficientes para proyectar todavía"}
              </div>
            );
            const todosPuntos = [...f.historico, ...f.proyeccion];
            const maxVal = Math.max(...todosPuntos.map(p=>p.max ?? p.valor), 1);
            const anchoTotal = 560, alto = 90, pad = 10;
            const step = (anchoTotal-pad*2) / (todosPuntos.length-1 || 1);
            const yFor = v => alto - (v/maxVal)*(alto-16);
            const nHist = f.historico.length;
            return (
              <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
                <div style={{display:"flex",gap:20,marginBottom:14,flexWrap:"wrap"}}>
                  <div>
                    <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>CONFIANZA</div>
                    <div style={{fontSize:13,fontWeight:700,color:CONFIANZA_COLOR[f.confianza]}}>
                      {CONFIANZA_LABEL[f.confianza]}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>HISTORIA USADA</div>
                    <div style={{fontSize:13,fontWeight:700,color:B.t1}}>{f.semanas_historico} semanas</div>
                  </div>
                  <div>
                    <div style={{fontSize:9,color:B.t3,letterSpacing:".08em"}}>PRÓXIMA SEMANA</div>
                    <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:16,fontWeight:900,color:B.purple}}>
                      ~{f.proyeccion[0]?.valor} casos
                    </div>
                  </div>
                </div>
                <svg viewBox={`0 0 ${anchoTotal} ${alto+20}`} style={{width:"100%",height:"auto"}}>
                  {/* Banda de confianza de la proyección */}
                  {f.proyeccion.length>0 && (
                    <polygon
                      points={
                        f.proyeccion.map((p,i)=>`${pad+(nHist+i)*step},${yFor(p.max)}`).join(" ")+" "+
                        [...f.proyeccion].reverse().map((p,i)=>`${pad+(nHist+(f.proyeccion.length-1-i))*step},${yFor(p.min)}`).join(" ")
                      }
                      fill={B.purple} opacity="0.15"/>
                  )}
                  {/* Línea histórica */}
                  <polyline
                    points={f.historico.map((p,i)=>`${pad+i*step},${yFor(p.valor)}`).join(" ")}
                    fill="none" stroke={B.blue} strokeWidth="2"/>
                  {/* Línea proyectada */}
                  <polyline
                    points={f.proyeccion.map((p,i)=>`${pad+(nHist+i)*step},${yFor(p.valor)}`).join(" ")}
                    fill="none" stroke={B.purple} strokeWidth="2" strokeDasharray="4,3"/>
                  {/* Separador hoy */}
                  <line x1={pad+(nHist-1)*step} y1="0" x2={pad+(nHist-1)*step} y2={alto}
                    stroke={B.border} strokeWidth="1" strokeDasharray="2,2"/>
                </svg>
                <div style={{display:"flex",gap:16,fontSize:9,color:B.t3,marginTop:6}}>
                  <span><span style={{color:B.blue}}>●</span> Histórico real</span>
                  <span><span style={{color:B.purple}}>●</span> Proyectado</span>
                  <span style={{marginLeft:"auto"}}>Franja = banda de confianza (80%)</span>
                </div>
              </div>
            );
          })()}
        </>
      )}

      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:10}}>
        ◈ CALENDARIO DE EVENTOS COMERCIALES — PRÓXIMOS 60 DÍAS
      </div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
        {proximos.length>0 ? (
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {proximos.map(e=>{
              const f = new Date(e.fecha+"T12:00:00");
              return (
                <div key={e.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                  padding:"10px 12px",background:B.deep,borderLeft:`3px solid ${IMPACTO_COLOR[e.impacto_esperado]||B.t3}`}}>
                  <div>
                    <div style={{fontSize:12,fontWeight:600,color:B.t1}}>{e.nombre}</div>
                    <div style={{fontSize:10,color:B.t3}}>{f.toLocaleDateString("es-UY",{weekday:"long",day:"numeric",month:"long"})}</div>
                  </div>
                  <span style={{fontSize:9,fontWeight:700,textTransform:"uppercase",
                    color:IMPACTO_COLOR[e.impacto_esperado]||B.t3}}>{e.impacto_esperado}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{textAlign:"center",color:B.t3,fontSize:12,padding:20}}>Sin eventos próximos cargados</div>
        )}
      </div>

      <div style={{fontSize:9,color:B.t3,marginTop:14,padding:"0 2px",lineHeight:1.6}}>
        El calendario completo (todo el año) es editable desde CONFIG → Calendario de Eventos.
      </div>
    </div>
  );
};


const Analitica = ({ user, perfil, toast }) => {
  const [tab, setTab] = useState("descriptiva"); // descriptiva | proactiva | predictiva

  return (
    <div style={{maxWidth:1100,padding:"0 0 40px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MÓDULO DE</div>
          <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>ANALÍTICA OPERATIVA</h1>
        </div>
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:0,marginBottom:20,borderBottom:`1px solid ${B.border}`,flexWrap:"wrap"}}>
        <button className={`tab-btn ${tab==="descriptiva"?"on":""}`} onClick={()=>setTab("descriptiva")}>◈ ANÁLISIS DESCRIPTIVO</button>
        <button className={`tab-btn ${tab==="proactiva"?"on":""}`} onClick={()=>setTab("proactiva")}>⚡ ANÁLISIS PROACTIVO</button>
        <button className={`tab-btn ${tab==="predictiva"?"on":""}`} onClick={()=>setTab("predictiva")}>📈 ANÁLISIS PREDICTIVO</button>
      </div>

      {tab==="descriptiva" && <RadiografiaOperativa toast={toast} perfil={perfil}/>}
      {tab==="proactiva" && <AnalisisProactivo toast={toast} perfil={perfil}/>}
      {tab==="predictiva" && <AnalisisPredictivo toast={toast} perfil={perfil}/>}
    </div>
  );
};

// ─── LOGROS ──────────────────────────────────────────────────
const Logros = ({ user, toast }) => {
  const [perfil, setPerfil] = useState(null);

  useEffect(()=>{
    supabase.from("usuarios").select("*").eq("auth_id",user?.id).maybeSingle()
      .then(({data})=>setPerfil(data));
  },[]);

  const LOGROS_DEF = [
    {id:"primer_caso",   icono:"🎯", nombre:"Primer Caso",        desc:"Finalizaste tu primer caso",          xp:50,  condicion:p=>p?.casos_finalizados>=1},
    {id:"diez_casos",    icono:"⚡", nombre:"Velocista",          desc:"10 casos finalizados",                xp:200, condicion:p=>p?.casos_finalizados>=10},
    {id:"cincuenta",     icono:"🏆", nombre:"Medio Centenar",     desc:"50 casos finalizados",                xp:500, condicion:p=>p?.casos_finalizados>=50},
    {id:"sla_master",    icono:"⏱", nombre:"SLA Master",         desc:"100% SLA cumplido en una semana",     xp:300, condicion:()=>false},
    {id:"sin_cancelar",  icono:"💪", nombre:"Sin Rendirse",       desc:"30 días sin cancelaciones",           xp:400, condicion:()=>false},
    {id:"velocidad",     icono:"🚀", nombre:"Velocidad Máxima",   desc:"5 casos en un día",                   xp:250, condicion:()=>false},
    {id:"instalador",    icono:"📦", nombre:"Instalador Pro",     desc:"20 instalaciones completadas",        xp:350, condicion:p=>p?.instalaciones>=20},
    {id:"tecnico_elite", icono:"🔧", nombre:"Técnico Elite",      desc:"Nivel 50 alcanzado",                  xp:1000,condicion:p=>(p?.nivel||0)>=50},
  ];

  const xpTotal = perfil?.xp_total || 0;
  const nivel   = Math.floor(xpTotal/500)+1;
  const xpNivel = xpTotal%500;
  const pctNivel = Math.round(xpNivel/500*100);

  return (
    <div style={{maxWidth:600,padding:"0 0 40px"}}>
      <div style={{marginBottom:20}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MÓDULO DE</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>LOGROS Y PROGRESO</h1>
      </div>

      {/* XP y nivel */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:20,marginBottom:20,
        borderLeft:`4px solid ${B.orange}`}}>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
          <div style={{width:60,height:60,borderRadius:"50%",
            background:`linear-gradient(135deg,${B.orange},${B.amber})`,
            display:"flex",alignItems:"center",justifyContent:"center",
            fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:"#050507"}}>
            {nivel}
          </div>
          <div style={{flex:1}}>
            <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,color:B.orange}}>
              NIVEL {nivel}
            </div>
            <div style={{fontSize:12,color:B.t2,marginTop:2}}>
              {xpNivel} / 500 XP para el siguiente nivel
            </div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:22,fontWeight:700,color:B.amber}}>
              {xpTotal.toLocaleString()}
            </div>
            <div style={{fontSize:9,color:B.t3,letterSpacing:".1em"}}>XP TOTAL</div>
          </div>
        </div>
        <div style={{height:8,background:B.deep,borderRadius:4}}>
          <div style={{height:8,width:`${pctNivel}%`,borderRadius:4,
            background:`linear-gradient(90deg,${B.orange},${B.amber})`,transition:"width .5s"}}/>
        </div>
      </div>

      {/* Tabla XP por acción */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,marginBottom:20,overflow:"hidden"}}>
        <div style={{padding:"10px 16px",borderBottom:`1px solid ${B.border}`,fontSize:10,
          color:B.orange,fontWeight:700,letterSpacing:".12em"}}>◈ XP POR ACCIÓN</div>
        {XP_ACCIONES.map((a,i)=>(
          <div key={a.accion} style={{display:"flex",alignItems:"center",gap:12,
            padding:"12px 16px",
            borderBottom:i<XP_ACCIONES.length-1?`1px solid ${B.border}22`:"none",
            background:i%2===0?"transparent":B.deep+"44"}}>
            <span style={{fontSize:20,flexShrink:0}}>{a.icono}</span>
            <span style={{fontSize:13,color:B.t1,flex:1}}>{a.accion}</span>
            <span style={{fontFamily:"'Orbitron',sans-serif",fontSize:14,fontWeight:900,color:B.green}}>
              +{a.xp} XP
            </span>
          </div>
        ))}
      </div>

      {/* Logros */}
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:14}}>◈ LOGROS</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {LOGROS_DEF.map(l=>{
            const desbloqueado = l.condicion(perfil);
            return(
              <div key={l.id} style={{display:"flex",alignItems:"center",gap:14,
                padding:"12px 14px",
                background:desbloqueado?B.green+"11":B.deep,
                border:`1px solid ${desbloqueado?B.green+"44":B.border}`,
                borderRadius:2,opacity:desbloqueado?1:0.5}}>
                <span style={{fontSize:32,flexShrink:0,filter:desbloqueado?"none":"grayscale(1)"}}>
                  {l.icono}
                </span>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:desbloqueado?B.green:B.t2}}>
                    {l.nombre}
                  </div>
                  <div style={{fontSize:11,color:B.t3,marginTop:2}}>{l.desc}</div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:13,fontWeight:900,
                    color:desbloqueado?B.green:B.t3}}>
                    +{l.xp} XP
                  </div>
                  {desbloqueado&&<div style={{fontSize:9,color:B.green,marginTop:2}}>✓ DESBLOQUEADO</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ─── CONFIG NOTIFICACIONES ──────────────────────────────────
const ConfigNotificaciones = ({ user, minutosAntes, setMinutosAntes, toast }) => {
  const soportado = typeof Notification !== "undefined";
  const [permiso, setPermiso] = useState(soportado ? Notification.permission : "no_soportado");
  const [guardando, setGuardando] = useState(false);

  const solicitar = async () => {
    if(!soportado){ toast("Tu browser no soporta notificaciones"); return; }
    const r = await Notification.requestPermission();
    setPermiso(r);
    if(r==="granted") toast("✓ Notificaciones activadas");
    else if(r==="denied") toast("⚠ Permiso denegado — activalo desde la configuración del browser");
  };

  const probar = () => {
    if(permiso!=="granted") return;
    const n = new Notification("📦 RECORDATORIO DE PRUEBA · BOOLEAN", {
      body:"Así vas a ver los avisos de tus casos.\nFH2 (12-16) — desde las 12:00",
      tag:"boolean-test",
    });
    n.onclick = () => { window.focus(); n.close(); };
    setTimeout(()=>n.close(), 8000);
  };

  const guardar = async () => {
    setGuardando(true);
    await supabase.from("usuarios").update({ minutos_recordatorio: minutosAntes }).eq("auth_id", user.id);
    toast(`✓ Recordatorio configurado: ${minutosAntes} min + 10 min fijos`);
    setGuardando(false);
  };

  const PERM = {
    granted:{color:B.green, icon:"✓", label:"ACTIVAS", sub:"Recibirás recordatorios en este dispositivo"},
    denied:{color:B.red, icon:"✗", label:"BLOQUEADAS", sub:"Activá los permisos desde la configuración del browser"},
    default:{color:B.orange, icon:"?", label:"SIN CONFIGURAR", sub:"Tocá ACTIVAR para recibir recordatorios"},
    no_soportado:{color:B.t3, icon:"—", label:"NO SOPORTADO", sub:"Tu browser no soporta notificaciones push"},
  };
  const pi = PERM[permiso] || PERM.default;
  const OPCIONES = [15,20,30,45,60,90,120];

  return (
    <div>
      <div style={{background:B.card,border:`1px solid ${pi.color}44`,borderLeft:`4px solid ${pi.color}`,
        padding:16,marginBottom:16,display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
        <div style={{width:44,height:44,borderRadius:"50%",background:pi.color+"22",
          border:`2px solid ${pi.color}`,display:"flex",alignItems:"center",
          justifyContent:"center",fontSize:20,flexShrink:0}}>{pi.icon}</div>
        <div style={{flex:1,minWidth:180}}>
          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:12,fontWeight:900,
            color:pi.color,letterSpacing:".08em",marginBottom:3}}>NOTIFICACIONES {pi.label}</div>
          <div style={{fontSize:11,color:B.t2}}>{pi.sub}</div>
        </div>
        {permiso!=="granted"&&permiso!=="no_soportado"&&(
          <Bb label="ACTIVAR" onClick={solicitar} small color={B.orange}/>
        )}
        {permiso==="granted"&&(
          <Bb label="🔔 PROBAR" onClick={probar} small ghost color={B.green}/>
        )}
      </div>

      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:18}}>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:14}}>
          ◈ TIEMPO DE ANTICIPACIÓN
        </div>
        <div style={{fontSize:12,color:B.t2,marginBottom:14,lineHeight:1.6}}>
          Elegí cuántos minutos antes del inicio de la franja horaria querés recibir el primer aviso.
          El segundo aviso llega siempre <strong style={{color:B.t1}}>10 minutos antes</strong>, fijo.
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}}>
          {OPCIONES.map(min=>(
            <button key={min} onClick={()=>setMinutosAntes(min)}
              style={{padding:"8px 16px",fontFamily:"'Orbitron',sans-serif",fontWeight:700,
                fontSize:12,cursor:"pointer",transition:"all .15s",borderRadius:2,
                background:minutosAntes===min?B.orange:B.deep,
                color:minutosAntes===min?"#050507":B.t2,
                border:`1px solid ${minutosAntes===min?B.orange:B.border}`}}>
              {min>=60?`${min/60}h`:`${min}min`}
            </button>
          ))}
        </div>
        <Bb label={guardando?"GUARDANDO...":"GUARDAR CONFIGURACIÓN"} onClick={guardar}
          disabled={guardando||permiso!=="granted"}/>
        {permiso!=="granted"&&(
          <div style={{fontSize:10,color:B.t3,marginTop:8}}>Activá las notificaciones primero para guardar</div>
        )}
      </div>
    </div>
  );
};

// ─── NPS — panel del Director (Config → ⭐ NPS) ──────────────
const GestorNPS = ({toast}) => {
  const [cfg, setCfg] = useState({
    activa:false, fecha_desde:"", fecha_hasta:"",
    porcentaje_muestra:10, dias_antifraude_mismo_telefono:60,
  });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const cargar = async () => {
    setLoading(true);
    const {data} = await supabase.from("config_encuestas_nps").select("*").eq("id",1).single();
    if(data) setCfg({
      activa: !!data.activa,
      fecha_desde: data.fecha_desde||"",
      fecha_hasta: data.fecha_hasta||"",
      porcentaje_muestra: data.porcentaje_muestra??10,
      dias_antifraude_mismo_telefono: data.dias_antifraude_mismo_telefono??60,
    });
    const {data:envios} = await supabase.from("encuestas_nps").select("estado,puntaje");
    if(envios){
      const respondidas = envios.filter(e=>e.estado==="respondida");
      const puntajes = respondidas.map(e=>e.puntaje).filter(p=>p!=null);
      setStats({
        total: envios.length,
        enviadas: envios.filter(e=>e.estado==="enviada"||e.estado==="respondida").length,
        respondidas: respondidas.length,
        bloqueadas: envios.filter(e=>e.estado==="bloqueada_antifraude").length,
        promedio: puntajes.length ? (puntajes.reduce((a,b)=>a+b,0)/puntajes.length).toFixed(1) : null,
      });
    }
    setLoading(false);
  };

  useEffect(()=>{ cargar(); },[]);

  const guardar = async () => {
    if(cfg.activa && (!cfg.fecha_desde||!cfg.fecha_hasta)){
      toast("Completá fecha desde y hasta para activar el muestreo"); return;
    }
    if(cfg.activa && cfg.fecha_desde > cfg.fecha_hasta){
      toast("La fecha desde no puede ser posterior a la fecha hasta"); return;
    }
    setSaving(true);
    const {error} = await supabase.from("config_encuestas_nps").update({
      activa: cfg.activa,
      fecha_desde: cfg.fecha_desde||null,
      fecha_hasta: cfg.fecha_hasta||null,
      porcentaje_muestra: Number(cfg.porcentaje_muestra)||10,
      dias_antifraude_mismo_telefono: Number(cfg.dias_antifraude_mismo_telefono)||60,
      updated_by: "director", updated_at: new Date().toISOString(),
    }).eq("id",1);
    setSaving(false);
    if(error){ toast("Error: "+error.message); return; }
    invalidarConfigNPSCache();
    toast("✓ Configuración de encuestas NPS guardada");
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div style={{maxWidth:560}}>
      <div style={{fontSize:11,color:B.t2,marginBottom:20,lineHeight:1.6}}>
        Cuando está activo, un porcentaje de los casos <b style={{color:B.t1}}>finalizados exitosamente</b> por
        día le piden al técnico el celular del cliente para enviarle una breve encuesta de satisfacción
        (0 a 10 + comentario) por WhatsApp.
      </div>

      {/* Toggle activo/inactivo */}
      <label style={{display:"flex",alignItems:"center",gap:12,cursor:"pointer",
        padding:"14px 16px",background:B.card,border:`1px solid ${B.border}`,marginBottom:16}}>
        <input type="checkbox" checked={cfg.activa}
          onChange={e=>setCfg(c=>({...c,activa:e.target.checked}))}
          style={{width:18,height:18,accentColor:B.teal}}/>
        <div>
          <div style={{fontSize:13,fontWeight:700,color:cfg.activa?B.teal:B.t2}}>
            {cfg.activa?"Muestreo ACTIVO":"Muestreo INACTIVO"}
          </div>
          <div style={{fontSize:10,color:B.t3}}>Los técnicos solo ven el prompt cuando esto está activo</div>
        </div>
      </label>

      {/* Rango de fechas */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
        <div><FL label="Desde"/>
          <input type="date" className="field" value={cfg.fecha_desde}
            onChange={e=>setCfg(c=>({...c,fecha_desde:e.target.value}))}/></div>
        <div><FL label="Hasta"/>
          <input type="date" className="field" value={cfg.fecha_hasta}
            onChange={e=>setCfg(c=>({...c,fecha_hasta:e.target.value}))}/></div>
      </div>

      {/* % muestra */}
      <div style={{marginBottom:16}}>
        <FL label="% de casos exitosos que entran al sorteo cada día"/>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <input type="range" min="1" max="100" value={cfg.porcentaje_muestra}
            onChange={e=>setCfg(c=>({...c,porcentaje_muestra:e.target.value}))}
            style={{flex:1,accentColor:B.teal}}/>
          <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900,
            color:B.teal,minWidth:50,textAlign:"right"}}>{cfg.porcentaje_muestra}%</div>
        </div>
      </div>

      {/* Antifraude */}
      <div style={{marginBottom:24}}>
        <FL label="Días de bloqueo antifraude (mismo celular)"/>
        <input type="number" min="1" className="field" value={cfg.dias_antifraude_mismo_telefono}
          onChange={e=>setCfg(c=>({...c,dias_antifraude_mismo_telefono:e.target.value}))}
          style={{maxWidth:120}}/>
        <div style={{fontSize:10,color:B.t3,marginTop:4}}>
          Un mismo número no puede recibir otra encuesta dentro de esta ventana — evita que un
          técnico "confirme" su propio número repetidamente.
        </div>
      </div>

      <Bb label="GUARDAR CONFIGURACIÓN" onClick={guardar} saving={saving} full color={B.teal}/>

      {/* Stats */}
      {stats&&(
        <div style={{marginTop:32}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:12}}>
            ◈ RESUMEN
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
            <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 10px",textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:B.t1}}>{stats.total}</div>
              <div style={{fontSize:9,color:B.t3}}>enviadas total</div>
            </div>
            <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 10px",textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:B.green}}>{stats.respondidas}</div>
              <div style={{fontSize:9,color:B.t3}}>respondidas</div>
            </div>
            <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 10px",textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:B.amber}}>{stats.promedio??"—"}</div>
              <div style={{fontSize:9,color:B.t3}}>promedio NPS</div>
            </div>
            <div style={{background:B.card,border:`1px solid ${B.border}`,padding:"12px 10px",textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:20,fontWeight:900,color:B.red}}>{stats.bloqueadas}</div>
              <div style={{fontSize:9,color:B.t3}}>bloqueadas (antifraude)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// ─── MÓDULO DE STOCK — Almacenes, Catálogo y Paquetes ─────────
const ESTADO_PAQUETE_COLOR = {EN_TRANSITO:B.yellow, RECIBIDO:B.green};
const ESTADO_TERMINAL_LABEL = {
  ALMACEN:"En almacén", TECNICO:"En técnico", EN_TRANSITO_PAQUETE:"En tránsito",
  INSTALADA:"Instalada en cliente", A_DEVOLVER:"A devolver (con problema)",
};

const ModuloAlmacenes = ({user, perfil, toast}) => {
  const esDirector = perfil?.rol==="DIRECTOR";
  const esRegional = perfil?.rol==="REGIONAL";
  const esSupervisor = perfil?.rol==="SUPERVISOR";
  const esTecnico = perfil?.rol==="TECNICO";
  const [tab, setTab] = useState("almacenes");

  if(esTecnico) return <MiStockTecnico perfil={perfil} toast={toast}/>;

  const TABS = [
    {id:"almacenes", label:"🏬 ALMACENES"},
    {id:"paquetes", label:"📦 PAQUETES"},
    {id:"devoluciones", label:"↩ DEVOLUCIONES"},
    ...(esDirector ? [{id:"catalogo", label:"📋 CATÁLOGO"}] : []),
  ];

  return (
    <div style={{maxWidth:1000,padding:"0 0 40px"}}>
      <div style={{marginBottom:20}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MÓDULO DE</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>STOCK Y LOGÍSTICA</h1>
      </div>

      <div style={{display:"flex",gap:0,marginBottom:20,borderBottom:`1px solid ${B.border}`,flexWrap:"wrap"}}>
        {TABS.map(t=>(
          <button key={t.id} className={`tab-btn ${tab===t.id?"on":""}`} onClick={()=>setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab==="catalogo" && esDirector && <TabCatalogo toast={toast}/>}
      {tab==="almacenes" && <TabAlmacenes toast={toast} perfil={perfil} esDirector={esDirector}/>}
      {tab==="paquetes" && <TabPaquetes toast={toast} perfil={perfil} esDirector={esDirector} esRegional={esRegional} esSupervisor={esSupervisor}/>}
      {tab==="devoluciones" && <TabDevoluciones toast={toast} perfil={perfil} esDirector={esDirector}/>}
    </div>
  );
};

// ── TAB CATÁLOGO ────────────────────────────────────────────
const TabCatalogo = ({toast}) => {
  const [insumos, setInsumos] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nuevoInsumo, setNuevoInsumo] = useState({nombre:"",unidad:"unidad",stock_minimo:3});
  const [nuevoModelo, setNuevoModelo] = useState("");

  const cargar = async () => {
    setLoading(true);
    const [{data:i}, {data:m}] = await Promise.all([
      supabase.from("catalogo_insumos").select("*").order("nombre"),
      supabase.from("catalogo_modelos_terminal").select("*").order("nombre"),
    ]);
    setInsumos(i||[]); setModelos(m||[]); setLoading(false);
  };
  useEffect(()=>{ cargar(); },[]);

  const agregarInsumo = async () => {
    if(!nuevoInsumo.nombre.trim()){ toast("Escribí un nombre"); return; }
    const {error} = await supabase.from("catalogo_insumos").insert({
      nombre: nuevoInsumo.nombre.trim(), unidad: nuevoInsumo.unidad,
      stock_minimo: Number(nuevoInsumo.stock_minimo)||3,
    });
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Insumo agregado");
    setNuevoInsumo({nombre:"",unidad:"unidad",stock_minimo:3});
    cargar();
  };

  const agregarModelo = async () => {
    if(!nuevoModelo.trim()){ toast("Escribí un nombre"); return; }
    const {error} = await supabase.from("catalogo_modelos_terminal").insert({nombre: nuevoModelo.trim()});
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Modelo agregado");
    setNuevoModelo("");
    cargar();
  };

  const toggleActivo = async (tabla, id, activo) => {
    await supabase.from(tabla).update({activo:!activo}).eq("id",id);
    cargar();
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
      <div>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>INSUMOS GENÉRICOS</div>
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:14,marginBottom:10}}>
          <div style={{display:"flex",gap:6,marginBottom:8}}>
            <input className="field" placeholder="Nombre (ej: Cargador USB-C)" style={{flex:2,fontSize:12,padding:"7px 10px"}}
              value={nuevoInsumo.nombre} onChange={e=>setNuevoInsumo(v=>({...v,nombre:e.target.value}))}/>
            <input className="field" placeholder="Unidad" style={{flex:1,fontSize:12,padding:"7px 10px"}}
              value={nuevoInsumo.unidad} onChange={e=>setNuevoInsumo(v=>({...v,unidad:e.target.value}))}/>
            <input className="field" type="number" placeholder="Mín." style={{width:60,fontSize:12,padding:"7px 10px"}}
              value={nuevoInsumo.stock_minimo} onChange={e=>setNuevoInsumo(v=>({...v,stock_minimo:e.target.value}))}/>
          </div>
          <Bb label="+ AGREGAR INSUMO" small full color={B.teal} onClick={agregarInsumo}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:4}}>
          {insumos.map(i=>(
            <div key={i.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
              padding:"8px 12px",background:B.card,border:`1px solid ${B.border}`,opacity:i.activo?1:0.4}}>
              <span style={{fontSize:12}}>{i.nombre} <span style={{color:B.t3}}>({i.unidad}, mín. {i.stock_minimo})</span></span>
              <button onClick={()=>toggleActivo("catalogo_insumos",i.id,i.activo)}
                style={{background:"none",border:"none",color:i.activo?B.green:B.t3,fontSize:11,cursor:"pointer"}}>
                {i.activo?"✓ Activo":"Inactivo"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>MODELOS DE TERMINAL</div>
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:14,marginBottom:10}}>
          <div style={{display:"flex",gap:6,marginBottom:8}}>
            <input className="field" placeholder="Nombre (ej: Ingenico Move 5000)" style={{flex:1,fontSize:12,padding:"7px 10px"}}
              value={nuevoModelo} onChange={e=>setNuevoModelo(e.target.value)}/>
          </div>
          <Bb label="+ AGREGAR MODELO" small full color={B.teal} onClick={agregarModelo}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:4}}>
          {modelos.map(m=>(
            <div key={m.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
              padding:"8px 12px",background:B.card,border:`1px solid ${B.border}`,opacity:m.activo?1:0.4}}>
              <span style={{fontSize:12}}>{m.nombre}</span>
              <button onClick={()=>toggleActivo("catalogo_modelos_terminal",m.id,m.activo)}
                style={{background:"none",border:"none",color:m.activo?B.green:B.t3,fontSize:11,cursor:"pointer"}}>
                {m.activo?"✓ Activo":"Inactivo"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ── TAB ALMACENES ───────────────────────────────────────────
const TabAlmacenes = ({toast, perfil, esDirector}) => {
  const [almacenes, setAlmacenes] = useState([]);
  const [supervisores, setSupervisores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNuevo, setShowNuevo] = useState(false);
  const [verDetalle, setVerDetalle] = useState(null);
  const [nuevo, setNuevo] = useState({propietario:"",departamento:"",localidad:"",direccion:"",telefono:"",responsable_id:""});

  const cargar = async () => {
    setLoading(true);
    const [{data:a}, {data:s}] = await Promise.all([
      supabase.from("almacenes").select("*").order("tipo").order("propietario"),
      supabase.from("usuarios").select("id,nombre,apellido,rol").in("rol",["SUPERVISOR","REGIONAL"]),
    ]);
    setAlmacenes(a||[]); setSupervisores(s||[]); setLoading(false);
  };
  useEffect(()=>{ cargar(); },[]);

  const crearAlmacen = async () => {
    if(!nuevo.propietario||!nuevo.departamento){ toast("Completá al menos propietario y departamento"); return; }
    const resp = supervisores.find(s=>s.id===nuevo.responsable_id);
    const {error} = await supabase.from("almacenes").insert({
      tipo:"EQUIPO", propietario:nuevo.propietario, departamento:nuevo.departamento,
      localidad:nuevo.localidad, direccion:nuevo.direccion, telefono:nuevo.telefono,
      responsable_id: nuevo.responsable_id||null,
      responsable_nombre: resp?`${resp.nombre} ${resp.apellido}`:null,
    });
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Almacén creado");
    setShowNuevo(false);
    setNuevo({propietario:"",departamento:"",localidad:"",direccion:"",telefono:"",responsable_id:""});
    cargar();
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  if(verDetalle) return <DetalleAlmacen almacen={verDetalle} onVolver={()=>setVerDetalle(null)} toast={toast}/>;

  return (
    <div>
      {esDirector && (
        <div style={{marginBottom:16}}>
          <Bb label={showNuevo?"CANCELAR":"+ NUEVO ALMACÉN DE EQUIPO"} small
            color={showNuevo?B.t3:B.orange} onClick={()=>setShowNuevo(v=>!v)}/>
        </div>
      )}
      {showNuevo && (
        <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
            <div><FL label="Propietario (equipo)"/>
              <select className="field" value={nuevo.propietario} onChange={e=>setNuevo(v=>({...v,propietario:e.target.value}))}>
                <option value="">Elegir...</option>
                {EMPRESAS.map(e=><option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
              </select></div>
            <div><FL label="Departamento"/>
              <select className="field" value={nuevo.departamento} onChange={e=>setNuevo(v=>({...v,departamento:e.target.value}))}>
                <option value="">Elegir...</option>
                {DEPARTAMENTOS_UY.map(d=><option key={d} value={d}>{d}</option>)}
              </select></div>
            <div><FL label="Localidad"/>
              <input className="field" value={nuevo.localidad} onChange={e=>setNuevo(v=>({...v,localidad:e.target.value}))}/></div>
            <div><FL label="Teléfono"/>
              <input className="field" value={nuevo.telefono} onChange={e=>setNuevo(v=>({...v,telefono:e.target.value}))}/></div>
            <div style={{gridColumn:"span 2"}}><FL label="Dirección"/>
              <input className="field" value={nuevo.direccion} onChange={e=>setNuevo(v=>({...v,direccion:e.target.value}))}/></div>
            <div style={{gridColumn:"span 2"}}><FL label="Responsable"/>
              <select className="field" value={nuevo.responsable_id} onChange={e=>setNuevo(v=>({...v,responsable_id:e.target.value}))}>
                <option value="">Elegir supervisor o regional...</option>
                {supervisores.map(s=><option key={s.id} value={s.id}>{s.nombre} {s.apellido} ({s.rol})</option>)}
              </select></div>
          </div>
          <Bb label="GUARDAR ALMACÉN" color={B.green} onClick={crearAlmacen}/>
        </div>
      )}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:12}}>
        {almacenes.map(a=>(
          <div key={a.id} onClick={()=>setVerDetalle(a)} style={{background:B.card,border:`1px solid ${B.border}`,
            borderTop:`3px solid ${a.tipo==="CENTRAL"?B.purple:B.orange}`,padding:16,cursor:"pointer",transition:"transform .15s"}}
            onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"}
            onMouseLeave={e=>e.currentTarget.style.transform="none"}>
            <div style={{fontSize:9,color:B.t3,letterSpacing:".08em",marginBottom:4}}>
              {a.tipo==="CENTRAL"?"ALMACÉN CENTRAL":"ALMACÉN DE EQUIPO"}
            </div>
            <div style={{fontSize:14,fontWeight:700,color:B.t1}}>{a.propietario}</div>
            {a.departamento && <div style={{fontSize:11,color:B.t2,marginTop:2}}>📍 {a.departamento}{a.localidad?` — ${a.localidad}`:""}</div>}
            {a.direccion && <div style={{fontSize:10,color:B.t3,marginTop:4}}>{a.direccion}</div>}
            {a.responsable_nombre && <div style={{fontSize:10,color:B.t3,marginTop:2}}>👤 {a.responsable_nombre}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

const DetalleAlmacen = ({almacen, onVolver, toast}) => {
  const [insumos, setInsumos] = useState([]);
  const [terminales, setTerminales] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    Promise.all([
      supabase.from("stock_insumos").select("*, catalogo_insumos(nombre,unidad)").eq("almacen_id",almacen.id),
      supabase.from("terminales").select("*, catalogo_modelos_terminal(nombre)").eq("almacen_id",almacen.id),
    ]).then(([{data:i},{data:t}])=>{
      setInsumos(i||[]); setTerminales(t||[]); setLoading(false);
    });
  },[almacen.id]);

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div>
      <Bb label="← VOLVER" small ghost color={B.t3} onClick={onVolver}/>
      <h3 style={{fontSize:16,fontWeight:700,margin:"16px 0 4px"}}>{almacen.propietario}</h3>
      <div style={{fontSize:11,color:B.t3,marginBottom:20}}>{almacen.departamento} {almacen.localidad?`— ${almacen.localidad}`:""}</div>

      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>INSUMOS EN STOCK</div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:14,marginBottom:20}}>
        {insumos.length>0 ? insumos.map(i=>(
          <div key={i.id} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",
            borderBottom:`1px solid ${B.border}`,fontSize:12}}>
            <span>{i.catalogo_insumos?.nombre}</span>
            <span style={{fontFamily:"'Share Tech Mono',monospace",color:i.cantidad<=3?B.red:B.t1}}>
              {i.cantidad} {i.catalogo_insumos?.unidad}
            </span>
          </div>
        )) : <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:10}}>Sin insumos</div>}
      </div>

      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>TERMINALES EN STOCK</div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:14}}>
        {terminales.length>0 ? terminales.map(t=>(
          <div key={t.id} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",
            borderBottom:`1px solid ${B.border}`,fontSize:12}}>
            <span>{t.catalogo_modelos_terminal?.nombre} <span style={{color:B.t3}}>· S/N {t.numero_serie}</span></span>
            <span style={{color:B.green}}>{ESTADO_TERMINAL_LABEL[t.estado]}</span>
          </div>
        )) : <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:10}}>Sin terminales</div>}
      </div>
    </div>
  );
};


// ── TAB PAQUETES ────────────────────────────────────────────
const TabPaquetes = ({toast, perfil, esDirector, esRegional, esSupervisor}) => {
  const [paquetes, setPaquetes] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [insumosCat, setInsumosCat] = useState([]);
  const [terminalesCentral, setTerminalesCentral] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNuevo, setShowNuevo] = useState(false);
  const [confirmando, setConfirmando] = useState(null);

  const cargar = async () => {
    setLoading(true);
    const [{data:p},{data:a},{data:ic}] = await Promise.all([
      supabase.from("paquetes").select("*, almacenes:almacen_destino_id(propietario,departamento,responsable_id)")
        .order("enviado_at",{ascending:false}),
      supabase.from("almacenes").select("*"),
      supabase.from("catalogo_insumos").select("*").eq("activo",true),
    ]);
    setPaquetes(p||[]); setAlmacenes(a||[]); setInsumosCat(ic||[]);
    const central = (a||[]).find(x=>x.tipo==="CENTRAL");
    if(central){
      const {data:t} = await supabase.from("terminales").select("*, catalogo_modelos_terminal(nombre)")
        .eq("almacen_id",central.id).eq("estado","ALMACEN");
      setTerminalesCentral(t||[]);
    }
    setLoading(false);
  };
  useEffect(()=>{ cargar(); },[]);

  const puedeConfirmar = (paq) => {
    if(paq.estado!=="EN_TRANSITO") return false;
    if(!esRegional && !esSupervisor) return false;
    const alm = almacenes.find(a=>a.id===paq.almacen_destino_id);
    return alm?.propietario===perfil?.empresa_codigo;
  };

  const confirmarRecepcion = async (paq) => {
    setConfirmando(paq.id);
    const {error} = await supabase.rpc("confirmar_paquete",{
      p_paquete_id: paq.id, p_confirmador_id: perfil?.id,
      p_confirmador_nombre: `${perfil?.nombre||""} ${perfil?.apellido||""}`.trim(),
    });
    setConfirmando(null);
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Paquete confirmado — stock actualizado en tu almacén");
    cargar();
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div>
      {esDirector && (
        <div style={{marginBottom:16}}>
          <Bb label={showNuevo?"CANCELAR":"+ ENVIAR PAQUETE"} small color={showNuevo?B.t3:B.orange} onClick={()=>setShowNuevo(v=>!v)}/>
        </div>
      )}
      {showNuevo && (
        <FormNuevoPaquete almacenes={almacenes} insumosCat={insumosCat} terminalesCentral={terminalesCentral}
          perfil={perfil} toast={toast} onDone={()=>{setShowNuevo(false);cargar();}}/>
      )}

      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {paquetes.map(p=>(
          <div key={p.id} style={{background:B.card,border:`1px solid ${B.border}`,
            borderLeft:`3px solid ${ESTADO_PAQUETE_COLOR[p.estado]}`,padding:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:8}}>
              <div style={{display:"flex",gap:12,alignItems:"center"}}>
                {p.foto_url && <img src={p.foto_url} alt="" style={{width:48,height:48,objectFit:"cover",borderRadius:2}}/>}
                <div>
                  <div style={{fontSize:12,fontWeight:700,fontFamily:"'Share Tech Mono',monospace",color:B.orange}}>
                    📦 {p.numero_rastreo}
                  </div>
                  <div style={{fontSize:11,color:B.t2,marginTop:2}}>
                    → {p.almacenes?.propietario} ({p.almacenes?.departamento})
                  </div>
                  <div style={{fontSize:9,color:B.t3,marginTop:2}}>
                    Enviado {new Date(p.enviado_at).toLocaleDateString("es-UY")} por {p.enviado_por_nombre||"—"}
                  </div>
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
                <span style={{fontSize:9,fontWeight:700,padding:"3px 9px",
                  background:`${ESTADO_PAQUETE_COLOR[p.estado]}22`,color:ESTADO_PAQUETE_COLOR[p.estado]}}>
                  {p.estado==="EN_TRANSITO"?"🚚 EN TRÁNSITO":"✓ RECIBIDO"}
                </span>
                {puedeConfirmar(p) && (
                  <Bb label="CONFIRMAR RECEPCIÓN" small color={B.green} saving={confirmando===p.id}
                    onClick={()=>confirmarRecepcion(p)}/>
                )}
                {p.estado==="RECIBIDO" && p.recibido_por_nombre && (
                  <span style={{fontSize:9,color:B.t3}}>por {p.recibido_por_nombre}</span>
                )}
              </div>
            </div>
          </div>
        ))}
        {paquetes.length===0 && <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:30}}>Sin paquetes enviados todavía</div>}
      </div>
    </div>
  );
};

const FormNuevoPaquete = ({almacenes, insumosCat, terminalesCentral, perfil, toast, onDone}) => {
  const [rastreo, setRastreo] = useState("");
  const [destino, setDestino] = useState("");
  const [foto, setFoto] = useState(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [items, setItems] = useState([]); // {tipo, insumo_id?, cantidad?, terminal_id?}
  const [tipoNuevo, setTipoNuevo] = useState("INSUMO");
  const [insumoSel, setInsumoSel] = useState("");
  const [cantidadSel, setCantidadSel] = useState(1);
  const [terminalSel, setTerminalSel] = useState("");
  const [guardando, setGuardando] = useState(false);

  const almacenesEquipo = almacenes.filter(a=>a.tipo==="EQUIPO");
  const terminalesDisponibles = terminalesCentral.filter(t=>!items.some(i=>i.terminal_id===t.id));

  const agregarItem = () => {
    if(tipoNuevo==="INSUMO"){
      if(!insumoSel){ toast("Elegí un insumo"); return; }
      setItems(v=>[...v, {tipo:"INSUMO", insumo_id:Number(insumoSel), cantidad:Number(cantidadSel)||1,
        _nombre: insumosCat.find(i=>i.id===Number(insumoSel))?.nombre}]);
      setInsumoSel(""); setCantidadSel(1);
    } else {
      if(!terminalSel){ toast("Elegí una terminal"); return; }
      const t = terminalesCentral.find(t=>t.id===Number(terminalSel));
      setItems(v=>[...v, {tipo:"TERMINAL", terminal_id:Number(terminalSel),
        _nombre:`${t?.catalogo_modelos_terminal?.nombre} · S/N ${t?.numero_serie}`}]);
      setTerminalSel("");
    }
  };

  const quitarItem = (idx) => setItems(v=>v.filter((_,i)=>i!==idx));

  const subirFoto = async (file) => {
    setSubiendoFoto(true);
    try{
      const ext = file.name.split(".").pop();
      const path = `paquetes/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const {error} = await supabase.storage.from("boolean-adjuntos").upload(path, file, {upsert:false});
      if(error) throw error;
      const {data} = supabase.storage.from("boolean-adjuntos").getPublicUrl(path);
      setFoto(data.publicUrl);
      toast("✓ Foto cargada");
    }catch(e){ toast("Error al subir foto: "+e.message); }
    setSubiendoFoto(false);
  };

  const enviarPaquete = async () => {
    if(!rastreo.trim()){ toast("Ingresá un número de rastreo"); return; }
    if(!destino){ toast("Elegí el almacén de destino"); return; }
    if(items.length===0){ toast("Agregá al menos un ítem"); return; }
    setGuardando(true);

    const central = almacenes.find(a=>a.tipo==="CENTRAL");
    const {data:paq, error} = await supabase.from("paquetes").insert({
      numero_rastreo: rastreo.trim(), foto_url: foto,
      almacen_origen_id: central?.id, almacen_destino_id: Number(destino),
      enviado_por: perfil?.id, enviado_por_nombre: `${perfil?.nombre||""} ${perfil?.apellido||""}`.trim(),
    }).select().single();

    if(error){ toast("Error: "+error.message); setGuardando(false); return; }

    const filas = items.map(it=>({
      paquete_id: paq.id, tipo: it.tipo,
      insumo_id: it.insumo_id||null, cantidad: it.cantidad||null, terminal_id: it.terminal_id||null,
    }));
    await supabase.from("paquete_items").insert(filas);

    // Marcar terminales incluidas como EN_TRANSITO_PAQUETE
    const terminalIds = items.filter(i=>i.tipo==="TERMINAL").map(i=>i.terminal_id);
    if(terminalIds.length>0){
      await supabase.from("terminales").update({estado:"EN_TRANSITO_PAQUETE"}).in("id",terminalIds);
    }

    setGuardando(false);
    toast("✓ Paquete enviado");
    onDone();
  };

  return (
    <div style={{background:B.card,border:`1px solid ${B.border}`,padding:16,marginBottom:16}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        <div><FL label="Número de rastreo"/>
          <input className="field" placeholder="TRACK-2026-0001" value={rastreo} onChange={e=>setRastreo(e.target.value)}/></div>
        <div><FL label="Almacén destino"/>
          <select className="field" value={destino} onChange={e=>setDestino(e.target.value)}>
            <option value="">Elegir...</option>
            {almacenesEquipo.map(a=><option key={a.id} value={a.id}>{a.propietario} — {a.departamento}</option>)}
          </select></div>
      </div>

      <FL label="Foto del paquete"/>
      <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:14}}>
        {foto && <img src={foto} alt="" style={{width:56,height:56,objectFit:"cover",borderRadius:2}}/>}
        <input type="file" accept="image/*" disabled={subiendoFoto}
          onChange={e=>e.target.files[0]&&subirFoto(e.target.files[0])}
          style={{fontSize:11,color:B.t2}}/>
        {subiendoFoto && <Spin s={16}/>}
      </div>

      <FL label="Ítems del paquete"/>
      <div style={{display:"flex",gap:6,marginBottom:8,flexWrap:"wrap"}}>
        <select className="field" style={{width:110}} value={tipoNuevo} onChange={e=>setTipoNuevo(e.target.value)}>
          <option value="INSUMO">Insumo</option>
          <option value="TERMINAL">Terminal</option>
        </select>
        {tipoNuevo==="INSUMO" ? (
          <>
            <select className="field" style={{flex:1}} value={insumoSel} onChange={e=>setInsumoSel(e.target.value)}>
              <option value="">Elegir insumo...</option>
              {insumosCat.map(i=><option key={i.id} value={i.id}>{i.nombre}</option>)}
            </select>
            <input className="field" type="number" min="1" style={{width:70}} value={cantidadSel}
              onChange={e=>setCantidadSel(e.target.value)}/>
          </>
        ) : (
          <select className="field" style={{flex:1}} value={terminalSel} onChange={e=>setTerminalSel(e.target.value)}>
            <option value="">Elegir terminal disponible en central...</option>
            {terminalesDisponibles.map(t=>(
              <option key={t.id} value={t.id}>{t.catalogo_modelos_terminal?.nombre} · S/N {t.numero_serie}</option>
            ))}
          </select>
        )}
        <Bb label="+" small color={B.teal} onClick={agregarItem}/>
      </div>

      {items.length>0 && (
        <div style={{display:"flex",flexDirection:"column",gap:4,marginBottom:14}}>
          {items.map((it,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
              padding:"6px 10px",background:B.deep,fontSize:11}}>
              <span>{it.tipo==="INSUMO"?`${it.cantidad}x `:""}{it._nombre}</span>
              <button onClick={()=>quitarItem(i)} style={{background:"none",border:"none",color:B.red,cursor:"pointer"}}>✕</button>
            </div>
          ))}
        </div>
      )}

      <Bb label="ENVIAR PAQUETE" color={B.orange} saving={guardando} onClick={enviarPaquete}/>
    </div>
  );
};


// ── MI STOCK — vista del Técnico ────────────────────────────
const MiStockTecnico = ({perfil, toast}) => {
  const [insumos, setInsumos] = useState([]);
  const [terminales, setTerminales] = useState([]);
  const [transferPendientes, setTransferPendientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmando, setConfirmando] = useState(null);
  const [devolviendo, setDevolviendo] = useState(null);
  const [motivoDevol, setMotivoDevol] = useState("");

  const miId = perfil?.auth_id || perfil?.id;

  const cargar = async () => {
    setLoading(true);
    const [{data:i},{data:t},{data:tr}] = await Promise.all([
      supabase.from("stock_insumos").select("*, catalogo_insumos(nombre,unidad,stock_minimo)").eq("tecnico_id",miId),
      supabase.from("terminales").select("*, catalogo_modelos_terminal(nombre)").eq("tecnico_id",miId).in("estado",["TECNICO","A_DEVOLVER"]),
      supabase.from("transferencias").select("*, almacenes:almacen_origen_id(propietario,departamento)")
        .eq("tecnico_destino_id",miId).eq("estado","PENDIENTE"),
    ]);
    setInsumos(i||[]); setTerminales(t||[]); setTransferPendientes(tr||[]);
    setLoading(false);
  };
  useEffect(()=>{ if(miId) cargar(); },[miId]);

  const confirmarTransferencia = async (tr) => {
    setConfirmando(tr.id);
    const {error} = await supabase.rpc("confirmar_transferencia",{
      p_transferencia_id: tr.id, p_confirmador_id: miId,
    });
    setConfirmando(null);
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Transferencia confirmada — ya la tenés en tu stock");
    cargar();
  };

  const confirmarDevolucion = async (terminal) => {
    if(!motivoDevol.trim()){ toast("Describí brevemente el problema"); return; }
    const {error:e1} = await supabase.from("terminales").update({
      estado:"A_DEVOLVER", problema_reportado: motivoDevol.trim(), updated_at: new Date().toISOString(),
    }).eq("id",terminal.id);
    if(e1){ toast("Error: "+e1.message); return; }
    await supabase.from("consumo_terminales").insert({
      terminal_id: terminal.id, tecnico_id: miId,
      tipo_operacion:"DEVUELTA_CON_PROBLEMA", problema_reportado: motivoDevol.trim(),
    });
    toast("✓ Terminal marcada a devolver — tu Supervisor la va a recoger");
    setDevolviendo(null); setMotivoDevol("");
    cargar();
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div style={{maxWidth:700,padding:"0 0 40px"}}>
      <div style={{marginBottom:20}}>
        <div style={{fontSize:9,color:B.t3,fontWeight:700,letterSpacing:".18em"}}>MI</div>
        <h1 style={{fontFamily:"'Orbitron',sans-serif",fontSize:18,fontWeight:900}}>STOCK</h1>
      </div>

      {/* Transferencias pendientes de confirmar */}
      {transferPendientes.length>0 && (
        <div style={{marginBottom:24}}>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>
            ⏳ TRANSFERENCIAS PENDIENTES DE CONFIRMAR
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {transferPendientes.map(tr=>(
              <div key={tr.id} style={{background:B.yellowDim,border:`1px solid ${B.yellow}44`,
                borderLeft:`3px solid ${B.yellow}`,padding:14,display:"flex",justifyContent:"space-between",
                alignItems:"center",flexWrap:"wrap",gap:8}}>
                <div>
                  <div style={{fontSize:12,fontWeight:700,color:B.t1}}>
                    Desde {tr.almacenes?.propietario} ({tr.almacenes?.departamento})
                  </div>
                  <div style={{fontSize:10,color:B.t3,marginTop:2}}>
                    Enviado por {tr.enviado_por_nombre} — {new Date(tr.created_at).toLocaleDateString("es-UY")}
                  </div>
                </div>
                <Bb label="CONFIRMAR RECEPCIÓN" small color={B.green} saving={confirmando===tr.id}
                  onClick={()=>confirmarTransferencia(tr)}/>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Insumos */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>MIS INSUMOS</div>
      <div style={{background:B.card,border:`1px solid ${B.border}`,padding:14,marginBottom:24}}>
        {insumos.length>0 ? insumos.map(i=>(
          <div key={i.id} style={{display:"flex",justifyContent:"space-between",padding:"7px 0",
            borderBottom:`1px solid ${B.border}`,fontSize:12}}>
            <span>{i.catalogo_insumos?.nombre}</span>
            <span style={{fontFamily:"'Share Tech Mono',monospace",
              color:i.cantidad<=(i.catalogo_insumos?.stock_minimo||3)?B.red:B.t1}}>
              {i.cantidad} {i.catalogo_insumos?.unidad}
            </span>
          </div>
        )) : <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:10}}>Sin insumos en tu stock</div>}
      </div>

      {/* Terminales */}
      <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".1em",marginBottom:10}}>MIS TERMINALES</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {terminales.length>0 ? terminales.map(t=>(
          <div key={t.id} style={{background:B.card,border:`1px solid ${B.border}`,
            borderLeft:`3px solid ${t.estado==="A_DEVOLVER"?B.red:B.green}`,padding:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
              <div>
                <div style={{fontSize:12,fontWeight:700,color:B.t1}}>
                  {t.catalogo_modelos_terminal?.nombre} <span style={{color:B.t3,fontWeight:400}}>· S/N {t.numero_serie}</span>
                </div>
                {t.estado==="A_DEVOLVER" && (
                  <div style={{fontSize:10,color:B.red,marginTop:3}}>⚠ A devolver — {t.problema_reportado}</div>
                )}
              </div>
              {t.estado==="TECNICO" && devolviendo!==t.id && (
                <Bb label="MARCAR A DEVOLVER" small ghost color={B.red} onClick={()=>{setDevolviendo(t.id);setMotivoDevol("");}}/>
              )}
            </div>
            {devolviendo===t.id && (
              <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${B.border}`,display:"flex",gap:8}}>
                <input className="field" style={{flex:1,fontSize:12,padding:"7px 10px"}}
                  placeholder="Ej: pantalla rota, puerto de carga roto..."
                  value={motivoDevol} onChange={e=>setMotivoDevol(e.target.value)} maxLength={150}/>
                <Bb label="CONFIRMAR" small color={B.red} onClick={()=>confirmarDevolucion(t)}/>
                <Bb label="CANCELAR" small ghost color={B.t3} onClick={()=>setDevolviendo(null)}/>
              </div>
            )}
          </div>
        )) : <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:20}}>Sin terminales en tu stock</div>}
      </div>
    </div>
  );
};


// ── TAB DEVOLUCIONES — Supervisor/Regional reciben terminales con problema ──
const TabDevoluciones = ({toast, perfil, esDirector}) => {
  const [pendientes, setPendientes] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recibiendo, setRecibiendo] = useState(null);

  const cargar = async () => {
    setLoading(true);
    const [{data:tecnicos}, {data:alm}] = await Promise.all([
      supabase.from("usuarios").select("id,empresa_codigo").eq("rol","TECNICO"),
      supabase.from("almacenes").select("*").eq("tipo","EQUIPO"),
    ]);
    setAlmacenes(alm||[]);

    // Filtra a los técnicos de mi equipo (Director ve todos)
    const idsRelevantes = esDirector ? null
      : (tecnicos||[]).filter(t=>t.empresa_codigo===perfil?.empresa_codigo).map(t=>t.id);

    let q = supabase.from("terminales").select("*, catalogo_modelos_terminal(nombre)").eq("estado","A_DEVOLVER");
    if(idsRelevantes) q = q.in("tecnico_id", idsRelevantes.length?idsRelevantes:["__ninguno__"]);
    const {data:t} = await q;
    setPendientes(t||[]);
    setLoading(false);
  };
  useEffect(()=>{ cargar(); },[]);

  const recibirDevolucion = async (terminal) => {
    // Vuelve al almacén de equipo del propio Supervisor/Regional
    const almacenPropio = almacenes.find(a=>a.propietario===perfil?.empresa_codigo);
    if(!almacenPropio){ toast("No encontré un almacén de equipo para tu empresa"); return; }
    setRecibiendo(terminal.id);
    const {error} = await supabase.from("terminales").update({
      estado:"ALMACEN", almacen_id: almacenPropio.id, tecnico_id: null, updated_at: new Date().toISOString(),
    }).eq("id",terminal.id);
    setRecibiendo(null);
    if(error){ toast("Error: "+error.message); return; }
    toast("✓ Terminal recibida en tu almacén — el problema queda registrado para el central");
    cargar();
  };

  if(loading) return <div style={{display:"flex",justifyContent:"center",padding:40}}><Spin s={30}/></div>;

  return (
    <div>
      <div style={{fontSize:11,color:B.t2,marginBottom:16,lineHeight:1.6}}>
        Terminales que los técnicos marcaron para devolver por algún problema. Al confirmar que la
        recibiste, vuelve al stock de tu almacén de equipo — el motivo queda guardado para cuando
        llegue al almacén central.
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {pendientes.map(t=>(
          <div key={t.id} style={{background:B.card,border:`1px solid ${B.border}`,borderLeft:`3px solid ${B.red}`,
            padding:14,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
            <div>
              <div style={{fontSize:12,fontWeight:700,color:B.t1}}>
                {t.catalogo_modelos_terminal?.nombre} <span style={{color:B.t3,fontWeight:400}}>· S/N {t.numero_serie}</span>
              </div>
              <div style={{fontSize:11,color:B.red,marginTop:3}}>⚠ {t.problema_reportado}</div>
            </div>
            <Bb label="RECIBIR DEVOLUCIÓN" small color={B.teal} saving={recibiendo===t.id}
              onClick={()=>recibirDevolucion(t)}/>
          </div>
        ))}
        {pendientes.length===0 && <div style={{color:B.t3,fontSize:12,textAlign:"center",padding:30}}>✓ Sin devoluciones pendientes</div>}
      </div>
    </div>
  );
};


const Config=({user,perfil,toast,minutosAntes,setMinutosAntes})=>{
  const esDirector = perfil?.rol==="DIRECTOR";
  const [tab,setTab]=useState("notificaciones");
  const [procesos,setProcesos]=useState(TIPOS_PROCESO.map(p=>({...p,sla:SLA_DIAS_HABILES[p.codigo]||3})));
  // Cargar SLA reales (config del Director) al abrir
  useEffect(()=>{
    cargarSlaDias().then(sla=>{
      setProcesos(TIPOS_PROCESO.map(p=>({...p,sla:sla[p.codigo]||SLA_DIAS_HABILES[p.codigo]||3})));
    });
  },[]);
  const [misiones,setMisiones]=useState([]);
  const [loading,setLoading]=useState(true);

  useEffect(()=>{
    (async()=>{
      const{data}=await supabase.from("misiones_config").select("*").order("orden");
      setMisiones(data||[]);setLoading(false);
    })();
  },[]);

  const TABS=[
    {id:"notificaciones",label:"🔔 NOTIFICACIONES"},
    {id:"encuestas",label:"📋 ENCUESTAS"},
    ...(esDirector?[{id:"nps",label:"⭐ NPS"}]:[]),
    {id:"motivos",label:"💬 MOTIVOS"},
    {id:"feriados",label:"📅 FERIADOS"},
    {id:"procesos",label:"PROCESOS & SLA"},
    {id:"misiones",label:"MISIONES"},
    {id:"sistema",label:"SISTEMA"},
  ];

  return(
    <div>
      <div style={{fontFamily:"'Orbitron',sans-serif",fontWeight:900,fontSize:18,color:B.t1,marginBottom:20}}>◈ CONFIGURACIÓN</div>
      <div style={{display:"flex",gap:4,marginBottom:16,borderBottom:`1px solid ${B.border}`}}>
        {TABS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{padding:"8px 14px",background:tab===t.id?B.orange:"none",color:tab===t.id?B.bg:B.t3,border:"none",cursor:"pointer",fontSize:10,fontFamily:"'Orbitron',sans-serif",fontWeight:700,letterSpacing:".08em"}}>
            {t.label}
          </button>
        ))}
      </div>
      {tab==="notificaciones"&&(
        <ConfigNotificaciones user={user} minutosAntes={minutosAntes} setMinutosAntes={setMinutosAntes} toast={toast}/>
      )}
      {tab==="encuestas"&&(
        <GestorEncuestas user={user} toast={toast}/>
      )}
      {tab==="nps"&&esDirector&&(
        <GestorNPS toast={toast}/>
      )}
      {tab==="motivos"&&(
        <GestorMotivos toast={toast}/>
      )}
      {tab==="feriados"&&(
        <GestorFeriados toast={toast}/>
      )}
      {tab==="procesos"&&(
        <div>
          <div style={{fontSize:10,color:B.orange,fontWeight:700,letterSpacing:".12em",marginBottom:14}}>◈ SLA POR TIPO DE PROCESO</div>
          <div style={{fontSize:11,color:B.t2,marginBottom:16,lineHeight:1.6}}>
            Configurá el tiempo máximo de atención para cada tipo de proceso, en días hábiles
            (lunes a viernes, excluyendo feriados). Se aplica a todos los casos nuevos.
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {procesos.map((p,i)=>(
              <div key={p.codigo} style={{background:B.card,border:`1px solid ${B.border}`,
                borderLeft:`3px solid ${p.color}`,padding:"14px 16px",
                display:"flex",alignItems:"center",gap:14}}>
                <span style={{fontSize:28,flexShrink:0}}>{p.icono}</span>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:B.t1}}>{p.nombre}</div>
                  <div style={{fontSize:10,color:B.t3,marginTop:2}}>{p.codigo}</div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,background:B.deep,
                    border:`1px solid ${B.border}`,padding:"4px 10px"}}>
                    <button onClick={()=>{
                      const np=[...procesos];
                      np[i]={...np[i],sla:Math.max(1,np[i].sla-1)};
                      setProcesos(np);
                    }} style={{background:"none",border:"none",color:B.t2,cursor:"pointer",
                      fontSize:18,padding:"0 4px",fontWeight:700}}>−</button>
                    <input
                      type="number" min={1} max={30}
                      value={p.sla}
                      onChange={e=>{
                        const np=[...procesos];
                        np[i]={...np[i],sla:Math.max(1,parseInt(e.target.value)||1)};
                        setProcesos(np);
                      }}
                      style={{width:48,textAlign:"center",background:"none",border:"none",
                        color:p.color,fontFamily:"'Orbitron',sans-serif",
                        fontSize:20,fontWeight:900,outline:"none"}}/>
                    <button onClick={()=>{
                      const np=[...procesos];
                      np[i]={...np[i],sla:np[i].sla+1};
                      setProcesos(np);
                    }} style={{background:"none",border:"none",color:B.t2,cursor:"pointer",
                      fontSize:18,padding:"0 4px",fontWeight:700}}>+</button>
                  </div>
                  <span style={{fontSize:11,color:B.t3,fontWeight:700}}>día{"s"} hábiles</span>
                </div>
              </div>
            ))}
          </div>
          <div style={{marginTop:14,display:"flex",justifyContent:"flex-end"}}>
            <Bb label="GUARDAR CAMBIOS DE SLA" onClick={async()=>{
              for(const p of procesos){
                const {error} = await supabase.from("config_sla").upsert({
                  tipo_proceso:p.codigo, sla_dias:p.sla, updated_at:new Date().toISOString()
                },{onConflict:"tipo_proceso"});
                if(error){ toast("Error: "+error.message); return; }
              }
              invalidarSlaCache();
              toast("✓ SLA actualizado — aplica a los casos nuevos");
            }}/>
          </div>
          <div style={{marginTop:10,padding:"10px 14px",background:B.orangeDim,
            border:`1px solid ${B.orange}22`,fontSize:11,color:B.t2}}>
            ℹ Los cambios aplican a casos nuevos. Los casos existentes mantienen su SLA original.
          </div>
        </div>
      )}
      {tab==="misiones"&&(
        <GestorMisiones toast={toast}/>
      )}
      {tab==="sistema"&&(
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {[
            ["Versión BOOLEAN","1.0.0 MVP"],["Backend","Supabase PostgreSQL"],["Frontend","React + Vite"],["Deploy","Vercel"],
            ["Autenticación","Supabase Auth"],["Realtime","Supabase Channels"],
          ].map(([k,v])=>(
            <div key={k} style={{background:B.card,border:`1px solid ${B.border}`,padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{fontSize:11,color:B.t2}}>{k}</span>
              <span style={{fontSize:11,fontWeight:700,color:B.t1,fontFamily:"'Share Tech Mono',monospace"}}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// APP ROOT
// ═══════════════════════════════════════════════════════════
// ─── HOOK RECORDATORIOS ──────────────────────────────────────
const useRecordatorios = (casos, user, minutosAntes) => {
  const timersRef  = useRef([]);
  const casosIdRef = useRef(new Set());

  const FRANJA_INICIO = {
    "FH1 (8-12)": {h:8,m:0}, "FH2 (12-16)": {h:12,m:0},
    "FH3 (16-19)": {h:16,m:0}, "FH4 (19-22)": {h:19,m:0},
  };

  const msHastaAviso = (caso, restMin) => {
    const franja = caso.franja_horaria||caso.rango_horario;
    const def = FRANJA_INICIO[franja];
    if(!def) return null;
    const hoy = new Date();
    const target = new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate(),def.h,def.m,0,0);
    const aviso = new Date(target.getTime()-restMin*60000);
    const diff = aviso.getTime()-Date.now();
    return diff>0?diff:null;
  };

  const programarCaso = useCallback((caso)=>{
    if(casosIdRef.current.has(caso.id)) return;
    const franja = caso.franja_horaria||caso.rango_horario;
    if(!franja||!FRANJA_INICIO[franja]) return;
    if(["FINALIZADO","CANCELADO"].includes(caso.estado||"")) return;
    casosIdRef.current.add(caso.id);
    const msPrinc = msHastaAviso(caso, minutosAntes);
    if(msPrinc!==null){
      const t = setTimeout(()=>{
        if(Notification.permission==="granted"){
          new Notification(`🔔 ${caso.razon_social||"Caso"}`,{
            body:`${caso.direccion||""}\n${franja}`,
            icon:"/favicon.ico",
          });
        }
      }, msPrinc);
      timersRef.current.push(t);
    }
  },[minutosAntes]);

  useEffect(()=>{
    if(Notification.permission!=="granted") return;
    if(!casos?.length) return;
    casos.forEach(c=>programarCaso(c));
  },[casos,programarCaso]);

  useEffect(()=>{
    return()=>timersRef.current.forEach(t=>clearTimeout(t));
  },[]);
};

export default function App(){
  const [session,setSession]=useState(null);
  const [loading,setLoading]=useState(true);
  const [view,setView]=useState(()=>{
    try{
      const saved=localStorage.getItem("boolean_view");
      return saved||"mision";
    }catch{ return "mision"; }
  });

  const setViewPersist = (v) => {
    setView(v);
    try{ localStorage.setItem("boolean_view",v); }catch{}
  };
  const [toasts,setToasts]=useState([]);
  const [casoDetalle,setCasoDetalle]=useState(null);
  const [casos,setCasos]=useState([]);
  const [minutosAntes,setMinutosAntes]=useState(30);
  const [perfil,setPerfil]=useState(null);

  useEffect(()=>{
    supabase.auth.getSession().then(({data:{session}})=>{setSession(session);setLoading(false);});
    const{data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setSession(session));
    return()=>subscription.unsubscribe();
  },[]);

  const sessionLoadedRef = useRef(false);
  const [noLeidosChat, setNoLeidosChat] = useState(0);

  // Badge de no leídos — carga inicial + actualización en tiempo real
  useEffect(()=>{
    if(!perfil) return;

    const calcularNoLeidos = () => {
      const storageKey=`boolean_chat_leido_${perfil.id}`;
      let ultimosLeidos={};
      try{ ultimosLeidos=JSON.parse(localStorage.getItem(storageKey)||"{}"); }catch{}
      const ultimoGlobal = Object.values(ultimosLeidos).sort().pop()||"2000-01-01";
      supabase.from("mensajes_chat").select("*",{count:"exact",head:true})
        .neq("autor_id",perfil.id)
        .gt("created_at",ultimoGlobal)
        .then(({count})=>setNoLeidosChat(count||0));
    };

    // Carga inicial
    calcularNoLeidos();

    // Suscripción realtime para actualizar badge aunque estés en otro módulo
    const sub = supabase.channel("badge_chat_global")
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"mensajes_chat"},
        payload=>{
          // Solo contar si el mensaje no es mío
          if(payload.new.autor_id === perfil.id) return;
          setNoLeidosChat(prev=>prev+1);
        }
      ).subscribe();

    return ()=>{ supabase.removeChannel(sub); };
  },[perfil]);

  useEffect(()=>{
    if(!session) return;
    if(sessionLoadedRef.current) return; // solo cargar UNA vez por sesión
    sessionLoadedRef.current = true;
    (async()=>{
      const{data:p}=await supabase.from("usuarios").select("*").eq("auth_id",session.user.id).maybeSingle();
      if(p){ setPerfil(p); if(p.minutos_recordatorio) setMinutosAntes(p.minutos_recordatorio); }
      let query=supabase.from("casos").select("*").order("created_at",{ascending:false}).limit(10000);
      if(p?.rol==="TECNICO"){
        query=query.eq("tecnico_id",p.auth_id||p.id)
          .not("estado","in","(FINALIZADO,CANCELADO)");
      } else if(p?.rol==="REGIONAL"||p?.rol==="SUPERVISOR"){
        query=query.eq("empresa_id",p.empresa_codigo);
      }
      const{data}=await query;
      const hoy=new Date(); hoy.setHours(0,0,0,0);
      const filtrados=p?.rol==="TECNICO"
        ?(data||[]).filter(c=>{
            if(c.estado==="ASIGNADO"&&c.fecha_recoordinacion){
              const fR=new Date(c.fecha_recoordinacion+"T00:00:00");
              return fR<=hoy;
            }
            return true;
          })
        :(data||[]);
      setCasos(filtrados);
    })();
  },[session]);

  // ── Motor de recordatorios activo siempre que haya sesión ──
  useRecordatorios(casos, session?.user, minutosAntes);

  // ── Redirección por rol — debe estar antes de cualquier return condicional ──
  useEffect(()=>{
    if(!perfil) return;
    if(casoDetalle) return; // no redirigir si hay un caso abierto
    const PERMISOS={
      DIRECTOR:   ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","usuarios","almacenes","mapa","config","detalle"],
      REGIONAL:   ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","usuarios","almacenes","detalle"],
      SUPERVISOR: ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","almacenes","detalle"],
      TECNICO:    ["mision","ruta","casos","comunicaciones","logros","almacenes","detalle"],
    };
    const permitidos=PERMISOS[perfil.rol]||PERMISOS.DIRECTOR;
    if(!permitidos.includes(view)) setViewPersist("mision");
  },[perfil,view,casoDetalle]);

  const toast=(msg,dur=3500,type)=>{
    const id = Date.now()+Math.random();
    setToasts(prev=>[...prev.slice(-3), {id,msg,type}]); // máximo 4 visibles a la vez
    setTimeout(()=>setToasts(prev=>prev.filter(t=>t.id!==id)), dur);
  };
  const dismissToast=(id)=>setToasts(prev=>prev.filter(t=>t.id!==id));

  const recargarCasos=async()=>{
    let query=supabase.from("casos").select("*").order("created_at",{ascending:false}).limit(10000);
    if(perfil?.rol==="TECNICO"){
      query=query.eq("tecnico_id",perfil.auth_id||perfil.id)
        .not("estado","in","(FINALIZADO,CANCELADO)");
    } else if(perfil?.rol==="REGIONAL"||perfil?.rol==="SUPERVISOR"){
      query=query.eq("empresa_id",perfil.empresa_codigo);
    }
    const{data}=await query;
    const hoy=new Date(); hoy.setHours(0,0,0,0);
    const filtrados=perfil?.rol==="TECNICO"
      ?(data||[]).filter(c=>{
          if(c.estado==="ASIGNADO"&&c.fecha_recoordinacion){
            const fR=new Date(c.fecha_recoordinacion+"T00:00:00");
            return fR<=hoy;
          }
          return true;
        })
      :(data||[]);
    setCasos(filtrados);
  };

  if(loading)return(
    <div style={{minHeight:"100vh",background:B.bg,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:16}}>
      <div style={{fontFamily:"'Orbitron',sans-serif",fontSize:24,fontWeight:900,color:B.orange}}>BOOLEAN</div>
      <Spin/>
    </div>
  );

  if(!session)return<Login onLogin={()=>{}}/>;

  const user=session.user;
  const rol=perfil?.rol||"DIRECTOR";
  const PERMISOS={
    DIRECTOR:   ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","usuarios","almacenes","mapa","config","detalle"],
    REGIONAL:   ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","usuarios","almacenes","detalle"],
    SUPERVISOR: ["mision","ruta","casos","nuevo","bulk","analitica","comunicaciones","logros","almacenes","detalle"],
    TECNICO:    ["mision","ruta","casos","comunicaciones","logros","almacenes","detalle"],
  };
  const puedeVer=(v)=>(PERMISOS[rol]||PERMISOS.DIRECTOR).includes(v);

  return(
    <div className="app-root" style={{color:B.t1,fontFamily:"'Rajdhani',sans-serif"}}>
      <CompartirUbicacion perfil={perfil}/>
      <NotificacionesRealtime perfil={perfil} casos={casos} toast={toast} view={view}/>
      <Ticker casos={casos} perfil={perfil}/>
      <div className="app-shell">
        <Sidebar view={view} setView={v=>{setViewPersist(v);setCasoDetalle(null);}} user={user} onLogout={async()=>{
          setCasos([]); setPerfil(null); setCasoDetalle(null);
          setViewPersist("mision");
          sessionLoadedRef.current = false;
          try{ localStorage.removeItem("boolean_view"); }catch{}
          await supabase.auth.signOut();
        }} casos={casos} perfil={perfil} noLeidosChat={noLeidosChat}/>
        <main className="main-content">
          {view==="mision"&&!casoDetalle&&<Mision casos={casos} setView={setView} user={user} perfil={perfil}/>}
          {view==="ruta"&&<MiRutaDelDia user={user} toast={toast} perfil={perfil}/>}
          {view==="casos"&&!casoDetalle&&<CasosList casos={casos} user={user} perfil={perfil} onRecargar={recargarCasos} onSelect={c=>{setCasoDetalle(c);}} onNew={()=>setViewPersist("nuevo")}/>}
          {view==="nuevo"&&<NuevoCaso onCancel={()=>setViewPersist("casos")} loading={false} onSave={async(f)=>{
            const tp=TIPOS_PROCESO.find(t=>t.codigo===f.tipo_proceso);
            const instrEsp = f.tiene_instrucciones && f.instrucciones_texto?.trim()
              ? { texto: f.instrucciones_texto.trim(), adjuntos: [], autor: user.email, ts: new Date().toISOString(), editado: false }
              : null;
            const feriados = await cargarFeriados();
            const slaConfig = await cargarSlaDias();
            const diasHab = slaConfig[f.tipo_proceso] || 3;
            const slaDeadline = sumarDiasHabiles(new Date(), diasHab, feriados);
            slaDeadline.setHours(23,59,59,999);
            const{error}=await supabase.from("casos").insert({
              ...f,
              instrucciones_especiales: instrEsp,
              tiene_instrucciones: undefined,
              instrucciones_texto: undefined,
              estado:"PENDIENTE",creado_por:user.id,
              sla_horas: diasHab * 8,
              sla_deadline: slaDeadline.toISOString(),
              sla_dias_habiles: diasHab,
              historial:[
                {id:Date.now(),tipo:"CREACION",texto:`Caso creado · SLA: ${diasHab} días hábiles`,usuario:user.email,ts:new Date().toISOString()},
                ...(instrEsp?[{id:Date.now()+1,tipo:"INSTRUCCIONES",texto:"Instrucciones especiales cargadas al crear el caso",usuario:user.email,ts:new Date().toISOString()}]:[])
              ]
            });
            if(error){toast("Error: "+error.message);}
            else{toast(`✓ Caso creado · +${tp?.xp||50} XP`);await recargarCasos();setViewPersist("casos");}
          }}/>}
          {casoDetalle&&<CasoDetalle
            caso={casoDetalle}
            user={user}
            toast={toast}
            perfil={perfil}
            onBack={async()=>{
              setCasoDetalle(null);
              setViewPersist("casos");
              await recargarCasos();
            }}
            onUpdate={(casoActualizado)=>{
              const esTecnico = perfil?.rol==="TECNICO";
              const estadosOcultos = ["FINALIZADO","CANCELADO"];
              if(esTecnico && estadosOcultos.includes(casoActualizado.estado)){
                setCasos(prev=>prev.filter(c=>c.id!==casoActualizado.id));
              } else {
                setCasos(prev=>prev.map(c=>c.id===casoActualizado.id?casoActualizado:c));
              }
            }}
          />}
          {view==="bulk"&&<BulkUpload user={user} toast={async(m)=>{toast(m);await recargarCasos();}}/>}
          {view==="analitica"&&<Analitica user={user} perfil={perfil} toast={toast}/>}
          {view==="comunicaciones"&&<Comunicaciones user={user} perfil={perfil} toast={toast} onLeer={()=>setNoLeidosChat(0)}/>}
          {view==="logros"&&<Logros user={user} toast={toast}/>}
          {view==="usuarios"&&<Usuarios user={user} perfil={perfil} toast={toast} casos={casos}/>}
          {view==="almacenes"&&<ModuloAlmacenes user={user} perfil={perfil} toast={toast}/>}
          {view==="mapa"&&<MapaEnVivo toast={toast}/>}
          {view==="config"&&<Config user={user} perfil={perfil} toast={toast} minutosAntes={minutosAntes} setMinutosAntes={setMinutosAntes}/>}
        </main>
      </div>
      {toasts.length>0&&<ToastStack items={toasts} onDismiss={dismissToast}/>}
    </div>
  );
}
