import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import Icon from '../ui/Icon';
import { useTheme } from '../../context/ThemeContext';
import { evaluacionApi as api } from '../../lib/sesion';

// Evaluación continua de la clase activa: asistencias, promedios, actividades
// (tareas, trabajos en clase, exámenes), clases impartidas y porcentajes.

const SECCIONES = [
  ['asistencias', 'Asistencias'],
  ['promedios', 'Promedios'],
  ['actividades', 'Actividades'],
  ['clases', 'Clases'],
  ['criterios', 'Criterios'],
];
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
const fechaCorta = (f) => {
  const [y, m, d] = f.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
};
const titulo = (t) => t.toLowerCase().replace(/(^|[\s,])\S/g, (x) => x.toUpperCase());
const nombreAlumno = (a) => titulo(`${a.apellido_paterno} ${a.apellido_materno || ''}`.trim() + `, ${a.nombres}`);
const corto = (n) => (n.length <= 6 ? n : n.slice(0, 4) + '.');
const fmt = (n) => (n == null ? '—' : Number(n).toFixed(1));

function useCarga(fn, deps) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });
  const recargar = useCallback(() => {
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    fn().then((datos) => setEstado({ datos, error: null, cargando: false }))
      .catch((err) => setEstado({ datos: null, error: err.message || 'Sin conexión', cargando: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { recargar(); }, [recargar]);
  return { ...estado, recargar };
}

export default function Evaluacion({ group, groups, onSelectGroup, showToast, vista, onVista }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const asig = Number(String(group?.id || '').replace('asig-', ''));
  const { seccion } = vista;
  // { tipo: 'alumno'|'actividad'|'sesion'|'nueva', id, asig }: solo vale en la clase donde se abrió.
  const detalle = vista.detalle?.asig === asig ? vista.detalle : null;
  const setSeccion = (k) => onVista({ seccion: k, detalle: null });
  const setDetalle = (d) => onVista({ seccion, detalle: d && { ...d, asig } });

  if (!group || !asig) {
    return <Text style={[s.vacio, { color: c.textMuted }]}>Selecciona una clase.</Text>;
  }

  const comun = { asig, c, showToast, abrir: setDetalle };
  let cuerpo;
  if (detalle?.tipo === 'alumno') cuerpo = <DetalleAlumno {...comun} alumnoId={detalle.id} periodo={detalle.periodo} />;
  else if (detalle?.tipo === 'actividad') cuerpo = <DetalleActividad {...comun} id={detalle.id} />;
  else if (detalle?.tipo === 'nueva') cuerpo = <FormActividad {...comun} actividad={detalle.actividad} />;
  else if (detalle?.tipo === 'sesion') cuerpo = <DetalleSesion {...comun} id={detalle.id} />;
  else if (seccion === 'asistencias') cuerpo = <Asistencias {...comun} />;
  else if (seccion === 'promedios') cuerpo = <Promedios {...comun} />;
  else if (seccion === 'actividades') cuerpo = <Actividades {...comun} />;
  else if (seccion === 'clases') cuerpo = <Clases {...comun} />;
  else cuerpo = <Criterios {...comun} />;

  return (
    <View style={[s.contenedor, { backgroundColor: c.bgMobile }]}>
      <View style={[s.encabezado, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.titulo, { color: c.textMain }]} numberOfLines={1}>
          {group.grade}{group.group} · {group.subject || group.name}
        </Text>
        {!detalle && groups?.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[...groups].sort((x, y) => `${x.grade}${x.group}${x.subject}`.localeCompare(`${y.grade}${y.group}${y.subject}`)).map((g) => {
              const sel = g.id === group.id;
              return (
                <TouchableOpacity key={g.id} onPress={() => onSelectGroup?.(g.id)}
                  style={[s.chip, { marginVertical: 0, borderColor: sel ? c.primary : c.borderLight, backgroundColor: sel ? c.bgApp : 'transparent' }]}>
                  <Text style={[s.chipTxt, { color: sel ? c.primary : c.textMuted }]}>{g.grade}{g.group} · {g.subject.split(' ').filter((w) => w.length > 3).map((w) => w[0]).join('')}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
        {detalle ? (
          <TouchableOpacity onPress={() => setDetalle(null)} style={s.volver}>
            <Icon name="arrow-left" size={14} color={c.primary} />
            <Text style={[s.volverTxt, { color: c.primary }]}>Volver</Text>
          </TouchableOpacity>
        ) : (
          <View style={s.tabs}>
            {SECCIONES.map(([k, label]) => (
              <TouchableOpacity key={k} onPress={() => setSeccion(k)}
                style={[s.tab, { borderColor: seccion === k ? c.primary : c.borderLight, backgroundColor: seccion === k ? c.primary : 'transparent' }]}>
                <Text style={[s.tabTxt, { color: seccion === k ? '#fff' : c.textMuted }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
      <ScrollView contentContainerStyle={s.cuerpo}>{cuerpo}</ScrollView>
    </View>
  );
}

function Estado({ carga, c }) {
  if (carga.cargando) return <ActivityIndicator style={{ marginTop: 24 }} color={c.primary} />;
  if (carga.error) {
    return (
      <View style={s.vacioBox}>
        <Text style={[s.vacio, { color: c.danger }]}>{carga.error}</Text>
        <Text style={[s.vacio, { color: c.textMuted }]}>La evaluación necesita conexión a internet.</Text>
        <TouchableOpacity onPress={carga.recargar}><Text style={[s.link, { color: c.primary }]}>Reintentar</Text></TouchableOpacity>
      </View>
    );
  }
  return null;
}

function Boton({ c, label, onPress, icon, variante = 'primario', disabled }) {
  const prim = variante === 'primario';
  const peligro = variante === 'peligro';
  return (
    <TouchableOpacity disabled={disabled} onPress={onPress}
      style={[s.boton, { opacity: disabled ? 0.5 : 1, backgroundColor: prim ? c.primary : 'transparent', borderColor: peligro ? c.danger : c.primary }]}>
      {icon && <Icon name={icon} size={14} color={prim ? '#fff' : peligro ? c.danger : c.primary} />}
      <Text style={[s.botonTxt, { color: prim ? '#fff' : peligro ? c.danger : c.primary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Asistencias ────────────────────────────────────────────────────
function SelectorPeriodo({ periodos, valor, onChange, c }) {
  if (!periodos?.length) return null;
  return (
    <View style={s.chips}>
      {[{ id: null, nombre: 'Todo el ciclo' }, ...periodos].map((p) => (
        <TouchableOpacity key={p.id ?? 'todo'} onPress={() => onChange(p.id)}
          style={[s.chip, { borderColor: valor === p.id ? c.primary : c.borderLight, backgroundColor: valor === p.id ? c.bgApp : 'transparent' }]}>
          <Text style={[s.chipTxt, { color: valor === p.id ? c.primary : c.textMuted }]}>{p.nombre}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// Lista del grupo: asistencias, faltas y porcentaje de cada alumno.
function Asistencias({ asig, c }) {
  const [periodo, setPeriodo] = useState(undefined);
  const carga = useCarga(() => api.evaluacion(asig, { periodo }), [asig, periodo]);
  const d = carga.datos;
  // Al cargar por primera vez, muestra el periodo en curso si lo hay.
  useEffect(() => {
    if (periodo !== undefined || !d) return;
    const enCurso = d.periodos.find((p) => p.inicio <= hoy() && hoy() <= p.fin);
    setPeriodo(enCurso ? enCurso.id : null);
  }, [d, periodo]);
  if (!d) return <Estado carga={carga} c={c} />;
  const hayRetardos = d.alumnos.some((a) => a.asistencia.retardos > 0);
  const num = (valor, color, fuerte) => (
    <Text style={[s.aNum, { color, fontWeight: fuerte ? '800' : '600' }]}>{valor}</Text>
  );
  return (
    <View>
      <SelectorPeriodo periodos={d.periodos} valor={periodo ?? null} onChange={setPeriodo} c={c} />
      {d.total_sesiones === 0 ? (
        <Text style={[s.vacio, { color: c.textMuted }]}>Todavía no hay clases registradas aquí. Se registran solas al pasar lista.</Text>
      ) : (
        <>
          <Text style={[s.nota, { color: c.textMuted }]}>
            {d.total_sesiones === 1 ? 'Va 1 clase' : `Van ${d.total_sesiones} clases`}.{hayRetardos ? ' Un retardo cuenta como asistencia.' : ''}
          </Text>
          <View style={[s.pFila, { borderColor: c.borderLight }]}>
            <Text style={[s.aNombre, s.pCab, { color: c.textMuted }]}>Alumno</Text>
            <Text style={[s.aNum, s.pCab, { color: c.textMuted }]}>Asist.</Text>
            <Text style={[s.aNum, s.pCab, { color: c.textMuted }]}>Faltas</Text>
            {hayRetardos && <Text style={[s.aNum, s.pCab, { color: c.textMuted }]}>Ret.</Text>}
            <Text style={[s.aNum, s.pCab, { color: c.textMuted }]}>%</Text>
          </View>
          {d.alumnos.map((a, i) => {
            const { clases, faltas, retardos, porcentaje } = a.asistencia;
            const color = porcentaje >= 90 ? c.ok : porcentaje >= 80 ? c.warn : c.danger;
            return (
              <View key={a.alumno_id} style={[s.pFila, { borderColor: c.borderLight, backgroundColor: i % 2 ? c.bgApp : c.bgRow }]}>
                <Text style={[s.aNombre, { color: c.textMain }]} numberOfLines={1}>{i + 1}. {titulo(a.nombre)}</Text>
                {num(clases - faltas, c.textMain)}
                {num(faltas, faltas ? c.danger : c.textMuted, faltas > 0)}
                {hayRetardos && num(retardos, retardos ? c.warn : c.textMuted)}
                {num(`${porcentaje}%`, color, true)}
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

// ─── Promedios ──────────────────────────────────────────────────────
// Tabla de alumnos × criterios con el final. Cualquier valor se puede
// corregir a mano (evidencias fuera de la app); se marca con • y se
// puede volver al calculado.
function Promedios({ asig, c, showToast, abrir }) {
  const [periodo, setPeriodo] = useState(undefined);
  const carga = useCarga(() => api.evaluacion(asig, { periodo }), [asig, periodo]);
  const d = carga.datos;
  const [edita, setEdita] = useState(null); // { alumno, nombre, criterio, etiqueta, valor, calculado, ajustado }
  const [guardando, setGuardando] = useState(false);
  const [cerrando, setCerrando] = useState(null); // null | { aviso }
  useEffect(() => {
    if (periodo !== undefined || !d) return;
    const enCurso = d.periodos.find((p) => p.inicio <= hoy() && hoy() <= p.fin);
    setPeriodo(enCurso ? enCurso.id : null);
  }, [d, periodo]);
  useEffect(() => { setCerrando(null); setEdita(null); }, [periodo]);
  if (!d) return <Estado carga={carga} c={c} />;
  const cerrado = !!d.cierre;

  const cerrar = async (confirmarIncompletos) => {
    setGuardando(true);
    try {
      await api.cerrarPeriodo(asig, { periodo, confirmarIncompletos });
      setCerrando(null);
      carga.recargar();
      showToast?.(`✓ ${d.periodo.nombre} cerrado y enviado a Dirección`);
    } catch (err) {
      if (err.status === 422) setCerrando({ aviso: err.message });
      else showToast?.(err.message, 'warning');
    } finally {
      setGuardando(false);
    }
  };

  const guardar = async (valor) => {
    if (valor !== null) {
      const n = Number(String(valor).replace(',', '.'));
      if (String(valor).trim() === '' || !Number.isFinite(n) || n < 0 || n > 10) {
        return showToast?.('Escribe una calificación de 0 a 10', 'warning');
      }
      valor = n;
    }
    setGuardando(true);
    try {
      await api.ajustar(asig, { periodo: periodo ?? null, alumno: edita.alumno, criterio: edita.criterio, valor });
      setEdita(null);
      carga.recargar();
      showToast?.(valor === null ? 'Se usa de nuevo el valor calculado' : '✓ Calificación ajustada');
    } catch (err) {
      showToast?.(err.message, 'warning');
    } finally {
      setGuardando(false);
    }
  };

  const ANCHO = 50;
  const celda = (a, valor, ajustado, extra) => (
    <TouchableOpacity key={extra.criterio ?? 'final'} disabled={cerrado} onPress={() => setEdita({ alumno: a.alumno_id, nombre: titulo(a.nombre), valor: valor == null ? '' : String(valor), ...extra, ajustado })}
      style={[s.pCelda, { width: ANCHO }]}>
      <Text style={[s.pValor, { color: valor == null ? c.textMuted : valor >= 8 ? c.ok : valor >= 6 ? c.warn : c.danger, fontWeight: extra.criterio == null ? '800' : '600' }]}>
        {fmt(valor)}{ajustado ? '•' : ''}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View>
      <SelectorPeriodo periodos={d.periodos} valor={periodo ?? null} onChange={setPeriodo} c={c} />
      {cerrado ? (
        <View style={[s.pEditor, { borderColor: c.ok, backgroundColor: c.bgOk }]}>
          <Text style={[s.filaTitulo, { color: c.ok }]}>✓ {d.periodo.nombre} cerrado y firmado</Text>
          <Text style={[s.filaSub, { color: c.textMain }]}>
            Por {d.cierre.cerrado_por} el {new Date(d.cierre.cerrado_en).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · Enviado a Dirección; para cambiar algo, Dirección debe reabrirlo.
          </Text>
        </View>
      ) : (
        <Text style={[s.nota, { color: c.textMuted }]}>
          Toca una calificación para corregirla (• = ajustada a mano) o el nombre para ver de dónde sale.
        </Text>
      )}
      {!cerrado && d.periodo && !cerrando && (
        <View>
          <Boton c={c} variante="secundario" icon="check" label={`Cerrar y firmar ${d.periodo.nombre}`} onPress={() => setCerrando({})} />
          {!!d.periodo.entrega && (
            <Text style={[s.nota, { color: d.periodo.entrega < hoy() ? c.danger : c.textMuted, marginTop: 6 }]}>
              Entrega a Dirección: {fechaCorta(d.periodo.entrega)}{d.periodo.entrega < hoy() ? ' (ya pasó)' : ''}
            </Text>
          )}
        </View>
      )}
      {!cerrado && !d.periodo && d.periodos.length > 0 && (
        <Text style={[s.nota, { color: c.textMuted }]}>Para cerrar y enviar a Dirección, elige un periodo.</Text>
      )}
      {cerrando && (
        <View style={[s.pEditor, { borderColor: c.primary, backgroundColor: c.bgRow }]}>
          <Text style={[s.filaTitulo, { color: c.textMain }]}>¿Cerrar y firmar {d.periodo.nombre}?</Text>
          <Text style={[s.filaSub, { color: c.textMuted, marginTop: 4 }]}>
            Las calificaciones quedan como están en esta tabla y se envían a Dirección con tu nombre. Ya no podrás cambiar actividades, clases ni promedios de este periodo, salvo que Dirección lo reabra.
          </Text>
          {cerrando.aviso && (
            <Text style={[s.filaSub, { color: c.danger, marginTop: 6 }]}>{cerrando.aviso} ¿Cerrar de todos modos?</Text>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' }}>
            <Boton c={c} label={cerrando.aviso ? 'Cerrar de todos modos' : 'Cerrar y firmar'} disabled={guardando} onPress={() => cerrar(!!cerrando.aviso)} />
            <TouchableOpacity onPress={() => setCerrando(null)}><Text style={[s.link, { color: c.textMuted }]}>Cancelar</Text></TouchableOpacity>
          </View>
        </View>
      )}
      {edita && (
        <View style={[s.pEditor, { backgroundColor: c.bgRow, borderColor: c.primary }]}>
          <Text style={[s.filaTitulo, { color: c.textMain }]} numberOfLines={1}>{edita.nombre}</Text>
          <Text style={[s.filaSub, { color: c.textMuted }]}>
            {edita.etiqueta} · calculado: {fmt(edita.calculado)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <TextInput autoFocus keyboardType="decimal-pad" value={edita.valor} onChangeText={(v) => setEdita((e) => ({ ...e, valor: v }))}
              onSubmitEditing={() => guardar(edita.valor)}
              style={[s.input, { flex: 0, width: 80, color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgApp, textAlign: 'center' }]} />
            <Boton c={c} label="Guardar" onPress={() => guardar(edita.valor)} disabled={guardando} />
            <TouchableOpacity onPress={() => setEdita(null)}><Text style={[s.link, { color: c.textMuted }]}>Cancelar</Text></TouchableOpacity>
          </View>
          {edita.ajustado && (
            <TouchableOpacity onPress={() => guardar(null)} disabled={guardando}>
              <Text style={[s.link, { color: c.primary, marginTop: 8 }]}>Volver al calculado ({fmt(edita.calculado)})</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={[s.pFila, { borderColor: c.borderLight }]}>
            <Text style={[s.pNombre, s.pCab, { color: c.textMuted }]}>Alumno</Text>
            <Text style={[s.pCab, { width: ANCHO, textAlign: 'center', color: c.textMain }]}>Final</Text>
            {d.criterios.map((cr) => (
              <Text key={cr.id} style={[s.pCab, { width: ANCHO, textAlign: 'center', color: c.textMuted }]} numberOfLines={2}>
                {corto(cr.nombre)}{'\n'}{cr.porcentaje}%
              </Text>
            ))}
          </View>
          {d.alumnos.map((a, i) => (
            <View key={a.alumno_id} style={[s.pFila, { borderColor: c.borderLight, backgroundColor: i % 2 ? c.bgApp : c.bgRow }]}>
              <TouchableOpacity onPress={() => abrir({ tipo: 'alumno', id: a.alumno_id, periodo: periodo ?? null })}>
                <Text style={[s.pNombre, { color: c.textMain }]} numberOfLines={1}>{i + 1}. {titulo(a.nombre)}</Text>
              </TouchableOpacity>
              {celda(a, a.final, a.final_ajustado, { criterio: null, etiqueta: 'Calificación final', calculado: a.final_calculado })}
              {d.criterios.map((cr, k) => celda(a, a.rubros[k].promedio, a.rubros[k].ajustado,
                { criterio: cr.id, etiqueta: `${cr.nombre} (${cr.porcentaje}%)`, calculado: a.rubros[k].calculado }))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Calif({ valor, c, grande }) {
  const color = valor == null ? c.textMuted : valor >= 8 ? c.ok : valor >= 6 ? c.warn : c.danger;
  return <Text style={[grande ? s.califGrande : s.calif, { color }]}>{fmt(valor)}</Text>;
}

function DetalleAlumno({ asig, alumnoId, periodo, c }) {
  const carga = useCarga(() => api.evaluacion(asig, { periodo, alumno: alumnoId }), [asig, alumnoId, periodo]);
  const d = carga.datos;
  if (!d) return <Estado carga={carga} c={c} />;
  const a = d.alumnos[0];
  if (!a) return <Text style={[s.vacio, { color: c.textMuted }]}>Alumno no encontrado.</Text>;
  return (
    <View>
      <View style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.filaTitulo, { color: c.textMain }]}>{titulo(a.nombre)}</Text>
        <Text style={[s.filaSub, { color: c.textMuted }]}>
          {d.periodo ? `${d.periodo.nombre} (${d.periodo.inicio} a ${d.periodo.fin})` : 'Todo lo registrado en el ciclo'}
        </Text>
        <View style={s.filaFinal}>
          <Text style={[s.etiqueta, { color: c.textMuted }]}>Calificación al día de hoy</Text>
          <Calif valor={a.final} c={c} grande />
        </View>
      </View>

      <Text style={[s.subtitulo, { color: c.textMain }]}>Desglose</Text>
      {d.criterios.map((cr, k) => {
        const r = a.rubros[k];
        return (
          <View key={cr.id} style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
            <View style={s.filaFinal}>
              <Text style={[s.filaTitulo, { color: c.textMain }]}>{cr.nombre} <Text style={{ color: c.textMuted, fontWeight: '600' }}>({cr.porcentaje}%)</Text></Text>
              <Calif valor={r.promedio} c={c} />
            </View>
            {cr.fuente === 'participacion' && (
              <Text style={[s.filaSub, { color: c.textMuted }]}>
                {r.maximo_grupo ? `Lista del Día: ${r.cantidad} de ${r.maximo_grupo} (quien más participó) = ${fmt(r.lista)}` : 'Lista del Día: nadie ha participado aún, no cuenta.'}
              </Text>
            )}
            {r.total === 0 ? cr.fuente !== 'participacion' && (
              <Text style={[s.filaSub, { color: c.textMuted }]}>Sin actividades en este periodo: no cuenta.</Text>
            ) : (
              <>
                <Text style={[s.filaSub, { color: c.textMuted }]}>Entregó {r.entregadas} de {r.total}</Text>
                {r.detalle.map((x) => (
                  <View key={x.id} style={s.detalleLinea}>
                    <Text style={[s.detalleTxt, { color: c.textMain }]} numberOfLines={1}>{fechaCorta(x.fecha)} · {x.nombre}</Text>
                    <Text style={[s.detalleTxt, { color: x.entregado ? c.textMain : c.danger, fontWeight: '700' }]}>
                      {!x.entregado ? 'No entregó' : x.calificacion == null ? 'Por calificar' : fmt(x.calificacion)}
                    </Text>
                  </View>
                ))}
              </>
            )}
          </View>
        );
      })}

      <Text style={[s.subtitulo, { color: c.textMain }]}>Asistencia (respaldo, no suma)</Text>
      <View style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.filaSub, { color: c.textMain }]}>
          {a.asistencia.clases} clases · {a.asistencia.faltas} faltas · {a.asistencia.retardos} retardos
          {a.asistencia.porcentaje != null ? ` · ${a.asistencia.porcentaje}% de asistencia` : ''}
        </Text>
      </View>
    </View>
  );
}

// ─── Actividades ────────────────────────────────────────────────────
function Actividades({ asig, c, abrir }) {
  const carga = useCarga(() => Promise.all([api.actividades(asig), api.criterios(asig)]), [asig]);
  const [filtro, setFiltro] = useState('todas');
  const [actividades, criterios] = carga.datos || [[], []];
  const lista = useMemo(() => actividades.filter((a) => filtro === 'todas' || a.criterio_id === filtro), [actividades, filtro]);
  return (
    <View>
      <Boton c={c} icon="plus" label="Nueva actividad" onPress={() => abrir({ tipo: 'nueva' })} />
      <View style={s.chips}>
        {[['todas', 'Todas'], ...criterios.map((cr) => [cr.id, cr.nombre])].map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFiltro(k)}
            style={[s.chip, { borderColor: filtro === k ? c.primary : c.borderLight }]}>
            <Text style={[s.chipTxt, { color: filtro === k ? c.primary : c.textMuted }]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {!carga.datos ? <Estado carga={carga} c={c} /> : lista.length === 0 ? (
        <Text style={[s.vacio, { color: c.textMuted }]}>Aún no hay actividades. Un criterio sin actividades simplemente no cuenta.</Text>
      ) : lista.map((a, i) => (
        <TouchableOpacity key={a.id} onPress={() => abrir({ tipo: 'actividad', id: a.id })}
          style={[s.fila, { backgroundColor: i % 2 ? c.bgApp : c.bgRow, borderColor: c.borderLight }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.filaTitulo, { color: c.textMain }]} numberOfLines={1}>{a.nombre}</Text>
            <Text style={[s.filaSub, { color: c.textMuted }]}>
              {a.criterio || 'Sin criterio'} · {fechaCorta(a.fecha)}{a.calificable ? '' : ' · solo entrega'}
            </Text>
          </View>
          <Text style={[s.contador, { color: c.textMuted }]}>{a.entregadas}/{a.alumnos}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function FormActividad({ asig, c, abrir, showToast, actividad }) {
  const [f, setF] = useState(actividad || { criterio_id: null, nombre: '', descripcion: '', fecha: hoy(), calificable: true });
  const carga = useCarga(() => api.criterios(asig), [asig]);
  const opciones = carga.datos || [];
  const [guardando, setGuardando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const guardar = async () => {
    if (!f.criterio_id) return showToast?.('Elige el criterio de evaluación', 'warning');
    if (!f.nombre.trim()) return showToast?.('Ponle nombre a la actividad', 'warning');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha)) return showToast?.('La fecha debe ser AAAA-MM-DD', 'warning');
    setGuardando(true);
    try {
      if (actividad?.id) {
        await api.editarActividad(actividad.id, f);
        abrir({ tipo: 'actividad', id: actividad.id });
      } else {
        const { id } = await api.crearActividad(asig, f);
        showToast?.('✓ Actividad creada');
        abrir({ tipo: 'actividad', id });
      }
    } catch (err) {
      showToast?.(err.message, 'warning');
    } finally {
      setGuardando(false);
    }
  };
  const input = [s.input, { color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgRow }];
  return (
    <View>
      <Text style={[s.subtitulo, { color: c.textMain }]}>{actividad?.id ? 'Editar actividad' : 'Nueva actividad'}</Text>
      <Text style={[s.etiqueta, { color: c.textMuted }]}>Criterio de evaluación</Text>
      {!carga.datos ? <Estado carga={carga} c={c} /> : (
        <View style={s.chips}>
          {opciones.map((cr) => (
            <TouchableOpacity key={cr.id} onPress={() => set('criterio_id', cr.id)}
              style={[s.chip, { borderColor: f.criterio_id === cr.id ? c.primary : c.borderLight, backgroundColor: f.criterio_id === cr.id ? c.primary : 'transparent' }]}>
              <Text style={[s.chipTxt, { color: f.criterio_id === cr.id ? '#fff' : c.textMuted }]}>{cr.nombre} · {cr.porcentaje}%</Text>
            </TouchableOpacity>
          ))}
          {opciones.length === 0 && (
            <Text style={[s.filaSub, { color: c.textMuted }]}>Primero crea un criterio en la sección Criterios.</Text>
          )}
        </View>
      )}
      {opciones.some((cr) => cr.id === f.criterio_id && cr.fuente === 'participacion') && (
        <Text style={[s.filaSub, { color: c.textMuted, marginTop: 6 }]}>
          Se promedia con las participaciones de la Lista del Día, que juntas valen como una actividad más.
        </Text>
      )}
      <Text style={[s.etiqueta, { color: c.textMuted }]}>Nombre</Text>
      <TextInput style={input} value={f.nombre} onChangeText={(v) => set('nombre', v)} placeholder="Ej. Mapa conceptual de derechos humanos" placeholderTextColor={c.textMuted} />
      <Text style={[s.etiqueta, { color: c.textMuted }]}>Descripción</Text>
      <TextInput style={[input, { minHeight: 70 }]} multiline value={f.descripcion} onChangeText={(v) => set('descripcion', v)} placeholder="Instrucciones (opcional)" placeholderTextColor={c.textMuted} />
      <Text style={[s.etiqueta, { color: c.textMuted }]}>Fecha de entrega / aplicación</Text>
      <TextInput style={input} value={f.fecha} onChangeText={(v) => set('fecha', v)} placeholder="AAAA-MM-DD" placeholderTextColor={c.textMuted} />
      <TouchableOpacity onPress={() => set('calificable', !f.calificable)} style={s.check}>
        <View style={[s.checkBox, { borderColor: c.primary, backgroundColor: f.calificable ? c.primary : 'transparent' }]}>
          {f.calificable && <Icon name="check" size={12} color="#fff" />}
        </View>
        <Text style={[s.filaSub, { color: c.textMain, flex: 1 }]}>
          Se califica de 0 a 10 {f.calificable ? '' : '(si no, entregar = 10 y no entregar = 0)'}
        </Text>
      </TouchableOpacity>
      <Boton c={c} label={guardando ? 'Guardando…' : 'Guardar'} onPress={guardar} disabled={guardando} />
    </View>
  );
}

function DetalleActividad({ id, c, abrir, showToast }) {
  const carga = useCarga(() => api.actividad(id), [id]);
  const [marcas, setMarcas] = useState(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (carga.datos) {
      setMarcas(Object.fromEntries(carga.datos.alumnos.map((a) => [a.alumno_id, {
        entregado: a.entregado, calificacion: a.calificacion == null ? '' : String(Number(a.calificacion)),
      }])));
    }
  }, [carga.datos]);
  const d = carga.datos;
  if (!d || !marcas) return <Estado carga={carga} c={c} />;
  const set = (alumnoId, cambios) => setMarcas((m) => ({ ...m, [alumnoId]: { ...m[alumnoId], ...cambios } }));
  const guardar = async () => {
    const resultados = Object.entries(marcas).map(([alumno_id, m]) => ({
      alumno_id: Number(alumno_id), entregado: m.entregado, calificacion: m.calificacion === '' ? null : m.calificacion.replace(',', '.'),
    }));
    setGuardando(true);
    try {
      await api.guardarResultados(id, resultados);
      showToast?.('✓ Calificaciones guardadas');
      carga.recargar();
    } catch (err) {
      showToast?.(err.message, 'warning');
    } finally {
      setGuardando(false);
    }
  };
  const borrar = async () => {
    if (typeof window !== 'undefined' && !window.confirm(`¿Borrar "${d.nombre}" y sus calificaciones?`)) return;
    try {
      await api.borrarActividad(id);
      showToast?.('Actividad borrada');
      abrir(null);
    } catch (err) {
      showToast?.(err.message, 'warning');
    }
  };
  const entregadas = Object.values(marcas).filter((m) => m.entregado || m.calificacion !== '').length;
  return (
    <View>
      <View style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.filaTitulo, { color: c.textMain }]}>{d.nombre}</Text>
        <Text style={[s.filaSub, { color: c.textMuted }]}>{d.criterio || 'Sin criterio'} · {fechaCorta(d.fecha)} · {entregadas}/{d.alumnos.length} entregaron</Text>
        {!!d.descripcion && <Text style={[s.filaSub, { color: c.textMain, marginTop: 6 }]}>{d.descripcion}</Text>}
        <View style={[s.chips, { marginTop: 8 }]}>
          <TouchableOpacity onPress={() => abrir({ tipo: 'nueva', actividad: { id: d.id, criterio_id: d.criterio_id, nombre: d.nombre, descripcion: d.descripcion, fecha: d.fecha, calificable: d.calificable } })}>
            <Text style={[s.link, { color: c.primary }]}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMarcas((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, entregado: true }])))}>
            <Text style={[s.link, { color: c.primary }]}>Todos entregaron</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={borrar}><Text style={[s.link, { color: c.danger }]}>Borrar</Text></TouchableOpacity>
        </View>
      </View>
      {d.alumnos.map((a, i) => {
        const m = marcas[a.alumno_id];
        const entrego = m.entregado || m.calificacion !== '';
        return (
          <View key={a.alumno_id} style={[s.fila, { backgroundColor: i % 2 ? c.bgApp : c.bgRow, borderColor: c.borderLight }]}>
            <Text style={[s.filaTitulo, { color: c.textMain, flex: 1 }]} numberOfLines={1}>{i + 1}. {nombreAlumno(a)}</Text>
            {d.calificable && (
              <TextInput value={m.calificacion} onChangeText={(v) => set(a.alumno_id, { calificacion: v.replace(/[^0-9.,]/g, '').slice(0, 4) })}
                keyboardType="decimal-pad" placeholder="0-10" placeholderTextColor={c.textMuted}
                style={[s.califInput, { color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgMobile }]} />
            )}
            <TouchableOpacity onPress={() => set(a.alumno_id, entrego ? { entregado: false, calificacion: '' } : { entregado: true })}
              style={[s.entregaBtn, { backgroundColor: entrego ? c.bgOk : c.bgDanger, borderColor: entrego ? c.ok : c.danger }]}>
              <Icon name={entrego ? 'check' : 'x'} size={16} color={entrego ? c.ok : c.danger} />
            </TouchableOpacity>
          </View>
        );
      })}
      <View style={{ height: 12 }} />
      <Boton c={c} label={guardando ? 'Guardando…' : 'Guardar calificaciones'} onPress={guardar} disabled={guardando} />
    </View>
  );
}

// ─── Clases impartidas ──────────────────────────────────────────────
function Clases({ asig, c, abrir, showToast }) {
  const carga = useCarga(() => api.sesiones(asig), [asig]);
  const [fecha, setFecha] = useState(hoy());
  const abrirFecha = async () => {
    try {
      const { id } = await api.abrirSesion(asig, fecha);
      abrir({ tipo: 'sesion', id });
    } catch (err) {
      showToast?.(err.message, 'warning');
    }
  };
  return (
    <View>
      <View style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.etiqueta, { color: c.textMuted, marginTop: 0 }]}>Abrir o capturar una clase por fecha</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={fecha} onChangeText={setFecha} placeholder="AAAA-MM-DD"
            style={[s.input, { flex: 1, marginBottom: 0, color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgMobile }]} />
          <Boton c={c} label="Abrir" onPress={abrirFecha} />
        </View>
      </View>
      {!carga.datos ? <Estado carga={carga} c={c} /> : carga.datos.length === 0 ? (
        <Text style={[s.vacio, { color: c.textMuted }]}>Todavía no hay clases registradas. Se crean solas al pasar lista.</Text>
      ) : carga.datos.map((sc, i) => (
        <TouchableOpacity key={sc.id} onPress={() => abrir({ tipo: 'sesion', id: sc.id })}
          style={[s.fila, { backgroundColor: i % 2 ? c.bgApp : c.bgRow, borderColor: c.borderLight }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.filaTitulo, { color: c.textMain }]}>{fechaCorta(sc.fecha)}{sc.tema ? ` · ${sc.tema}` : ''}</Text>
            <Text style={[s.filaSub, { color: c.textMuted }]}>
              {sc.faltas} faltas · {sc.participaciones} participaciones · {sc.actividades} actividades
            </Text>
          </View>
          <Icon name="arrow-right" size={14} color={c.textMuted} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const ASIS = { present: ['P', 'ok'], late: ['R', 'warn'], absent: ['F', 'danger'] };
const SIG_ASIS = { present: 'absent', absent: 'late', late: 'present' };

function DetalleSesion({ id, c, abrir, showToast }) {
  const carga = useCarga(() => api.sesion(id), [id]);
  const [alumnos, setAlumnos] = useState(null);
  const [tema, setTema] = useState('');
  useEffect(() => {
    if (carga.datos) { setAlumnos(carga.datos.alumnos); setTema(carga.datos.tema || ''); }
  }, [carga.datos]);
  const d = carga.datos;
  if (!d || !alumnos) return <Estado carga={carga} c={c} />;
  const cambiar = async (alumnoId, cambios) => {
    const antes = alumnos;
    setAlumnos((l) => l.map((a) => (a.alumno_id === alumnoId ? { ...a, ...cambios } : a)));
    try {
      await api.alumnoSesion(id, alumnoId, cambios);
    } catch (err) {
      setAlumnos(antes);
      showToast?.(err.message, 'warning');
    }
  };
  const guardarTema = async () => {
    try { await api.guardarSesion(id, { tema }); showToast?.('✓ Tema guardado'); } catch (err) { showToast?.(err.message, 'warning'); }
  };
  const faltas = alumnos.filter((a) => a.asistencia === 'absent').length;
  return (
    <View>
      <View style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight }]}>
        <Text style={[s.filaTitulo, { color: c.textMain }]}>Clase del {fechaCorta(d.fecha)}</Text>
        <Text style={[s.filaSub, { color: c.textMuted }]}>{alumnos.length - faltas} presentes · {faltas} faltas</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TextInput value={tema} onChangeText={setTema} placeholder="Tema visto (opcional)" placeholderTextColor={c.textMuted}
            style={[s.input, { flex: 1, marginBottom: 0, color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgMobile }]} />
          <Boton c={c} variante="secundario" label="Guardar" onPress={guardarTema} />
        </View>
        {d.actividades.length > 0 && (
          <View style={{ marginTop: 8 }}>
            {d.actividades.map((a) => (
              <TouchableOpacity key={a.id} onPress={() => abrir({ tipo: 'actividad', id: a.id })}>
                <Text style={[s.link, { color: c.primary }]}>{a.criterio || 'Actividad'}: {a.nombre} →</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
      <Text style={[s.nota, { color: c.textMuted }]}>Toca la asistencia para cambiar P → F → R. Usa − / + para corregir participaciones.</Text>
      {alumnos.map((a, i) => {
        const [letra, color] = ASIS[a.asistencia];
        return (
          <View key={a.alumno_id} style={[s.fila, { backgroundColor: i % 2 ? c.bgApp : c.bgRow, borderColor: c.borderLight }]}>
            <Text style={[s.filaTitulo, { color: c.textMain, flex: 1 }]} numberOfLines={1}>{i + 1}. {nombreAlumno(a)}</Text>
            <TouchableOpacity onPress={() => cambiar(a.alumno_id, { participaciones: Math.max(0, a.participaciones - 1) })} style={s.mini}>
              <Text style={[s.miniTxt, { color: c.textMuted }]}>−</Text>
            </TouchableOpacity>
            <View style={s.partBox}>
              <Icon name="award" size={12} color={c.textMuted} />
              <Text style={[s.miniTxt, { color: c.textMain }]}>{a.participaciones}</Text>
            </View>
            <TouchableOpacity onPress={() => cambiar(a.alumno_id, { participaciones: a.participaciones + 1 })} style={s.mini}>
              <Text style={[s.miniTxt, { color: c.primary }]}>+</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => cambiar(a.alumno_id, { asistencia: SIG_ASIS[a.asistencia] })}
              style={[s.entregaBtn, { borderColor: c[color], backgroundColor: a.asistencia === 'present' ? c.bgOk : a.asistencia === 'late' ? c.bgWarn : c.bgDanger }]}>
              <Text style={{ color: c[color], fontWeight: '800' }}>{letra}</Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
}

// ─── Criterios de evaluación ────────────────────────────────────────
function Criterios({ asig, c, showToast }) {
  const carga = useCarga(() => api.criterios(asig), [asig]);
  const [lista, setLista] = useState(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (carga.datos) setLista(carga.datos.map((cr) => ({ ...cr, porcentaje: String(cr.porcentaje) })));
  }, [carga.datos]);
  if (!lista) return <Estado carga={carga} c={c} />;
  const total = lista.reduce((acc, cr) => acc + (Number(cr.porcentaje) || 0), 0);
  const hayParticipacion = lista.some((cr) => cr.fuente === 'participacion');
  const set = (i, cambios) => setLista((l) => l.map((cr, j) => (j === i ? { ...cr, ...cambios } : cr)));
  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await api.guardarCriterios(asig, lista.map((cr) => ({ ...cr, porcentaje: Number(cr.porcentaje) || 0 })));
      setLista(r.map((cr) => ({ ...cr, porcentaje: String(cr.porcentaje) })));
      showToast?.('✓ Criterios guardados');
    } catch (err) {
      showToast?.(err.message, 'warning');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <View>
      <Text style={[s.nota, { color: c.textMuted }]}>
        Define tus propios criterios para este grupo y cuánto pesa cada uno; deben sumar 100%. Cada tarea, trabajo o examen que crees se asigna a un criterio. Si en un periodo un criterio no tiene nada registrado, no cuenta y el resto se reparte en proporción. La asistencia no suma: solo es respaldo.
      </Text>
      {lista.map((cr, i) => (
        <View key={cr.id ?? `n${i}`} style={[s.tarjeta, { backgroundColor: c.bgRow, borderColor: c.borderLight, paddingVertical: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextInput value={cr.nombre} onChangeText={(v) => set(i, { nombre: v })} placeholder="Nombre del criterio" placeholderTextColor={c.textMuted}
              style={[s.input, { flex: 1, marginBottom: 0, color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgMobile }]} />
            <TextInput value={cr.porcentaje} keyboardType="number-pad" onChangeText={(v) => set(i, { porcentaje: v.replace(/\D/g, '').slice(0, 3) })}
              style={[s.califInput, { color: c.textMain, borderColor: c.borderLight, backgroundColor: c.bgMobile }]} />
            <Text style={[s.filaTitulo, { color: c.textMuted }]}>%</Text>
            <TouchableOpacity onPress={() => setLista((l) => l.filter((_, j) => j !== i))} style={s.mini} accessibilityLabel="Quitar criterio">
              <Icon name="trash" size={15} color={c.danger} />
            </TouchableOpacity>
          </View>
          <Text style={[s.filaSub, { color: c.textMuted, marginTop: 6 }]}>
            {cr.fuente === 'participacion' ? 'Se calcula con las participaciones de la lista (relativo al grupo) y las actividades que asignes aquí.' : 'Se calcula con las actividades que asignes a este criterio.'}
          </Text>
        </View>
      ))}
      <View style={[s.chips, { marginTop: 0 }]}>
        <TouchableOpacity onPress={() => setLista((l) => [...l, { nombre: '', porcentaje: '0', fuente: 'actividades' }])}>
          <Text style={[s.link, { color: c.primary }]}>+ Agregar criterio</Text>
        </TouchableOpacity>
        {!hayParticipacion && (
          <TouchableOpacity onPress={() => setLista((l) => [...l, { nombre: 'Participaciones', porcentaje: '0', fuente: 'participacion' }])}>
            <Text style={[s.link, { color: c.primary }]}>+ Participaciones</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={[s.total, { color: total === 100 ? c.ok : c.danger }]}>Total: {total}%{total !== 100 ? ' (debe sumar 100%)' : ''}</Text>
      <Boton c={c} label={guardando ? 'Guardando…' : 'Guardar criterios'} onPress={guardar} disabled={total !== 100 || guardando} />
    </View>
  );
}

const s = StyleSheet.create({
  pFila: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, minHeight: 40 },
  pNombre: { width: 128, fontSize: 13, paddingHorizontal: 6 },
  aNombre: { flex: 1, fontSize: 13, paddingHorizontal: 6 },
  aNum: { width: 46, textAlign: 'center', fontSize: 14 },
  pCab: { fontSize: 11, fontWeight: '700', paddingVertical: 6 },
  pCelda: { alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  pValor: { fontSize: 14 },
  pEditor: { borderWidth: 1.5, borderRadius: 12, padding: 12, marginBottom: 10 },
  contenedor: { flex: 1 },
  encabezado: { padding: 12, borderBottomWidth: 1, gap: 8 },
  titulo: { fontSize: 15, fontWeight: '800' },
  tabs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tab: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  tabTxt: { fontSize: 12, fontWeight: '700' },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  volverTxt: { fontSize: 13, fontWeight: '700' },
  cuerpo: { padding: 12, paddingBottom: 90 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  chipTxt: { fontSize: 12, fontWeight: '600' },
  nota: { fontSize: 12, lineHeight: 17, marginBottom: 8 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1 },
  filaTitulo: { fontSize: 13, fontWeight: '700' },
  filaSub: { fontSize: 12, marginTop: 2 },
  filaFinal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  calif: { fontSize: 17, fontWeight: '800', minWidth: 36, textAlign: 'right' },
  califGrande: { fontSize: 30, fontWeight: '800' },
  contador: { fontSize: 13, fontWeight: '700' },
  tarjeta: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
  subtitulo: { fontSize: 14, fontWeight: '800', marginTop: 6, marginBottom: 8 },
  etiqueta: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, fontSize: 14, marginBottom: 4 },
  califInput: { width: 54, borderWidth: 1, borderRadius: 8, paddingVertical: 6, textAlign: 'center', fontSize: 14, fontWeight: '700' },
  entregaBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  boton: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5 },
  botonTxt: { fontSize: 14, fontWeight: '800' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 12 },
  checkBox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  link: { fontSize: 13, fontWeight: '700', marginRight: 14, paddingVertical: 4 },
  detalleLinea: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  detalleTxt: { fontSize: 12, flexShrink: 1 },
  mini: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  miniTxt: { fontSize: 16, fontWeight: '800' },
  partBox: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 30, justifyContent: 'center' },
  total: { fontSize: 14, fontWeight: '800', marginVertical: 10, textAlign: 'right' },
  vacio: { fontSize: 13, textAlign: 'center', marginTop: 16 },
  vacioBox: { alignItems: 'center', gap: 6 },
});
