import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import Icon from '../ui/Icon';
import { theme } from '../../theme/tokens';
import { useTheme } from '../../context/ThemeContext';

const WEEK_DAYS = [
  { id: 1, name: 'Lunes', short: 'Lun', dateNum: 26 },
  { id: 2, name: 'Martes', short: 'Mar', dateNum: 27 },
  { id: 3, name: 'Miércoles', short: 'Mié', dateNum: 28 },
  { id: 4, name: 'Jueves', short: 'Jue', dateNum: 29 },
  { id: 5, name: 'Viernes', short: 'Vie', dateNum: 30 }
];

const SCHEDULE_BLOCKS = [
  { id: '3a', day: 1, startH: 7, startM: 0, endH: 8, endM: 40, timeStr: '07:00 - 08:40', title: '3°A - Español III', room: 'Aula 05 - Edificio A', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { id: '2b', day: 1, startH: 8, startM: 40, endH: 10, endM: 20, timeStr: '08:40 - 10:20', title: '2°B - Matemáticas II', room: 'Aula 12 - Edificio B', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { id: '1c', day: 1, startH: 16, startM: 0, endH: 16, endM: 50, timeStr: '16:00 - 16:50', title: '1°C - Formación Cívica', room: 'Aula 18 - Edificio C', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  
  { id: '2b', day: 2, startH: 8, startM: 40, endH: 10, endM: 20, timeStr: '08:40 - 10:20', title: '2°B - Matemáticas II', room: 'Aula 12 - Edificio B', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { id: '3a', day: 2, startH: 10, startM: 50, endH: 12, endM: 30, timeStr: '10:50 - 12:30', title: '3°A - Español III', room: 'Aula 05 - Edificio A', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { id: '1c', day: 2, startH: 16, startM: 0, endH: 16, endM: 50, timeStr: '16:00 - 16:50', title: '1°C - Formación Cívica', room: 'Aula 18 - Edificio C', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  
  { id: '3a', day: 3, startH: 7, startM: 0, endH: 8, endM: 40, timeStr: '07:00 - 08:40', title: '3°A - Español III', room: 'Aula 05 - Edificio A', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { id: '2b', day: 3, startH: 8, startM: 40, endH: 10, endM: 20, timeStr: '08:40 - 10:20', title: '2°B - Matemáticas II', room: 'Aula 12 - Edificio B', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { id: '1c', day: 3, startH: 16, startM: 0, endH: 16, endM: 50, timeStr: '16:00 - 16:50', title: '1°C - Formación Cívica', room: 'Aula 18 - Edificio C', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  
  { id: '2b', day: 4, startH: 8, startM: 40, endH: 10, endM: 20, timeStr: '08:40 - 10:20', title: '2°B - Matemáticas II', room: 'Aula 12 - Edificio B', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { id: '3a', day: 4, startH: 10, startM: 50, endH: 12, endM: 30, timeStr: '10:50 - 12:30', title: '3°A - Español III', room: 'Aula 05 - Edificio A', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { id: '1c', day: 4, startH: 16, startM: 0, endH: 16, endM: 50, timeStr: '16:00 - 16:50', title: '1°C - Formación Cívica', room: 'Aula 18 - Edificio C', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  
  { id: '3a', day: 5, startH: 7, startM: 0, endH: 8, endM: 40, timeStr: '07:00 - 08:40', title: '3°A - Español III', room: 'Aula 05 - Edificio A', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { id: '2b', day: 5, startH: 8, startM: 40, endH: 10, endM: 20, timeStr: '08:40 - 10:20', title: '2°B - Matemáticas II', room: 'Aula 12 - Edificio B', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' }
];

// Abreviatura corta para los bloques chicos del horario (vista 3 días y semana).
const ABREVIATURAS = {
  'Formación Cívica y Ética': 'FCyE',
  'Integración Curricular': 'Int. Curr.',
  'Educación Física': 'Ed. Fís.',
  'Tutoría y Educación Socioemocional': 'Tutoría',
};
function abreviarMateria(nombre = '') {
  if (ABREVIATURAS[nombre]) return ABREVIATURAS[nombre];
  const sinParentesis = nombre.replace(/\s*\(.*\)/, '');
  return sinParentesis.length <= 10 ? sinParentesis : `${sinParentesis.slice(0, 8)}.`;
}

// Un color por materia, estable, para distinguirlas en el horario.
const PALETA = [
  { color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  { color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
  { color: '#0d9488', bg: '#f0fdfa', border: '#99f6e4' },
  { color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
];
const COLOR_FIJO = { 'Formación Cívica y Ética': 0, 'Integración Curricular': 1 };
function colorMateria(nombre = '') {
  if (nombre in COLOR_FIJO) return PALETA[COLOR_FIJO[nombre]];
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

export default function TeacherSchedule({ groups, currentUser, onSelectGroup, onNavigateToList }) {
  const { theme } = useTheme();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [pushMinutes, setPushMinutes] = useState('5');
  const [showNotifyConfig, setShowNotifyConfig] = useState(false);
  const [calendarView, setCalendarView] = useState('today');
  
  const activeBlocks = React.useMemo(() => {
    if (!groups || groups.length === 0) return [];
    const teacherGroups = currentUser && currentUser.name
      ? groups.filter(g => !g.teacherName || g.teacherName === currentUser.name)
      : groups;
    const sourceGroups = teacherGroups.length > 0 ? teacherGroups : groups;

    const blocks = [];
    sourceGroups.forEach(g => {
      const rules = g.scheduleRules || (g.scheduleRule ? [g.scheduleRule] : []);
      if (rules.length === 0) return;
      const { color, bg, border } = colorMateria(g.subject);
      const short = abreviarMateria(g.subject);

      rules.forEach(rule => {
        if (!rule.days) return;
        rule.days.forEach(day => {
          const sH = String(rule.startHour).padStart(2, '0');
          const sM = String(rule.startMin).padStart(2, '0');
          const eH = String(rule.endHour).padStart(2, '0');
          const eM = String(rule.endMin).padStart(2, '0');
          
          blocks.push({
            id: `${g.id}-${day}-${sH}${sM}`,
            groupId: g.id,
            day,
            startH: rule.startHour,
            startM: rule.startMin,
            endH: rule.endHour,
            endM: rule.endMin,
            timeStr: `${sH}:${sM} - ${eH}:${eM}`,
            title: g.name,
            short,
            grupo: `${g.grade}${g.group}`,
            materia: g.subject,
            alumnos: g.totalStudents ?? (g.students || []).length,
            room: g.classroom || 'Aula',
            color,
            bg,
            border
          });
        });
      });
    });
    return blocks.sort((a, b) => (a.startH * 60 + a.startM) - (b.startH * 60 + b.startM));
  }, [groups, currentUser]);

  const cdmxDate = new Date();
  const currentDayNum = cdmxDate.getDay();
  const todayDayId = (currentDayNum >= 1 && currentDayNum <= 5) ? currentDayNum : 1;
  const timeString = cdmxDate.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });

  const dayNames = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
  const monthNames = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
  const dateHeaderStr = `${dayNames[cdmxDate.getDay()]} ${cdmxDate.getDate()} DE ${monthNames[cdmxDate.getMonth()]}`;
  const todayBlocks = activeBlocks.filter(b => b.day === todayDayId);

  // Vista Hoy: en fin de semana se muestra el lunes como "próximo día de clases".
  const esFinDeSemana = currentDayNum === 0 || currentDayNum === 6;
  const fechaVista = new Date(cdmxDate);
  if (esFinDeSemana) fechaVista.setDate(cdmxDate.getDate() + (currentDayNum === 6 ? 2 : 1));
  const diaVista = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][fechaVista.getDay()];
  const mesVista = monthNames[fechaVista.getMonth()].toLowerCase();
  const ahoraMin = esFinDeSemana ? -1 : cdmxDate.getHours() * 60 + cdmxDate.getMinutes();
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const duracionTxt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);
  const itemsHoy = [];
  let minutosFrente = 0;
  todayBlocks.forEach((b, i) => {
    const ini = b.startH * 60 + b.startM;
    const fin = b.endH * 60 + b.endM;
    minutosFrente += fin - ini;
    const prev = todayBlocks[i - 1];
    if (prev) {
      const finPrev = prev.endH * 60 + prev.endM;
      if (ini - finPrev >= 10) {
        const cubreReceso = finPrev <= 10 * 60 + 50 && ini >= 11 * 60 + 10;
        const tipo = cubreReceso && ini - finPrev <= 20 ? 'receso' : 'libre';
        itemsHoy.push({ tipo, ini: finPrev, fin: ini, conReceso: cubreReceso && tipo === 'libre' });
      }
    }
    const estado = ahoraMin < 0 ? 'futura' : ahoraMin >= fin ? 'terminada' : ahoraMin >= ini ? 'en_curso' : 'futura';
    itemsHoy.push({ tipo: 'clase', block: b, ini, fin, estado });
  });
  const siguiente = itemsHoy.find((x) => x.tipo === 'clase' && x.estado === 'futura');
  const ultimaClase = todayBlocks[todayBlocks.length - 1];

  const handleSelectBlock = (block) => {
    onSelectGroup(block.groupId || block.id);
    onNavigateToList();
  };


  
  
  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.colors.bgMobile }]}>
      {/* Top Header */}
      <View style={styles.topRow}>
        <View>
          <Text style={[styles.title, { color: theme.colors.textMain }]}>Mi Horario Escolar</Text>
          <View style={styles.subRow}>
            <Icon name="map-pin" size={14} color="#dc2626" />
            <Text style={styles.subText}>CDMX en Vivo ({timeString})</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => setShowNotifyConfig(!showNotifyConfig)}
          style={[
            styles.notifyPill,
            {
              backgroundColor: pushEnabled ? (theme.isDark ? '#064e3b' : '#ecfdf5') : theme.colors.bgRow,
              borderColor: pushEnabled ? (theme.isDark ? '#059669' : '#a7f3d0') : theme.colors.borderLight,
              borderWidth: 1.5,
            }
          ]}
        >
          <Icon name="bell" size={14} color={pushEnabled ? (theme.isDark ? '#34d399' : '#059669') : theme.colors.textMuted} />
          <Text style={[styles.notifyPillText, { color: pushEnabled ? (theme.isDark ? '#34d399' : '#059669') : theme.colors.textMuted }]}>
            {pushEnabled ? `Alerta: ${pushMinutes}m` : 'Alertas Off'}
          </Text>
          <Icon name="settings" size={13} color={pushEnabled ? (theme.isDark ? '#34d399' : '#059669') : theme.colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Push Config */}
      {showNotifyConfig && (
        <View style={[styles.notifyConfigBox, { backgroundColor: theme.colors.bgRow, borderColor: theme.colors.borderLight }]}>
          <View style={styles.notifyConfigHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.notifyIconBadge, { backgroundColor: theme.colors.bgOk }]}>
                <Icon name="bell" size={14} color={theme.colors.ok} />
              </View>
              <Text style={[styles.notifyConfigTitle, { color: theme.colors.textMain }]}>Notificaciones Push de Clase</Text>
            </View>
            <TouchableOpacity
              onPress={() => setPushEnabled(!pushEnabled)}
              style={[styles.switchTrack, pushEnabled && styles.switchTrackActive]}
            >
              <View style={[styles.switchThumb, pushEnabled && styles.switchThumbActive]} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.notifyConfigDesc, { color: theme.colors.textMuted }]}>
            {pushEnabled
              ? 'Te enviaremos un aviso push al celular antes de iniciar cada clase para recordar aula y grupo.'
              : 'Las alertas automáticas de horario están apagadas.'}
          </Text>

          {pushEnabled && (
            <View style={[styles.leadTimeSection, { borderTopColor: theme.colors.borderLight }]}>
              <Text style={[styles.leadTimeTitle, { color: theme.colors.textMuted }]}>ANTICIPACIÓN DEL AVISO AL CELULAR:</Text>
              <View style={styles.leadTimeRow}>
                {[
                  { label: 'Nunca', value: 'off' },
                  { label: '5 min antes', value: '5' },
                  { label: '9 min antes', value: '9' }
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setPushMinutes(opt.value)}
                    style={[
                      styles.leadTimeBtn,
                      { backgroundColor: theme.colors.bgRow, borderColor: theme.colors.borderLight },
                      pushMinutes === opt.value && styles.leadTimeBtnActive
                    ]}
                  >
                    <Text style={[
                      styles.leadTimeBtnText,
                      { color: theme.colors.textMuted },
                      pushMinutes === opt.value && styles.leadTimeBtnTextActive
                    ]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* View Selector Tabs */}
      <View style={[styles.tabRow, { backgroundColor: theme.colors.bgRow, borderColor: theme.colors.borderLight }]}>
        {[
          { id: 'today', label: 'Hoy', icon: 'calendar' },
          { id: '3days', label: '3 Días', icon: 'columns' },
          { id: 'week', label: 'Semana', icon: 'grid' }
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            onPress={() => setCalendarView(tab.id)}
            style={[styles.tabButton, calendarView === tab.id && styles.tabButtonActive]}
          >
            <Icon name={tab.icon} size={14} color={calendarView === tab.id ? '#ffffff' : theme.colors.textMuted} />
            <Text style={[styles.tabButtonText, { color: theme.colors.textMuted }, calendarView === tab.id && styles.tabButtonTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* TAB 1: HOY — línea de tiempo del día */}
      {calendarView === 'today' && (
        <View style={styles.todayContainer}>
          <View style={styles.hoyHeader}>
            <View>
              <Text style={[styles.hoyDia, { color: theme.colors.textMain }]}>{diaVista} {fechaVista.getDate()} de {mesVista}</Text>
              <Text style={[styles.hoySub, { color: theme.colors.textMuted }]}>
                {[
                  esFinDeSemana ? 'Próximo día de clases' : null,
                  todayBlocks.length ? `${todayBlocks.length} ${todayBlocks.length === 1 ? 'clase' : 'clases'}` : 'Sin clases',
                  todayBlocks.length ? `${duracionTxt(minutosFrente)} frente a grupo` : null,
                  todayBlocks.length ? `sales ${hm(ultimaClase.endH * 60 + ultimaClase.endM)}` : null,
                ].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>

          {todayBlocks.length === 0 && (
            <View style={[styles.hoyVacio, { borderColor: theme.colors.borderLight }]}>
              <Icon name="coffee" size={20} color={theme.colors.textMuted} />
              <Text style={[styles.hoySub, { color: theme.colors.textMuted, textAlign: 'center' }]}>No tienes clases asignadas este día.</Text>
            </View>
          )}

          <View style={styles.timeline}>
            {itemsHoy.map((it, i) => {
              const ultimo = i === itemsHoy.length - 1;
              if (it.tipo !== 'clase') {
                return (
                  <View key={`gap-${i}`} style={styles.tlRow}>
                    <View style={styles.tlTimeCol}>
                      <Text style={[styles.tlTimeEnd, { color: theme.colors.textMuted }]}>{hm(it.ini)}</Text>
                    </View>
                    <View style={styles.tlRail}>
                      <View style={[styles.tlLine, styles.tlLineDashed, { borderColor: theme.colors.borderLight }]} />
                    </View>
                    <View style={styles.tlGap}>
                      <Icon name="coffee" size={13} color={theme.colors.textMuted} />
                      <Text style={[styles.tlGapText, { color: theme.colors.textMuted }]}>
                        {it.tipo === 'receso' ? 'Receso' : 'Libre'} · {duracionTxt(it.fin - it.ini)}{it.conReceso ? ' · incluye receso' : ''}
                      </Text>
                    </View>
                  </View>
                );
              }
              const b = it.block;
              const enCurso = it.estado === 'en_curso';
              const terminada = it.estado === 'terminada';
              const esSiguiente = siguiente === it && !esFinDeSemana;
              const fondo = theme.isDark ? 'rgba(255,255,255,0.04)' : '#ffffff';
              return (
                <View key={`${b.id}-${i}`} style={[styles.tlRow, terminada && { opacity: 0.5 }]}>
                  <View style={styles.tlTimeCol}>
                    <Text style={[styles.tlTimeStart, { color: theme.colors.textMain }]}>{hm(it.ini)}</Text>
                    <Text style={[styles.tlTimeEnd, { color: theme.colors.textMuted }]}>{hm(it.fin)}</Text>
                  </View>
                  <View style={styles.tlRail}>
                    <View style={[styles.tlDot, { borderColor: b.color, backgroundColor: enCurso ? b.color : fondo }]} />
                    {!ultimo && <View style={[styles.tlLine, { backgroundColor: theme.colors.borderLight }]} />}
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleSelectBlock(b)}
                    style={[
                      styles.tlCard,
                      { backgroundColor: enCurso ? (theme.isDark ? 'rgba(37,99,235,0.18)' : b.bg) : fondo, borderColor: enCurso ? b.color : theme.colors.borderLight },
                    ]}
                  >
                    <View style={[styles.tlAccent, { backgroundColor: b.color }]} />
                    <View style={styles.tlCardBody}>
                      <View style={styles.tlCardTop}>
                        <Text style={[styles.tlGrupo, { color: theme.colors.textMain }]}>{b.grupo}</Text>
                        {(enCurso || esSiguiente) && (
                          <View style={[styles.tlChip, { backgroundColor: enCurso ? b.color : theme.colors.bgPrimary }]}>
                            <Text style={[styles.tlChipText, { color: enCurso ? '#ffffff' : theme.colors.primary }]}>
                              {enCurso ? 'En curso' : ahoraMin >= 0 ? `En ${duracionTxt(it.ini - ahoraMin)}` : 'Siguiente'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.tlMateria, { color: b.color }]} numberOfLines={1}>{b.materia}</Text>
                      <View style={styles.tlMeta}>
                        <Icon name="map-pin" size={11} color={theme.colors.textMuted} />
                        <Text style={[styles.tlMetaText, { color: theme.colors.textMuted }]}>{b.room}</Text>
                        <Text style={[styles.tlMetaText, { color: theme.colors.textMuted }]}>·</Text>
                        <Icon name="user" size={11} color={theme.colors.textMuted} />
                        <Text style={[styles.tlMetaText, { color: theme.colors.textMuted }]}>{b.alumnos} alumnos</Text>
                      </View>
                    </View>
                    <Icon name="arrow-right" size={15} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* TAB 2: 3 DÍAS */}
      {calendarView === '3days' && (
        <View style={styles.threeDaysContainer}>
          <View style={styles.multiColumnHeaderRow}>
            {WEEK_DAYS.slice(0, 3).map((d) => (
              <View key={d.id} style={[styles.dayHeaderCol, { backgroundColor: theme.colors.bgRow, borderColor: theme.colors.borderLight }, d.id === 2 && styles.dayHeaderColActive]}>
                <Text style={[styles.dayHeaderShort, { color: theme.colors.textMuted }, d.id === 2 && styles.dayHeaderShortActive]}>{d.short.toUpperCase()}</Text>
                <Text style={[styles.dayHeaderNum, { color: theme.colors.textMain }, d.id === 2 && styles.dayHeaderNumActive]}>{d.dateNum}</Text>
              </View>
            ))}
          </View>

          <View style={styles.multiColumnContainer}>
            {[1, 2, 3].map((dayId) => (
              <View key={dayId} style={styles.dayColumn}>
                {activeBlocks.filter(b => b.day === dayId).map((block, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.smallCard, { borderLeftColor: block.color, backgroundColor: theme.isDark ? 'rgba(30, 41, 59, 0.9)' : block.bg, borderColor: theme.isDark ? 'rgba(255,255,255,0.1)' : block.border }]}
                    onPress={() => handleSelectBlock(block)}
                  >
                    <Text style={[styles.smallCardTime, { color: block.color }]}>{block.timeStr.split(' - ')[0]}</Text>
                    <Text style={[styles.smallCardTitle, { color: theme.colors.textMain }]}>{block.title.split(' - ')[0]}</Text>
                    {block.short && <Text style={[styles.smallCardRoom, { color: block.color, fontWeight: '600' }]} numberOfLines={1}>{block.short}</Text>}
                    <Text style={[styles.smallCardRoom, { color: theme.colors.textMuted }]}>{(block.room || '').split(' - ')[0]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
          </View>
        </View>
      )}

      {/* TAB 3: SEMANA (FIT TO SCREEN - NO HORIZONTAL SCROLL) */}
      {/* TAB 3: SEMANA — cuadrícula hora × día, como el horario impreso */}
      {calendarView === 'week' && (() => {
        // Lunes de la semana visible (en fin de semana, la siguiente).
        const lunes = new Date(cdmxDate);
        const dow = cdmxDate.getDay();
        lunes.setDate(cdmxDate.getDate() + (dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow));
        const dias = WEEK_DAYS.map((d, i) => {
          const f = new Date(lunes);
          f.setDate(lunes.getDate() + i);
          return { ...d, fecha: f.getDate(), esHoy: !esFinDeSemana && d.id === dow };
        });
        // Filas: cada horario de inicio distinto; se marca el receso si hay hueco de 10:50 a 11:10.
        const filas = [];
        const vistos = new Set();
        for (const b of activeBlocks) {
          const k = b.startH * 60 + b.startM;
          if (vistos.has(k)) continue;
          vistos.add(k);
          filas.push({ ini: k, fin: b.endH * 60 + b.endM });
        }
        filas.sort((a, b) => a.ini - b.ini);
        const conReceso = [];
        filas.forEach((f, i) => {
          if (i > 0 && filas[i - 1].fin <= 650 && f.ini >= 670) conReceso.push({ receso: true });
          conReceso.push(f);
        });
        const materiasSemana = [...new Map(activeBlocks.map((b) => [b.materia, b])).values()];
        return (
          <View style={styles.wkContainer}>
            <View style={[styles.wkTable, { borderColor: theme.colors.borderLight, backgroundColor: theme.isDark ? 'rgba(255,255,255,0.03)' : '#ffffff' }]}>
              <View style={[styles.wkRow, styles.wkHeadRow, { borderColor: theme.colors.borderLight }]}>
                <View style={styles.wkTimeCell} />
                {dias.map((d) => (
                  <View key={d.id} style={styles.wkHeadCell}>
                    <Text style={[styles.wkHeadDay, { color: d.esHoy ? theme.colors.primary : theme.colors.textMuted }]}>{d.short.toUpperCase()}</Text>
                    <View style={[styles.wkHeadNumWrap, d.esHoy && { backgroundColor: theme.colors.primary }]}>
                      <Text style={[styles.wkHeadNum, { color: d.esHoy ? '#ffffff' : theme.colors.textMain }]}>{d.fecha}</Text>
                    </View>
                  </View>
                ))}
              </View>
              {conReceso.map((f, i) => f.receso ? (
                <View key={`r-${i}`} style={[styles.wkReceso, { backgroundColor: theme.colors.bgRow }]}>
                  <Text style={[styles.wkRecesoText, { color: theme.colors.textMuted }]}>RECESO</Text>
                </View>
              ) : (
                <View key={f.ini} style={[styles.wkRow, { borderColor: theme.colors.borderLight }, i === conReceso.length - 1 && { borderBottomWidth: 0 }]}>
                  <View style={styles.wkTimeCell}>
                    <Text style={[styles.wkTime, { color: theme.colors.textMain }]}>{hm(f.ini)}</Text>
                  </View>
                  {dias.map((d) => {
                    const b = activeBlocks.find((x) => x.day === d.id && x.startH * 60 + x.startM === f.ini);
                    const enCurso = b && d.esHoy && ahoraMin >= f.ini && ahoraMin < f.fin;
                    return (
                      <View key={d.id} style={[styles.wkCell, d.esHoy && { backgroundColor: theme.isDark ? 'rgba(37,99,235,0.08)' : 'rgba(37,99,235,0.04)' }]}>
                        {b && (
                          <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => handleSelectBlock(b)}
                            style={[styles.wkChip, { backgroundColor: enCurso ? b.color : (theme.isDark ? 'rgba(255,255,255,0.06)' : b.bg), borderColor: enCurso ? b.color : b.border }]}
                          >
                            <Text style={[styles.wkChipText, { color: enCurso ? '#ffffff' : b.color }]}>{b.grupo}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
            {materiasSemana.length > 0 && (
              <View style={styles.wkLegend}>
                {materiasSemana.map((b) => (
                  <View key={b.materia} style={styles.wkLegendItem}>
                    <View style={[styles.wkLegendDot, { backgroundColor: b.color }]} />
                    <Text style={[styles.wkLegendText, { color: theme.colors.textMuted }]}>
                      {b.materia} · {activeBlocks.filter((x) => x.materia === b.materia).length} h
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })()}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 120,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  subText: {
    fontSize: 12,
    color: '#64748b',
  },
  notifyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  notifyPillActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  notifyPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  notifyPillTextActive: {
    color: '#059669',
  },
  notifyConfigBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  notifyConfigHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notifyIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifyConfigTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  notifyConfigDesc: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
    marginBottom: 12,
  },
  leadTimeSection: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12,
    marginTop: 4,
  },
  leadTimeTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  leadTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  leadTimeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadTimeBtnActive: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  leadTimeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  leadTimeBtnTextActive: {
    color: '#2563eb',
    fontWeight: '800',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#cbd5e1',
    padding: 2,
  },
  switchTrackActive: {
    backgroundColor: '#059669',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ffffff',
  },
  switchThumbActive: {
    alignSelf: 'flex-end',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#2563eb',
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  todayContainer: {
    gap: 12,
  },
  wkContainer: { paddingBottom: 90 },
  wkTable: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  wkRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, minHeight: 46 },
  wkHeadRow: { minHeight: 58 },
  wkTimeCell: { width: 46, alignItems: 'center', justifyContent: 'center' },
  wkTime: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  wkHeadCell: { flex: 1, alignItems: 'center', gap: 3 },
  wkHeadDay: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  wkHeadNumWrap: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  wkHeadNum: { fontSize: 13, fontWeight: '800' },
  wkCell: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 5, paddingHorizontal: 3 },
  wkChip: { width: '100%', borderWidth: 1, borderRadius: 10, paddingVertical: 7, alignItems: 'center' },
  wkChipText: { fontSize: 13, fontWeight: '800' },
  wkReceso: { paddingVertical: 4, alignItems: 'center' },
  wkRecesoText: { fontSize: 9, fontWeight: '800', letterSpacing: 2 },
  wkLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14, paddingHorizontal: 4 },
  wkLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wkLegendDot: { width: 8, height: 8, borderRadius: 4 },
  wkLegendText: { fontSize: 11, fontWeight: '600' },
  hoyHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
  hoyDia: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  hoySub: { fontSize: 13, marginTop: 2 },
  hoyStats: { flexDirection: 'row', gap: 8 },
  hoyStat: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, alignItems: 'center', minWidth: 58 },
  hoyStatNum: { fontSize: 15, fontWeight: '800' },
  hoyStatLbl: { fontSize: 10, fontWeight: '600' },
  hoyVacio: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 18, padding: 28, alignItems: 'center', gap: 8 },
  timeline: { paddingBottom: 90 },
  tlRow: { flexDirection: 'row', alignItems: 'stretch' },
  tlTimeCol: { width: 48, paddingTop: 14, alignItems: 'flex-end' },
  tlTimeStart: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tlTimeEnd: { fontSize: 11, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  tlRail: { width: 28, alignItems: 'center' },
  tlDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, marginTop: 17, zIndex: 1 },
  tlLine: { width: 2, flex: 1, marginTop: -2 },
  tlLineDashed: { width: 0, borderLeftWidth: 2, borderStyle: 'dashed', marginTop: 0 },
  tlCard: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 18, marginBottom: 12, paddingVertical: 12, paddingRight: 12, overflow: 'hidden', shadowColor: '#0f172a', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  tlAccent: { width: 4, alignSelf: 'stretch', borderRadius: 4, marginLeft: 8, marginRight: 12 },
  tlCardBody: { flex: 1, gap: 2 },
  tlCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tlGrupo: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  tlMateria: { fontSize: 13, fontWeight: '700' },
  tlMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tlMetaText: { fontSize: 11, fontWeight: '500' },
  tlChip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  tlChipText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.2 },
  tlGap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingLeft: 4, marginBottom: 12 },
  tlGapText: { fontSize: 12, fontWeight: '600' },
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 4,
  },
  dateHeaderSub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateHeaderText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 0.3,
  },
  assignedPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  assignedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563eb',
  },
  blocksList: {
    gap: 12,
  },
  blockCard: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderLeftWidth: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blockTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blockTimeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  blockTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginVertical: 4,
  },
  blockRoomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  blockRoomText: {
    fontSize: 12,
    color: '#64748b',
  },
  takeListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  takeListBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  nowIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
    gap: 6,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#dc2626',
  },
  nowLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#dc2626',
  },
  nowText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#dc2626',
    letterSpacing: 0.4,
  },
  freeBlockCard: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginVertical: 4,
  },
  freeBlockText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 16,
  },
  threeDaysContainer: {
    gap: 12,
  },
  multiColumnHeaderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dayHeaderCol: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  dayHeaderColActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  dayHeaderShort: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  dayHeaderShortActive: {
    color: '#2563eb',
  },
  dayHeaderNum: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  dayHeaderNumActive: {
    color: '#2563eb',
  },
  multiColumnContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  dayColumn: {
    flex: 1,
    gap: 8,
  },
  smallCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 10,
    padding: 8,
  },
  smallCardTime: {
    fontSize: 10,
    fontWeight: '800',
  },
  smallCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginVertical: 2,
  },
  smallCardRoom: {
    fontSize: 10,
    color: '#64748b',
  },
  weekScrollView: {
    marginBottom: 8,
  },
  weekHeaderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weekHeaderCol: {
    width: 80,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  weekColumnsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  weekDayColumn: {
    width: 80,
    gap: 8,
  },
  monthCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  monthPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  monthPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  monthDaysHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 6,
    marginBottom: 8,
  },
  monthDayHeaderText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  monthGrid: {
    gap: 8,
  },
  monthWeekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  monthDayCell: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthDayCellSelected: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  dayNumBubble: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumBubbleSelected: {
    backgroundColor: '#2563eb',
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  monthDayNum: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  monthDayNumSelected: {
    color: '#ffffff',
  },
  mBarsContainer: {
    width: '100%',
    gap: 2,
  },
  mBar: {
    height: 3,
    borderRadius: 2,
    width: '100%',
  },
  monthFooterTip: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 12,
  },
  demoSectionWrapper: {
    marginTop: 16,
  },
  simulateDemoBtn: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  simulateDemoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  demoSimulatorBox: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    marginBottom: 20,
  },
  demoSimulatorTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563eb',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  demoSimBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  demoSimBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  demoSimBtnTarget: {
    fontSize: 13,
    fontWeight: '800',
  },
  liveClockBtn: {
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  liveClockBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});


