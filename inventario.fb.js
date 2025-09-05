// inventario.fb.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, setDoc, deleteDoc,
  onSnapshot, runTransaction, serverTimestamp, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// -------- util DOM ----------
const q  = (s, r=document)=>r.querySelector(s);
const esc = s => (s ?? '').toString().replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
const today = ()=>new Date().toISOString().slice(0,10);
const nowHM = ()=>{const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};

// ---- refs
const tbody=q('#tbody'), emptyMsg=q('#emptyMsg');
const txtBuscar=q('#txtBuscar'), filtroCategoria=q('#filtroCategoria'), filtroEstado=q('#filtroEstado');
const btnNuevo=q('#btnNuevo'), btnEscanear=q('#btnEscanear'), btnExportar=q('#btnExportar'), fileImport=q('#fileImport'), btnSalir=q('#btnSalir');
const modalForm=q('#modalForm'), form=q('#frmEquipo'), formTitle=q('#formTitle'), closeForm=q('#closeForm'), cancelarForm=q('#cancelarForm');
const modalView=q('#modalView'), viewContent=q('#viewContent'), closeView=q('#closeView');
const modalQr=q('#modalQr'), qrBox=q('#qrBox'), qrInfo=q('#qrInfo'), closeQr=q('#closeQr'), btnImprimir=q('#btnImprimir');
const modalScan=q('#modalScan'), closeScan=q('#closeScan'), btnDetener=q('#btnDetener');

const equipoId=q('#equipoId'), funcionario=q('#funcionario'), fecha=q('#fecha'), hora=q('#hora'),
      unidad=q('#unidad'), direccion=q('#direccion'), estado=q('#estado'),
      categoria=q('#categoria'), marca=q('#marca'), modelo=q('#modelo'), serie=q('#serie'),
      procesador=q('#procesador'), ram=q('#ram'), almacenamiento=q('#almacenamiento'),
      so=q('#so'), observaciones=q('#observaciones');

let data = [];
let scanner = null; // Html5Qrcode instance

// ---------- Auth guard ----------
onAuthStateChanged(auth, (user)=>{
  if (!user) { location.href = "index.html"; return; }
  init(user);
});

// ---------- Firestore helpers ----------
async function getNextId(){
  const ref = doc(db, 'counters', 'equipos');
  const newId = await runTransaction(db, async (tx)=>{
    const snap = await tx.get(ref);
    let seq = 0;
    if (!snap.exists()){ seq = 1; tx.set(ref, { seq }); }
    else { seq = (snap.data().seq || 0) + 1; tx.update(ref, { seq }); }
    return `EQ-${String(seq).padStart(5,'0')}`;
  });
  return newId;
}

async function createOrUpdate(it, uid){
  await setDoc(doc(db,'equipos', it.id), { ...it, uid, updatedAt: serverTimestamp() }, { merge:true });
}
async function remove(id){
  await deleteDoc(doc(db,'equipos', id));
}
async function getAllOnce(){
  const snap = await getDocs(collection(db,'equipos'));
  return snap.docs.map(d=>d.data());
}
function listenEquipos(){
  const col = collection(db, 'equipos');
  const qy  = query(col, orderBy('id'));
  return onSnapshot(qy, (snap)=>{
    data = snap.docs.map(d=>d.data());
    render();
  });
}

// ---------- UI helpers ----------
function render(){
  const qtext = (txtBuscar.value||'').toLowerCase();
  const cat = filtroCategoria.value, est = filtroEstado.value;
  const list = data.filter(it=>{
    const tokens = [it.funcionario,it.unidad,it.direccion,it.categoria,it.marca,it.modelo,it.serie,it.id].map(v=>(v||'').toLowerCase());
    const hay = tokens.some(t=>t.includes(qtext));
    const okCat = !cat || it.categoria===cat;
    const okEst = !est || it.estado===est;
    return hay && okCat && okEst;
  });

  tbody.innerHTML = '';
  list.forEach(it=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="badge">${it.id}</span></td>
      <td>${esc(it.funcionario)}</td>
      <td>${esc(it.unidad)}</td>
      <td>${esc(it.direccion)}</td>
      <td>${esc(it.categoria)}</td>
      <td>${esc(it.marca)}</td>
      <td>${esc(it.modelo)}</td>
      <td>${esc(it.serie)}</td>
      <td>${esc(it.estado)}</td>
      <td>
        <div class="icon-row">
          <button class="btn" data-act="ver"  data-id="${it.id}"><i class="fa-regular fa-eye"></i> Ver</button>
          <button class="btn" data-act="edit" data-id="${it.id}"><i class="fa-regular fa-pen-to-square"></i> Editar</button>
          <button class="btn" data-act="qr"   data-id="${it.id}"><i class="fa-solid fa-qrcode"></i> QR</button>
          <button class="btn" data-act="del"  data-id="${it.id}" style="color:#fca5a5;border-color:#ef4444"><i class="fa-regular fa-trash-can"></i></button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });
  emptyMsg.style.display = list.length ? 'none' : 'block';
}

function resetForm(){
  equipoId.value=''; funcionario.value=''; fecha.value=today(); hora.value=nowHM();
  unidad.value=''; direccion.value=''; estado.value='Entregado';
  categoria.value='Notebook'; marca.value=''; modelo.value=''; serie.value='';
  procesador.value=''; ram.value=''; almacenamiento.value=''; so.value=''; observaciones.value='';
}
function fillForm(it){
  equipoId.value=it.id; funcionario.value=it.funcionario; fecha.value=it.fecha; hora.value=it.hora;
  unidad.value=it.unidad; direccion.value=it.direccion; estado.value=it.estado;
  categoria.value=it.categoria; marca.value=it.marca; modelo.value=it.modelo; serie.value=it.serie;
  procesador.value=it.procesador; ram.value=it.ram; almacenamiento.value=it.almacenamiento; so.value=it.so;
  observaciones.value=it.observaciones;
}
function readForm(){
  const v = sel => (q(sel).value||'').trim();
  return {
    id: (equipoId.value||'').trim(),
    funcionario: v('#funcionario'), fecha: v('#fecha'), hora: v('#hora'),
    unidad: v('#unidad'), direccion: v('#direccion'),
    estado: q('#estado').value,
    categoria: q('#categoria').value, marca: v('#marca'), modelo: v('#modelo'), serie: v('#serie'),
    procesador: v('#procesador'), ram: v('#ram'), almacenamiento: v('#almacenamiento'), so: v('#so'),
    observaciones: v('#observaciones'), _v:1
  };
}

// ---------- Detalle & QR ----------
function viewItem(id){
  const it = data.find(x=>x.id===id); if(!it) return;
  viewContent.innerHTML = `
    <div class="row"><strong>ID</strong><span>${esc(it.id)}</span></div>
    <div class="row"><strong>Funcionario(a)</strong><span>${esc(it.funcionario)}</span></div>
    <div class="row"><strong>Fecha / Hora</strong><span>${esc(it.fecha)} · ${esc(it.hora)}</span></div>
    <div class="row"><strong>Unidad</strong><span>${esc(it.unidad)}</span></div>
    <div class="row"><strong>Dirección</strong><span>${esc(it.direccion)}</span></div>
    <div class="row"><strong>Estado</strong><span>${esc(it.estado)}</span></div>
    <div class="row"><strong>Categoría</strong><span>${esc(it.categoria)}</span></div>
    <div class="row"><strong>Marca / Modelo</strong><span>${esc(it.marca)} ${esc(it.modelo)}</span></div>
    <div class="row"><strong>N° Serie</strong><span>${esc(it.serie)}</span></div>
    <div class="row"><strong>Procesador</strong><span>${esc(it.procesador)}</span></div>
    <div class="row"><strong>RAM</strong><span>${esc(it.ram)} GB</span></div>
    <div class="row"><strong>Almacenamiento</strong><span>${esc(it.almacenamiento)} GB</span></div>
    <div class="row"><strong>Sistema Operativo</strong><span>${esc(it.so)}</span></div>
    <div class="row"><strong>Observaciones</strong><span>${esc(it.observaciones)}</span></div>
    <div style="padding-top:10px">
      <button class="btn" id="viewQr"><i class="fa-solid fa-qrcode"></i> Ver QR</button>
      <button class="btn" id="viewEdit"><i class="fa-regular fa-pen-to-square"></i> Editar</button>
    </div>`;
  modalView.showModal();
  q('#viewQr').onclick = ()=> showQr(it);
  q('#viewEdit').onclick = ()=> { modalView.close(); editItem(id); };
}

function showQr(it){
  qrBox.innerHTML='';
  new QRCode(qrBox,{ text:`INV:${it.id}`, width:220, height:220, correctLevel:QRCode.CorrectLevel.M });
  qrInfo.textContent = `${it.id} · ${it.marca} ${it.modelo}`;
  modalQr.showModal();

  btnImprimir.onclick = ()=>{
    const img = qrBox.querySelector('img') || qrBox.querySelector('canvas');
    let dataUrl = ''; if(img && img.tagName==='IMG') dataUrl = img.src; if(!dataUrl && img && img.toDataURL) dataUrl = img.toDataURL('image/png');
    const html = `
      <html><head><meta charset="utf-8"/><title>${it.id}</title>
      <style>body{font-family:system-ui;margin:16px}.card{width:320px;border:1px solid #ddd;border-radius:12px;padding:12px;display:flex;gap:12px;align-items:center}.qr{background:#fff;padding:8px;border-radius:8px}.id{font-weight:700;font-size:14px}small{color:#666}</style></head>
      <body><div class="card">
        <div class="qr"><img src="${dataUrl}" width="160" height="160"/></div>
        <div class="txt">
          <div class="id">${it.id}</div>
          <div>${esc(it.marca)} ${esc(it.modelo)}</div>
          <div>Serie: ${esc(it.serie)}</div>
          <div>Cat: ${esc(it.categoria)}</div>
          <small>QR ISO/IEC 18004:2024</small>
        </div>
      </div><script>window.print()</script></body></html>`;
    const w = window.open('','_blank'); w.document.write(html); w.document.close();
  };
}

// ---------- Escáner ----------
async function startScan(){
  if (scanner) return;
  try{
    scanner = new Html5Qrcode("scanner");
    await scanner.start(
      { facingMode:"environment" }, { fps:10, qrbox:250 },
      (txt)=>{
        if (txt.startsWith('INV:')){
          const id = txt.slice(4);
          const found = data.find(x=>x.id===id);
          if (found){ stopScan(); modalScan.close(); viewItem(id); }
          else alert(`QR leído (${id}) pero no existe en inventario.`);
        }
      }
    );
  }catch(e){ alert('No se pudo usar la cámara. Usa HTTPS o localhost y permite permisos.'); }
}
function stopScan(){
  if (!scanner) return;
  scanner.stop().then(()=>scanner.clear());
  scanner = null;
}

// ---------- Init & Listeners ----------
function init(user){
  // escucha tiempo real
  const unsubscribe = listenEquipos();

  // botones
  btnNuevo.onclick = ()=>{ formTitle.textContent='Nuevo registro'; resetForm(); modalForm.showModal(); };
  closeForm.onclick = ()=> modalForm.close();
  cancelarForm.onclick = ()=> modalForm.close();
  closeView.onclick = ()=> modalView.close();
  closeQr.onclick   = ()=> modalQr.close();

  btnEscanear.onclick = ()=>{ modalScan.showModal(); startScan(); };
  btnDetener.onclick  = ()=> stopScan();
  closeScan.onclick   = ()=>{ stopScan(); modalScan.close(); };

  // acciones tabla
  tbody.addEventListener('click', async (e)=>{
    const btn = e.target.closest('button[data-act]'); if(!btn) return;
    const id = btn.dataset.id, act = btn.dataset.act;
    if (act==='ver')  viewItem(id);
    if (act==='edit') { const it = data.find(x=>x.id===id); if(it){ formTitle.textContent=`Editar ${id}`; fillForm(it); modalForm.showModal(); } }
    if (act==='qr')   { const it = data.find(x=>x.id===id); if(it) showQr(it); }
    if (act==='del')  { if(confirm(`¿Eliminar ${id}?`)) await remove(id); }
  });

  // filtros
  txtBuscar.oninput = render; filtroCategoria.onchange = render; filtroEstado.onchange = render;

  // guardar (create/update)
  form.addEventListener('submit', async (ev)=>{
    ev.preventDefault();
    const it = readForm();
    if(!it.funcionario || !it.fecha || !it.hora){ alert('Completa funcionario, fecha y hora.'); return; }
    if (!it.id) it.id = await getNextId();
    await createOrUpdate(it, user.uid);
    modalForm.close();
    const rec = data.find(x=>x.id===it.id) || it;
    showQr(rec);
  });

  // exportar / importar
  btnExportar.onclick = async ()=>{
    const all = await getAllOnce();
    const blob = new Blob([JSON.stringify(all,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob); const a=document.createElement('a');
    a.href=url; a.download='inventario_muni.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };
  fileImport.onchange = async (e)=>{
    const f = e.target.files[0]; if(!f) return;
    try{
      const arr = JSON.parse(await f.text()); if(!Array.isArray(arr)) throw new Error('Formato no válido');
      for(const it of arr){
        if(!it.id) continue;
        await setDoc(doc(db,'equipos', it.id), { ...it, updatedAt: serverTimestamp(), uid: user.uid }, { merge:true });
      }
      alert('Importación exitosa.');
    }catch(err){ alert('Error al importar: '+err.message); }
    finally{ fileImport.value=''; }
  };

  // salir
  btnSalir.onclick = async ()=>{ await signOut(auth); unsubscribe(); location.href='index.html'; };

  // estado inicial de fechas si abren la modal sin seed
  fecha.value = today(); hora.value = nowHM();
}
