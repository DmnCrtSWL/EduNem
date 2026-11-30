import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from '../db/index.js';

const scrypt = promisify(crypto.scrypt);
const COOKIES = { admin: 'edunem_admin', app: 'edunem_app' };
const DURACION_MS = 12 * 60 * 60 * 1000; // 12 horas
// Roles que pueden entrar al admin además de las cuentas es_admin.
export const ROLES_ADMIN = ['direccion', 'subdireccion', 'trabajo_social'];

const SECRET = process.env.SESSION_SECRET || '';
if (SECRET.length < 32) {
  throw new Error('SESSION_SECRET debe definirse con al menos 32 caracteres');
}

// ─── Contraseñas (scrypt) ───────────────────────────────────────────
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, salt, hash] = (stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

export function validarPassword(p) {
  if (typeof p !== 'string' || p.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  return null;
}

// ─── Token de sesión firmado (HMAC) ─────────────────────────────────
const firmar = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');

function crearToken(usuario, aud) {
  const payload = Buffer.from(JSON.stringify({
    uid: usuario.id, v: usuario.sesion_version, aud, exp: Date.now() + DURACION_MS,
  })).toString('base64url');
  return `${payload}.${firmar(payload)}`;
}

function leerToken(token) {
  const [payload, firma] = (token || '').split('.');
  if (!payload || !firma) return null;
  const esperada = firmar(payload);
  if (firma.length !== esperada.length || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch { return null; }
}

function leerCookie(req, COOKIE) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

function opcionesCookie(req) {
  const https = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return `Path=/; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`;
}

export function ponerSesion(req, res, usuario, aud = 'admin') {
  res.setHeader('Set-Cookie', `${COOKIES[aud]}=${crearToken(usuario, aud)}; Max-Age=${DURACION_MS / 1000}; ${opcionesCookie(req)}`);
}

export function quitarSesion(req, res, aud = 'admin') {
  res.setHeader('Set-Cookie', `${COOKIES[aud]}=; Max-Age=0; ${opcionesCookie(req)}`);
}

// ─── Usuario con permiso de admin ───────────────────────────────────
export async function cargarUsuario({ id, usuario }) {
  const { rows: [u] } = await pool.query(
    `SELECT u.*, p.activo AS personal_activo, p.acceso_admin, p.matricula, p.apellido_paterno, p.apellido_materno, p.nombres,
       EXISTS (SELECT 1 FROM personal_roles pr JOIN roles r ON r.id = pr.rol_id
               WHERE pr.personal_id = u.personal_id AND r.clave = ANY($3)) AS rol_admin,
       EXISTS (SELECT 1 FROM personal_roles pr JOIN roles r ON r.id = pr.rol_id
               WHERE pr.personal_id = u.personal_id AND r.clave = 'docente') AS rol_docente
     FROM usuarios u LEFT JOIN personal p ON p.id = u.personal_id
     WHERE ($1::int IS NOT NULL AND u.id = $1) OR ($1::int IS NULL AND (lower(u.usuario) = lower($2::text) OR upper(p.matricula) = upper($2::text)))`,
    [id ?? null, usuario ?? null, ROLES_ADMIN]);
  return u || null;
}

// aud = 'admin' (panel de control) o 'app' (app de docentes).
export function puedeEntrar(u, aud = 'admin') {
  if (!u || !u.activo || (u.personal_id != null && !u.personal_activo)) return false;
  if (aud === 'app') return !!u.rol_docente;
  return u.es_admin || u.rol_admin || !!u.acceso_admin;
}

export function publico(u) {
  return {
    id: u.id,
    usuario: u.usuario,
    matricula: u.matricula ?? null,
    personal_id: u.personal_id,
    nombre: u.personal_id ? [u.nombres, u.apellido_paterno, u.apellido_materno].filter(Boolean).join(' ') : 'Administrador',
  };
}

// Middleware: exige sesión válida para la audiencia (admin o app).
export const requireSesion = (aud) => async (req, res, next) => {
  try {
    const data = leerToken(leerCookie(req, COOKIES[aud]));
    const u = data && data.aud === aud && await cargarUsuario({ id: data.uid });
    if (!u || u.sesion_version !== data.v || !puedeEntrar(u, aud)) {
      return res.status(401).json({ error: 'Inicia sesión para continuar' });
    }
    req.usuario = u;
    next();
  } catch (err) { next(err); }
};
export const requireAdmin = requireSesion('admin');
export const requireDocente = requireSesion('app');

// Cuenta inicial: si no hay ninguna cuenta de admin, se crea con ADMIN_USER / ADMIN_PASSWORD.
export async function crearCuentaInicial() {
  const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM usuarios');
  if (n > 0) return;
  const usuario = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASSWORD;
  if (!usuario || !password) {
    console.warn('No hay cuentas de acceso. Define ADMIN_USER y ADMIN_PASSWORD para crear la inicial.');
    return;
  }
  const err = validarPassword(password);
  if (err) throw new Error(`ADMIN_PASSWORD: ${err}`);
  await pool.query('INSERT INTO usuarios (usuario, password_hash, es_admin) VALUES ($1,$2,true)',
    [usuario, await hashPassword(password)]);
  console.log(`Cuenta inicial de admin creada: ${usuario}`);
}

// Límite simple de intentos de login por IP (en memoria).
const intentos = new Map();
export function limiteLogin(req, res, next) {
  const ip = req.ip;
  const ahora = Date.now();
  const reg = intentos.get(ip);
  if (!reg || ahora - reg.desde > 15 * 60 * 1000) intentos.set(ip, { desde: ahora, n: 1 });
  else if (++reg.n > 10) return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
  next();
}
export const limpiarIntentos = (req) => intentos.delete(req.ip);
