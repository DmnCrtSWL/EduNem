import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  Modal,
  Platform,
  useWindowDimensions,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import Navbar from './components/layout/Navbar';
import ClassSelector from './components/teacher/ClassSelector';
import StudentGrid from './components/teacher/StudentGrid';
import Evaluacion from './components/teacher/Evaluacion';
import StudentProfileModal from './components/teacher/StudentProfileModal';
import AILessonPlanner from './components/teacher/AILessonPlanner';
import SOSModal from './components/teacher/SOSModal';
import DirectorPrivacyTemplate from './components/director/DirectorPrivacyTemplate';
import SocialWorkIntake from './components/social/SocialWorkIntake';
import ParentPortal from './components/parent/ParentPortal';
import TeacherSchedule from './components/teacher/TeacherSchedule';
import Icon from './components/ui/Icon';
import { detectActiveGroupByTime } from './data/mockGroups';
import { cargarClases, cerrarSesion, evaluacionApi, eventosDesdeCambios, iniciarEnvioBitacora, registrarEventos, sesionActual } from './lib/sesion';
import { mockAIPlans, defaultMonthlyData } from './data/mockAIPlans';
import { fetchGroups, fetchMonthlyPlans, saveGroups, saveMonthlyPlans } from './lib/db';
import LessonPlanViewer from './components/teacher/LessonPlanViewer';
import PeriodGrading from './components/teacher/PeriodGrading';
import Login from './components/layout/Login';
import { theme } from './theme/tokens';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { OfflineProvider } from './context/OfflineContext';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const VISTA_EVALUACION = { seccion: 'asistencias', detalle: null };

// Registro de un día en el que aún no se ha marcado nada. Cada día empieza
// así: nunca se hereda la asistencia ni las participaciones de otro día.
const DIA_LIMPIO = {
  attendance: 'present', mood: 'normal', performance: 'normal',
  reaction: null, teacherNote: '', homework: 'none', participations: 0,
};

function AppContent() {
  const { theme: activeThemeObj, isDark, toggleTheme } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  
  const [activeRole, setActiveRole] = useState('teacher'); // teacher, parent, director, social
  const [activeTab, setActiveTabRaw] = useState('pulse'); // pulse, schedule, planeaciones, ai-plan, reports

  const setActiveTab = (tab) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveTabRaw(tab);
  };

  const handleToggleTheme = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    toggleTheme();
  };
  // Clases del docente, cargadas del backend (las da de alta el admin).
  const [groups, setGroups] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  
  const { width } = useWindowDimensions();
  // Marco de "teléfono" solo en computadoras: un celular girado también pasa de
  // 500 px y no debe cambiar de diseño (eso desmontaba la pantalla y se perdía lo capturado).
  const esTactil = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const isLargeScreen = Platform.OS === 'web' && width > 500 && !esTactil;


  const [selectedGroupId, setSelectedGroupId] = useState(null);

  const [selectedStudentForProfile, setSelectedStudentForProfile] = useState(null);
  const [selectedStudentForSOS, setSelectedStudentForSOS] = useState(null);
  const [studentToConfirmAbsence, setStudentToConfirmAbsence] = useState(null);
  const [sosAction, setSosAction] = useState(null);
  const [, setAiPlans] = useState(mockAIPlans);
  const [monthlyPlans, setMonthlyPlans] = useState(defaultMonthlyData);
  const [parentVisibility, setParentVisibility] = useState({
    grades: true,
    behavior: true,
    achievements: true,
    socialNotes: false,
    aiAlerts: false
  });
  const [toast, setToast] = useState(null);
  const [showBuildInfo, setShowBuildInfo] = useState(false);

  // Si ya hay una sesión abierta (cookie), entra directo.
  useEffect(() => {
    sesionActual().then((user) => {
      if (user) handleLogin(user, { silencioso: true });
      setVerificandoSesion(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Envía la bitácora pendiente mientras haya sesión.
  useEffect(() => (currentUser ? iniciarEnvioBitacora() : undefined), [currentUser]);

  // Al iniciar sesión: clases del admin + lo que el docente ya había guardado.
  useEffect(() => {
    if (!currentUser) return;
    let cancelado = false;
    async function loadData() {
      setIsDataLoaded(false);
      setErrorCarga(null);
      try {
        const [guardados, dbPlans] = await Promise.all([fetchGroups(), fetchMonthlyPlans()]);
        const clases = await cargarClases(currentUser, guardados);
        if (cancelado) return;
        setGroups(clases);
        if (dbPlans) setMonthlyPlans({ ...defaultMonthlyData, ...dbPlans });
        if (clases.length) setSelectedGroupId(detectActiveGroupByTime(new Date(), null, clases).group.id);
      } catch (err) {
        if (cancelado) return;
        if (err.status === 401) { handleLogout(); return; }
        setErrorCarga(err.message);
      }
      setIsDataLoaded(true);
    }
    loadData();
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const lastDetectedGroupRef = useRef(null);
  const [cambioPendiente, setCambioPendiente] = useState(null);

  // Avisos de cierre de periodo (fecha límite para cerrar y firmar).
  const [avisosCierre, setAvisosCierre] = useState([]);
  // Sección y detalle abiertos en Evaluación: viven aquí para que sigan
  // donde el docente los dejó al ir a la Lista del Día y volver.
  const [vistaEvaluacion, setVistaEvaluacion] = useState(VISTA_EVALUACION);
  useEffect(() => {
    if (!currentUser) return undefined;
    const cargar = () => evaluacionApi.avisosCierre().then(setAvisosCierre).catch(() => {});
    cargar();
    const t = setInterval(cargar, 30 * 60 * 1000);
    return () => clearInterval(t);
  }, [currentUser, activeTab]); // al cambiar de pestaña, por si ya cerró alguna clase
  const claveAviso = (a) => `edunem:aviso-cierre:${a.periodo_id}:${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })}`;
  const avisoVisible = avisosCierre.find((a) => {
    try { return !localStorage.getItem(claveAviso(a)); } catch { return true; }
  });
  const textoAviso = (a) => {
    const fin = new Date(`${a.fin}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    const cuando = a.dias > 1 ? `cierra en ${a.dias} días (${fin})` : a.dias === 1 ? `cierra mañana (${fin})`
      : a.dias === 0 ? 'cierra hoy' : `cerró el ${fin}`;
    const n = a.pendientes.length;
    return `${a.periodo} ${cuando}. ${n === 1 ? `Falta cerrar y firmar ${a.pendientes[0].clase}` : `Faltan ${n} clases por cerrar y firmar`}.`;
  };
  useEffect(() => {
    const interval = setInterval(() => {
      if (!currentUser || groups.length === 0) return;
      const detected = detectActiveGroupByTime(new Date(), null, groups);
      const newActiveId = detected.group.id;
      
      if (!lastDetectedGroupRef.current) {
        lastDetectedGroupRef.current = newActiveId;
      } else if (newActiveId !== lastDetectedGroupRef.current) {
        lastDetectedGroupRef.current = newActiveId;
        // No se cambia solo: el docente puede estar capturando en la clase anterior.
        setCambioPendiente({ id: newActiveId, nombre: detected.group.name });
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [currentUser, groups]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Todas las clases cargadas ya son del docente con sesión.
  const currentTeacherGroups = groups;

  const cdmxString = new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' });
  const cdmxDate = new Date(cdmxString);
  const todayStr = cdmxString.split(',')[0];

  const currentGroup = useMemo(() => {
    const cg = currentTeacherGroups.find(g => g.id === selectedGroupId) || currentTeacherGroups[0];
    if (!cg) return null;
    return {
      ...cg,
      students: cg.students.map(s => {
        const history = s.history || [];
        const todayRecord = history.find(h => h.date === todayStr);
        return { ...s, ...DIA_LIMPIO, ...todayRecord };
      })
    };
  }, [currentTeacherGroups, selectedGroupId, groups, todayStr]);
  
  const activeResult = currentTeacherGroups.length ? detectActiveGroupByTime(cdmxDate, null, currentTeacherGroups) : null;
  const day = cdmxDate.getDay();
  const currentMinutes = cdmxDate.getHours() * 60 + cdmxDate.getMinutes();

  let isClassInSession = false;
  const rules = currentGroup ? (currentGroup.scheduleRules || (currentGroup.scheduleRule ? [currentGroup.scheduleRule] : [])) : [];
  for (const rule of rules) {
    if (rule.days && rule.days.includes(day)) {
      const startMin = rule.startHour * 60 + rule.startMin;
      const endMin = rule.endHour * 60 + rule.endMin;
      // In session during class OR within 30 minutes after class
      if (currentMinutes >= startMin && currentMinutes <= (endMin + 30)) {
        isClassInSession = true;
        break;
      }
    }
  }

  // La clase del día queda registrada aunque nadie falte ni participe.
  const asigEnCurso = isClassInSession && currentGroup ? Number(String(currentGroup.id).replace('asig-', '')) : null;
  useEffect(() => {
    if (asigEnCurso) evaluacionApi.abrirSesion(asigEnCurso).catch(() => {});
  }, [asigEnCurso, todayStr]);

  const handleToggleAbsence = (studentId) => {
    const student = currentGroup.students.find(s => s.id === studentId);
    if (!student) return;
    const nextAttendance = student.attendance === 'absent' ? 'present' : 'absent';
    handleUpdateStudent(studentId, { attendance: nextAttendance });
  };

  const handleUpdateStudent = (studentId, updates, { silencioso = false } = {}) => {
    // Bitácora del alumno: cada cambio relevante queda como evento en su perfil.
    const previo = currentGroup?.students.find((s) => s.id === studentId);
    const asignacionId = Number(String(currentGroup?.id || '').replace('asig-', ''));
    registrarEventos(eventosDesdeCambios(updates, previo), { alumnoId: previo?.alumnoId, asignacionId });

    setGroups(prev => {
      const next = prev.map(g => {
        return {
          ...g,
          students: g.students.map(s => {
            if (s.id !== studentId) return s;
            
            const history = s.history || [];
            const todayIdx = history.findIndex(h => h.date === todayStr);
            
            const currentRecord = todayIdx >= 0 ? history[todayIdx] : { date: todayStr, ...DIA_LIMPIO };
            
            const updatedRecord = { ...currentRecord, ...updates };
            
            const nextHistory = [...history];
            if (todayIdx >= 0) {
              nextHistory[todayIdx] = updatedRecord;
            } else {
              nextHistory.push(updatedRecord);
            }

            return { 
              ...s, 
              ...updates, 
              history: nextHistory 
            };
          })
        };
      });
      saveGroups(next);
      return next;
    });
    if (!silencioso) showToast('✓ Pulso / Reacción guardada en la lista');
  };

  const handleOpenSOS = (student, action) => {
    setSelectedStudentForSOS(student);
    setSosAction(action);
  };

  const handleConfirmSOS = (student, action, comment) => {
    const motivo = [action?.label || action, comment].filter((x) => typeof x === 'string' && x.trim()).join(' · ');
    handleUpdateStudent(student.id, { sosReported: true, sosMotivo: motivo });
    setSelectedStudentForSOS(null);
    setSosAction(null);
    showToast(`🚨 Alerta enviada a Prefectura y Dirección por alumno #${student.listNumber}`);
  };

  const handleApprovePlan = (groupId) => {
    setAiPlans(prev => ({
      ...prev,
      [groupId]: { ...prev[groupId], status: 'approved' }
    }));
    showToast('✓ Planeación SEP aprobada y lista en la app');
  };

  const handleUpdateMonthlyPlans = (updater) => {
    setMonthlyPlans(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveMonthlyPlans(next);
      return next;
    });
  };

  const handleToggleVisibility = (cardId) => {
    setParentVisibility(prev => {
      const next = { ...prev, [cardId]: !prev[cardId] };
      showToast(next[cardId] ? `🟢 Tarjeta pública para Padres` : `⚫ Tarjeta oculta para Padres (Uso interno)`);
      return next;
    });
  };

  const handleSaveSocialNote = (studentId, note) => {
    handleUpdateStudent(studentId, { socialNote: note });
    showToast('💾 Expediente 360° guardado');
  };

  const sampleStudentForRoles = currentGroup?.students[0];
  const isMobileRole = activeRole === 'teacher' || activeRole === 'parent';

  const handleLogin = (user, { silencioso = false } = {}) => {
    setCurrentUser(user);
    setActiveRole(user.role);
    setIsAuthenticated(true);
    if (!silencioso) showToast(`¡Bienvenido, ${user.name}!`);
  };

  const handleLogout = () => {
    cerrarSesion();
    setIsAuthenticated(false);
    setCurrentUser(null);
    setActiveRole('teacher');
    setGroups([]);
    setSelectedGroupId(null);
    setVistaEvaluacion(VISTA_EVALUACION);
    setIsDataLoaded(false);
  };

  if (verificandoSesion) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  if (isDataLoaded && (errorCarga || groups.length === 0)) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ fontSize: 40 }}>{errorCarga ? '⚠️' : '📚'}</Text>
        <Text style={[styles.loadingText, { fontWeight: '700', color: '#0f172a', marginTop: 12 }]}>
          {errorCarga ? 'No se pudieron cargar tus clases' : `Hola, ${currentUser.name}`}
        </Text>
        <Text style={[styles.loadingText, { textAlign: 'center', maxWidth: 300 }]}>
          {errorCarga || 'Aún no tienes clases asignadas. Dirección debe asignarte materias y horario desde el admin.'}
        </Text>
        <TouchableOpacity onPress={handleLogout} style={{ marginTop: 24, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, backgroundColor: '#2563eb' }}>
          <Text style={{ color: '#fff', fontWeight: '600' }}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!isDataLoaded || !currentGroup) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Cargando datos seguros...</Text>
      </View>
    );
  }
  const mainContent = (
    <View style={[styles.appContainer, { backgroundColor: isLargeScreen ? activeThemeObj.colors.bgApp : activeThemeObj.colors.bgMobile }]}>
      {/* Toast Notification */}
      {toast && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      )}

      {cambioPendiente && cambioPendiente.id !== currentGroup.id && (
        <View style={[styles.cambioBanner, { backgroundColor: activeThemeObj.colors.bgMobile, borderColor: activeThemeObj.colors.primary }]}>
          <Text style={[styles.cambioTexto, { color: activeThemeObj.colors.textMain }]}>
            Ya empezó {cambioPendiente.nombre}. ¿Cambiar de clase?
          </Text>
          <View style={styles.cambioBotones}>
            <TouchableOpacity onPress={() => setCambioPendiente(null)} style={[styles.cambioBtn, { backgroundColor: activeThemeObj.colors.bgRow }]}>
              <Text style={{ color: activeThemeObj.colors.textMain, fontWeight: '600' }}>Quedarme</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setSelectedGroupId(cambioPendiente.id); setCambioPendiente(null); }}
              style={[styles.cambioBtn, { backgroundColor: activeThemeObj.colors.primary }]}
            >
              <Text style={{ color: '#fff', fontWeight: '600' }}>Cambiar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Header Bar */}
      <Navbar
        activeRole={activeRole}
        onRoleChange={(role) => {
          setActiveRole(role);
          showToast(`Vista cambiada: ${role === 'teacher' ? 'App Móvil Docente' : role === 'parent' ? 'App Móvil Padres' : role === 'director' ? 'Web Admin Dirección' : 'Web Admin Trabajo Social'}`);
        }}
        theme={isDark ? 'dark' : 'light'}
        onToggleTheme={handleToggleTheme}
        onLogout={handleLogout}
        currentUser={currentUser}
      />

      {activeRole === 'teacher' && avisoVisible && (
        <View style={[styles.avisoCierre, { backgroundColor: avisoVisible.dias < 0 ? activeThemeObj.colors.bgDanger : activeThemeObj.colors.bgWarn || '#fef3c7', borderColor: avisoVisible.dias < 0 ? activeThemeObj.colors.danger : activeThemeObj.colors.warn }]}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => {
            const primera = avisoVisible.pendientes[0];
            if (primera) setSelectedGroupId(`asig-${primera.asignacion_id}`);
            setVistaEvaluacion({ seccion: 'promedios', detalle: null });
            setActiveTab('evaluacion');
          }}>
            <Text style={[styles.avisoTexto, { color: activeThemeObj.colors.textMain }]}>⏰ {textoAviso(avisoVisible)}</Text>
            <Text style={[styles.avisoLink, { color: activeThemeObj.colors.primary }]}>Ir a Promedios →</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Ocultar aviso por hoy" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => { try { localStorage.setItem(claveAviso(avisoVisible), '1'); } catch { /* sin almacenamiento */ } setAvisosCierre((l) => [...l]); }}>
            <Icon name="x" size={16} color={activeThemeObj.colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}


      {/* Main View Area */}
      {isMobileRole ? (
        <View style={styles.mobileArea}>
          {activeRole === 'teacher' && (
            <View style={styles.screenWrapper}>
              {activeTab === 'pulse' && (
                <StudentGrid
                  groups={currentTeacherGroups}
                  selectedGroupId={currentGroup.id}
                  onSelectGroup={setSelectedGroupId}
                  group={currentGroup}
                  isClassInSession={isClassInSession}
                                    onStudentClick={(s) => setSelectedStudentForProfile(s)}
                  onToggleAbsence={handleToggleAbsence}
                  onRequestToggleAbsence={(s) => setStudentToConfirmAbsence(s)}
                  onParticipate={(id, n) => handleUpdateStudent(id, { participations: n }, { silencioso: true })}
                />
              )}

              {activeTab === 'schedule' && (
                <TeacherSchedule
                  groups={groups}
                  currentUser={currentUser}
                                                      onSelectGroup={(id) => {
                    setSelectedGroupId(id);
                    showToast(`Grupo activado: ${groups.find(g => g.id === id)?.name}`);
                  }}
                  onNavigateToList={() => setActiveTab('pulse')}
                />
              )}

              {activeTab === 'ai-plan' && (
                <AILessonPlanner
                  group={currentGroup}
                  monthlyPlans={monthlyPlans}
                  onUpdateMonthlyPlans={handleUpdateMonthlyPlans}
                  onNavigateToTab={setActiveTab}
                  onApprove={handleApprovePlan}
                />
              )}

              {activeTab === 'planeaciones' && (
                <LessonPlanViewer
                  group={currentGroup}
                  monthlyPlans={monthlyPlans}
                  onUpdateMonthlyPlans={handleUpdateMonthlyPlans}
                  onNavigateToWizard={() => setActiveTab('ai-plan')}
                  onApprove={handleApprovePlan}
                />
              )}

              {activeTab === 'evaluacion' && (
                <Evaluacion group={currentGroup} groups={currentTeacherGroups} onSelectGroup={setSelectedGroupId} showToast={showToast} vista={vistaEvaluacion} onVista={setVistaEvaluacion} />
              )}

              {activeTab === 'reports' && (
                <PeriodGrading
                  group={currentGroup}
                  onUpdateStudent={handleUpdateStudent}
                  showToast={showToast}
                />
              )}
            </View>
          )}

          {activeRole === 'parent' && (
            <ParentPortal
              student={sampleStudentForRoles}
              visibility={parentVisibility}
            />
          )}

          {/* Bottom Navigation Bar */}
          {activeRole === 'teacher' && (
            <View style={[styles.bottomNav, { backgroundColor: activeThemeObj.colors.bgRow, borderColor: activeThemeObj.colors.borderLight }]}>
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('pulse')}
              >
                <Icon name="list" size={18} color={activeTab === 'pulse' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted} />
                <Text numberOfLines={1} style={[styles.navText, { color: activeTab === 'pulse' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted }, activeTab === 'pulse' && styles.navTextActive]}>
                  Lista del Día
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('schedule')}
              >
                <Icon name="clock" size={18} color={activeTab === 'schedule' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted} />
                <Text numberOfLines={1} style={[styles.navText, { color: activeTab === 'schedule' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted }, activeTab === 'schedule' && styles.navTextActive]}>
                  Mi Horario
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('planeaciones')}
              >
                <Icon name="book" size={18} color={activeTab === 'planeaciones' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted} />
                <Text numberOfLines={1} style={[styles.navText, { color: activeTab === 'planeaciones' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted }, activeTab === 'planeaciones' && styles.navTextActive]}>
                  Planeaciones
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('ai-plan')}
              >
                <Icon name="bot" size={18} color={activeTab === 'ai-plan' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted} />
                <Text numberOfLines={1} style={[styles.navText, { color: activeTab === 'ai-plan' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted }, activeTab === 'ai-plan' && styles.navTextActive]}>
                  Plan IA
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setActiveTab('evaluacion')}
              >
                <Icon name="award" size={18} color={activeTab === 'evaluacion' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted} />
                <Text numberOfLines={1} style={[styles.navText, { color: activeTab === 'evaluacion' ? activeThemeObj.colors.primary : activeThemeObj.colors.textMuted }, activeTab === 'evaluacion' && styles.navTextActive]}>
                  Evaluación
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.adminArea}>
          {activeRole === 'director' && (
            <DirectorPrivacyTemplate
              student={sampleStudentForRoles}
              visibility={parentVisibility}
              onToggleVisibility={handleToggleVisibility}
            />
          )}

          {activeRole === 'social' && (
            <SocialWorkIntake
              student={sampleStudentForRoles}
              onSaveNote={handleSaveSocialNote}
            />
          )}
        </View>
      )}

      {/* Student Profile Modal */}
      {selectedStudentForProfile && (
        <StudentProfileModal
          student={selectedStudentForProfile}
          group={currentGroup}
          monthlyPlans={monthlyPlans}
          isClassInSession={isClassInSession}
          onClose={() => setSelectedStudentForProfile(null)}
          onUpdateStudent={handleUpdateStudent}
          onTriggerSOS={handleOpenSOS}
        />
      )}

      {/* SOS Alert Modal */}
      {selectedStudentForSOS && sosAction && (
        <SOSModal
          student={selectedStudentForSOS}
          action={sosAction}
          onClose={() => { setSelectedStudentForSOS(null); setSosAction(null); }}
          onConfirm={handleConfirmSOS}
        />
      )}

      {/* Confirmation Modal for Attendance */}
      {studentToConfirmAbsence && (
        <Modal transparent animationType="fade" visible={Boolean(studentToConfirmAbsence)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.confirmBox, { backgroundColor: activeThemeObj.colors.bgMobile, borderColor: activeThemeObj.colors.borderLight, borderWidth: 1 }]}>
              <View style={[
                styles.confirmIconBadge,
                { backgroundColor: studentToConfirmAbsence.attendance === 'absent' ? activeThemeObj.colors.bgOk : activeThemeObj.colors.bgDanger }
              ]}>
                <Icon
                  name={studentToConfirmAbsence.attendance === 'absent' ? 'check' : 'x'}
                  size={24}
                  color={studentToConfirmAbsence.attendance === 'absent' ? activeThemeObj.colors.ok : activeThemeObj.colors.danger}
                />
              </View>

              <Text style={[styles.confirmTitle, { color: activeThemeObj.colors.textMain }]}>¿Estás seguro?</Text>
              
              <Text style={[styles.confirmMessage, { color: activeThemeObj.colors.textMuted }]}>
                {studentToConfirmAbsence.attendance === 'absent'
                  ? `¿Deseas registrar que ${studentToConfirmAbsence.name} sí asistió a clase?`
                  : `¿Deseas marcar falta (inasistencia) a ${studentToConfirmAbsence.name}?`}
              </Text>

              <View style={styles.confirmButtonsRow}>
                <TouchableOpacity
                  onPress={() => setStudentToConfirmAbsence(null)}
                  style={[styles.cancelBtn, { backgroundColor: activeThemeObj.colors.bgRow, borderColor: activeThemeObj.colors.borderLight, borderWidth: 1 }]}
                >
                  <Text style={[styles.cancelBtnText, { color: activeThemeObj.colors.textMain }]}>Cancelar</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={() => {
                    handleToggleAbsence(studentToConfirmAbsence.id);
                    setStudentToConfirmAbsence(null);
                  }}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: studentToConfirmAbsence.attendance === 'absent' ? activeThemeObj.colors.ok : activeThemeObj.colors.danger }
                  ]}
                >
                  <Text style={styles.actionBtnText}>
                    {studentToConfirmAbsence.attendance === 'absent' ? 'Marcar Presente' : 'Marcar Falta'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );

  // Mismo árbol en ambos diseños, para que cambiar el tamaño no reinicie la pantalla.
  return (
    <View style={isLargeScreen ? styles.desktopFrameBackground : styles.llena}>
      <View style={isLargeScreen ? styles.phoneFrame : styles.llena}>
        {isLargeScreen && <View style={styles.notch} />}
        {mainContent}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  llena: { flex: 1, height: '100%' },
  avisoCierre: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 12, marginTop: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  avisoTexto: { fontSize: 13, fontWeight: '600' },
  avisoLink: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  cambioBanner: {
    position: 'absolute', top: 64, left: 12, right: 12, zIndex: 50,
    borderWidth: 1, borderRadius: 14, padding: 12,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  cambioTexto: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  cambioBotones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cambioBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  appContainer: {
    flex: 1,
    height: '100%',
    backgroundColor: '#f1f5f9',
    overflow: 'hidden',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  toastContainer: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 9999,
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  mobileArea: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
  },
  screenWrapper: {
    flex: 1,
    minHeight: 0,
  },
  adminArea: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 20,
  },
  bottomNav: {
    position: 'absolute',
    bottom: 10,
    left: 16,
    right: 16,
    height: 60,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderRadius: 32,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 16,
    elevation: 12,
    borderWidth: 1,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  navText: {
    fontSize: 9.5,
    letterSpacing: -0.2,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
    textAlign: 'center',
  },
  navTextActive: {
    color: '#2563eb',
    fontWeight: '700',
  },
  desktopFrameBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingVertical: 20,
  },
  phoneFrame: {
    width: 410,
    height: 840,
    borderRadius: 40,
    borderWidth: 8,
    borderColor: '#1e293b',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    elevation: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  notch: {
    width: 120,
    height: 20,
    backgroundColor: '#1e293b',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    alignSelf: 'center',
    zIndex: 100,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmBox: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    elevation: 10,
  },
  confirmIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  confirmMessage: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  confirmButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});

export default function App() {
  return (
    <ThemeProvider>
      <OfflineProvider>
        <AppContent />
      </OfflineProvider>
    </ThemeProvider>
  );
}


