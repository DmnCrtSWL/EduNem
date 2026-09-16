import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  handleReset = () => {
    localStorage.clear();
    sessionStorage.clear();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function(registrations) {
        for(let registration of registrations) {
          registration.unregister();
        }
      });
    }
    window.location.reload(true);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 20, fontFamily: 'system-ui', textAlign: 'center', marginTop: 50 }}>
          <h2 style={{ color: '#dc2626' }}>¡Ups! La aplicación encontró un error.</h2>
          <p style={{ color: '#64748b', marginBottom: 8 }}>Es posible que tengas una versión antigua guardada en tu teléfono.</p>
          <p style={{ color: '#94a3b8', fontSize: 12, marginBottom: 20, fontFamily: 'monospace', background: '#f1f5f9', padding: 8, borderRadius: 6 }}>{this.state.error?.message}</p>
          <button 
            onClick={this.handleReset}
            style={{ padding: '12px 24px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 'bold' }}
          >
            Reparar y Actualizar App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
