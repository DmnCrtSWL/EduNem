import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Linking, TouchableOpacity } from 'react-native';
import Icon from '../ui/Icon';
import { useTheme } from '../../context/ThemeContext';
import { perfilAlumno } from '../../lib/sesion';

// Lo que el docente ve del perfil del alumno: alertas, tutores y su propia bitácora.
const TIPO = {
  asistencia: 'Asistencia', reaccion: 'Reacción', nota: 'Nota', tarea: 'Tarea', sos: 'SOS',
  participacion: 'Participa', evaluacion: 'Evaluación', calificacion_periodo: 'Calificación',
};
const MOOD = { energetic: 'Activo', sad: 'Bajo ánimo', normal: 'Normal' };
const PERF = { excellent: 'Destacado', doubts: 'Con dudas', difficulty: 'Dificultad mayor', normal: 'Normal' };

const calif = (n) => (n == null ? '—' : Number(n).toFixed(1));
const colorCalif = (n, c) => (n == null ? c.textMuted : n >= 8 ? c.ok : n >= 6 ? c.warn : c.danger);

function describir(e) {
  const d = e.datos || {};
  switch (e.tipo) {
    case 'asistencia': return d.valor === 'absent' ? 'Falta' : d.valor === 'late' ? 'Retardo' : 'Presente';
    case 'tarea': return d.valor === 'delivered' ? 'Entregó la tarea' : d.valor === 'missing' ? 'No entregó' : 'Sin registrar';
    case 'reaccion': return [d.mood && MOOD[d.mood], d.performance && PERF[d.performance]].filter(Boolean).join(' · ');
    case 'participacion': return `${d.valor ?? 0} en el día`;
    case 'nota': return d.texto;
    case 'sos': return d.motivo || 'Reporte enviado';
    case 'evaluacion': return [d.rubrica, d.calificacion].filter(Boolean).join(' · ');
    case 'calificacion_periodo': return `Calificación ${d.calificacion}`;
    default: return '';
  }
}

export default function ExpedienteAlumno({ alumnoId }) {
  const { theme } = useTheme();
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!alumnoId) return;
    perfilAlumno(alumnoId).then(setPerfil).catch((e) => setError(e.message));
  }, [alumnoId]);

  const c = theme.colors;
  if (error) return <Text style={[styles.muted, { color: c.textMuted }]}>No se pudo cargar el expediente ({error}).</Text>;
  if (!perfil) return <ActivityIndicator style={{ marginTop: 24 }} color={c.primary} />;

  const r = perfil.resumen;
  const f = perfil.ficha || {};
  const alertas = [f.alerta_docentes, f.alergias && `Alergias: ${f.alergias}`, f.discapacidad_bap && `BAP: ${f.discapacidad_bap}`].filter(Boolean);

  return (
    <View style={{ paddingBottom: 16, gap: 16 }}>
      <View style={styles.stats}>
        {[
          ['Asistencia', r.asistencia_pct == null ? '—' : `${r.asistencia_pct}%`, c.ok],
          ['Faltas', r.faltas, r.faltas >= 3 ? c.danger : c.textMain],
          ['Tareas', `${r.tareas_entregadas}/${r.tareas_entregadas + r.tareas_faltantes}`, c.textMain],
          ['SOS', r.sos, r.sos ? c.danger : c.textMain],
        ].map(([l, v, col]) => (
          <View key={l} style={[styles.stat, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
            <Text style={[styles.statLbl, { color: c.textMuted }]}>{l}</Text>
            <Text style={[styles.statVal, { color: col }]}>{v}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.muted, { color: c.textMuted, marginTop: -8 }]}>Todo el ciclo, en tus clases con este alumno.</Text>

      {alertas.length > 0 && (
        <View style={[styles.alerta, { backgroundColor: theme.isDark ? 'rgba(217,119,6,0.15)' : '#fffbeb', borderColor: '#fcd34d' }]}>
          <Icon name="alert-triangle" size={16} color="#b45309" />
          <View style={{ flex: 1, gap: 2 }}>
            {alertas.map((a) => <Text key={a} style={{ color: '#92400e', fontSize: 13, fontWeight: '600' }}>{a}</Text>)}
          </View>
        </View>
      )}

      {(perfil.clases || []).map((k) => {
        const as = k.asistencia;
        return (
          <View key={k.asignacion_id} style={{ gap: 8 }}>
            <Text style={[styles.titulo, { color: c.textMain }]}>{k.materia} · {k.periodo || 'Todo el ciclo'}</Text>
            <View style={[styles.clase, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
              {as?.clases > 0 && (
                <Text style={[styles.muted, { color: c.textMuted }]}>
                  {as.clases - as.faltas} asistencias · {as.faltas} faltas{as.retardos ? ` · ${as.retardos} retardos` : ''} · {as.porcentaje}%
                </Text>
              )}
              {k.rubros.map((x) => (
                <View key={x.nombre} style={styles.linea}>
                  <Text style={{ color: c.textMain, fontSize: 13, flex: 1 }}>{x.nombre} <Text style={{ color: c.textMuted }}>{x.porcentaje}%</Text></Text>
                  <Text style={{ color: colorCalif(x.promedio, c), fontSize: 14, fontWeight: '700' }}>{calif(x.promedio)}</Text>
                </View>
              ))}
              <View style={[styles.linea, styles.lineaFinal, { borderColor: c.borderLight }]}>
                <Text style={{ color: c.textMain, fontSize: 14, fontWeight: '800', flex: 1 }}>Promedio general</Text>
                <Text style={{ color: colorCalif(k.final, c), fontSize: 20, fontWeight: '800' }}>{calif(k.final)}</Text>
              </View>
            </View>
          </View>
        );
      })}

      <View style={{ gap: 8 }}>
        <Text style={[styles.titulo, { color: c.textMain }]}>Calificaciones firmadas</Text>
        {!(perfil.calificaciones || []).length && (
          <Text style={[styles.muted, { color: c.textMuted }]}>Aparecen aquí cuando cierras y firmas un periodo en Evaluación → Promedios.</Text>
        )}
        {(perfil.calificaciones || []).map((k) => {
          const col = colorCalif(k.final, c);
          return (
            <View key={`${k.periodo_id}-${k.materia}`} style={[styles.fila, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.textMain, fontWeight: '700', fontSize: 14 }}>{k.periodo} · {k.materia}</Text>
                <Text style={[styles.muted, { color: c.textMuted }]}>
                  {k.rubros.map((x) => `${x.nombre} ${x.promedio == null ? '—' : Number(x.promedio).toFixed(1)}`).join(' · ')}
                </Text>
                <Text style={[styles.muted, { color: c.textMuted }]}>
                  Ciclo {k.ciclo} · {k.grado}°{k.letra} · firmó {k.firmado_por} el {new Date(k.cerrado_en).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}
                </Text>
              </View>
              <Text style={{ color: col, fontSize: 20, fontWeight: '800' }}>
                {k.final == null ? '—' : Number(k.final).toFixed(1)}{k.final_ajustado ? '•' : ''}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.titulo, { color: c.textMain }]}>Tutores</Text>
        {perfil.tutores.length === 0 && <Text style={[styles.muted, { color: c.textMuted }]}>Trabajo Social aún no registra tutores.</Text>}
        {perfil.tutores.map((t, i) => (
          <View key={i} style={[styles.fila, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.textMain, fontWeight: '700', fontSize: 14 }}>{t.nombre}</Text>
              <Text style={[styles.muted, { color: c.textMuted }]}>{t.parentesco || 'Tutor'}{t.contacto_emergencia ? ' · Emergencia' : ''}</Text>
            </View>
            {!!t.telefono && (
              <TouchableOpacity onPress={() => Linking.openURL(`tel:${t.telefono.replace(/[^\d+]/g, '')}`)} style={[styles.tel, { backgroundColor: c.bgPrimary }]}>
                <Text style={{ color: c.primary, fontWeight: '700', fontSize: 12 }}>{t.telefono}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.titulo, { color: c.textMain }]}>Tus registros recientes</Text>
        {perfil.eventos.length === 0 && <Text style={[styles.muted, { color: c.textMuted }]}>Aún no hay registros de tus clases.</Text>}
        {perfil.eventos.map((e) => (
          <View key={e.id} style={[styles.evento, { borderColor: c.borderLight }]}>
            <Text style={[styles.eventoTipo, { color: e.tipo === 'sos' ? c.danger : c.primary }]}>{TIPO[e.tipo] || e.tipo}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.textMain, fontSize: 13 }}>{describir(e)}</Text>
              <Text style={[styles.muted, { color: c.textMuted }]}>{e.fecha}{e.grado ? ` · ${e.grado}°${e.letra}` : ''}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  statLbl: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  statVal: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  alerta: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  titulo: { fontSize: 14, fontWeight: '800' },
  muted: { fontSize: 12 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  clase: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 6 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineaFinal: { borderTopWidth: 1, paddingTop: 8, marginTop: 2 },
  tel: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  evento: { flexDirection: 'row', gap: 10, borderBottomWidth: 1, paddingVertical: 8 },
  eventoTipo: { width: 78, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
});
