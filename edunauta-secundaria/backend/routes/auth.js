import { Router } from 'express';
import { pool } from '../db/index.js';
import {
  cargarUsuario, limiteLogin, limpiarIntentos, ponerSesion, publico, puedeEntrar,
  quitarSesion, requireSesion, verifyPassword,
} from '../lib/auth.js';

// Rutas de sesión para una audiencia: 'admin' (panel) o 'app' (docentes).
export default function authRoutes(aud) {
const r = Router();

r.post('/login', limiteLogin, async (req, res, next) => {
  try {
    const usuario = typeof req.body.usuario === 'string' ? req.body.usuario.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const u = usuario && await cargarUsuario({ usuario });
    const ok = u && await verifyPassword(password, u.password_hash);
    if (!ok || !puedeEntrar(u, aud)) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }
    limpiarIntentos(req);
    await pool.query('UPDATE usuarios SET ultimo_acceso = now() WHERE id = $1', [u.id]);
    ponerSesion(req, res, u, aud);
    res.json(publico(u));
  } catch (err) { next(err); }
});

r.post('/logout', (req, res) => {
  quitarSesion(req, res, aud);
  res.status(204).end();
});

r.get('/me', requireSesion(aud), (req, res) => res.json(publico(req.usuario)));

return r;
}
