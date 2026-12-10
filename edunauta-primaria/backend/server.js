import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const { pool, migrate } = await import('./db/index.js');
const { default: adminRoutes } = await import('./routes/admin.js');
const { default: authRoutes } = await import('./routes/auth.js');
const { requireAdmin, requireDocente, crearCuentaInicial } = await import('./lib/auth.js');
const { default: appRoutes } = await import('./routes/app.js');
const { default: perfilRoutes } = await import('./routes/perfil.js');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Crea/actualiza tablas y catálogos (idempotente)
try {
  await migrate();
  await crearCuentaInicial();
  console.log('Database initialized');
} catch (err) {
  console.error('Error initializing DB:', err);
}

// Detrás de nginx: usar la IP real del cliente (límite de intentos de login)
app.set('trust proxy', 1);
app.use('/api/admin/auth', authRoutes('admin'));
// Sesión de la app de docentes (solo rol Docente)
app.use('/api/app/auth', authRoutes('app'));
app.use('/api/app', requireDocente, appRoutes);

// Datos de trabajo de la app (asistencias, notas, planeaciones): solo docentes,
// y cada docente tiene su propio espacio.
app.use('/api/data', requireDocente);
const claveDocente = (req) => `docente:${req.usuario.personal_id}:${req.params.id}`;
app.use('/api/admin', requireAdmin, perfilRoutes);
app.use('/api/admin', requireAdmin, adminRoutes);

// Endpoints
app.get('/api/data/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT data FROM app_data WHERE id = $1', [claveDocente(req)]);
    if (result.rows.length > 0) {
      res.json({ data: result.rows[0].data });
    } else {
      res.json({ data: null });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/data/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data } = req.body;
    await pool.query(
      `INSERT INTO app_data (id, data) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      [claveDocente(req), JSON.stringify(data)]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/health', (req, res) => {
  res.send('OK');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Backend server running on port ${port}`);
});
