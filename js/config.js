// ===== Conexión con Supabase =====
const SUPABASE_URL = 'https://fipceoqhevskkxcqdxuu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_zhwSpPt3-4C3o2TIsJ9Lqw_XRLW7Fg-';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Evita que texto escrito por usuarios se interprete como HTML
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Si no hay sesión, regresa al login
async function requireSession() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.href = 'index.html'; return null; }
  return session;
}

// Nombre y rol del usuario actual
async function getPerfil(){
  const {data:{user}} = await db.auth.getUser();
  if(!user) return null;
  const {data} = await db.from('perfiles').select('nombre, rol, activo').eq('id', user.id).maybeSingle();
  if (data && data.activo === false) {
    await db.auth.signOut();
    alert('Tu cuenta está desactivada. Comunícate con el administrador del sistema.');
    location.href = 'index.html';
    return null;
  }
  return {...(data||{}), id:user.id, email:user.email};
}

async function cerrarSesion() {
  await db.auth.signOut();
  location.href = 'index.html';
}

// Supabase entrega máximo 1000 filas por consulta; esto trae todas
async function fetchAll(tabla, columnas = '*', orden = 'id') {
  const tam = 1000; let desde = 0, todo = [];
  while (true) {
    const { data, error } = await db.from(tabla).select(columnas).order(orden).range(desde, desde + tam - 1);
    if (error) throw error;
    todo = todo.concat(data);
    if (data.length < tam) break;
    desde += tam;
  }
  return todo;
}

// Protege la página, muestra el usuario en el menú y devuelve su perfil
async function iniciarPagina() {
  const s = await requireSession(); if (!s) return null;
  const p = (await getPerfil()) || { email: s.user.email };
  const nombre = p.nombre || p.email;
  const nom = document.querySelector('.sb-user strong');
  const rol = document.querySelector('.sb-user span');
  const av  = document.querySelector('.sb-user .avatar');
  if (nom) nom.textContent = nombre;
  if (rol) rol.textContent = 'Rol: ' + (p.rol || 'usuario');
  if (av)  av.textContent = nombre.split(/[\s@.]/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  return p;

  // Compara nombres ignorando mayúsculas, acentos y espacios extra
function mismoNombre(a, b) {
  const n = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
  return n(a) === n(b);
}

// Ventana de aviso reutilizable
function aviso(titulo, mensaje) {
  if (!document.getElementById('avisoCss')) {
    const s = document.createElement('style');
    s.id = 'avisoCss';
    s.textContent = `
      .aviso{border:0;border-radius:18px;padding:0;max-width:400px;width:calc(100% - 40px);box-shadow:0 24px 60px rgba(0,0,0,.25);font-family:'Plus Jakarta Sans',system-ui,sans-serif}
      .aviso::backdrop{background:rgba(28,27,31,.45);backdrop-filter:blur(3px)}
      .aviso .ab{padding:26px 24px 18px;text-align:center}
      .aviso .ai{width:54px;height:54px;border-radius:50%;background:#FFF7ED;color:#D97706;display:grid;place-items:center;font-size:22px;margin:0 auto 14px}
      .aviso h4{font-size:17px;font-weight:800;color:#1C1B1F;margin-bottom:8px}
      .aviso p{font-size:13.5px;color:#5F5C63;line-height:1.55}
      .aviso .af{padding:0 24px 22px;display:flex;justify-content:center}
      .aviso button{border:0;border-radius:11px;padding:11px 26px;font:inherit;font-size:13.5px;font-weight:700;color:#fff;background:linear-gradient(135deg,#828A91,#454248);cursor:pointer}`;
    document.head.appendChild(s);
  }
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'aviso';
    d.innerHTML = '<div class="ab"><div class="ai"><i class="fas fa-triangle-exclamation"></i></div><h4></h4><p></p></div><div class="af"><button type="button">Entendido</button></div>';
    d.querySelector('h4').textContent = titulo;
    d.querySelector('p').textContent = mensaje;
    document.body.appendChild(d);
    const cerrar = () => { d.close(); d.remove(); resolve(); };
    d.querySelector('button').addEventListener('click', cerrar);
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } });
    d.showModal();
    d.querySelector('button').focus();
  });
}
}