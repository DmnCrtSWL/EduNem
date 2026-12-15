// Base de la API. En producción la app vive bajo /edunem; en desarrollo Vite
// redirige /api y /health al backend (ver vite.config.js), así las cookies de
// sesión son del mismo origen.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '/edunem' : '');
