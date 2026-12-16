import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  User,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, KeyRound, Mail, X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: User, isNewAccount: boolean) => Promise<void>;
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'Este correo ya tiene una cuenta registrada. Cambia a "Iniciar Sesión".';
    }
    if (code === 'auth/weak-password') {
      return 'La clave debe tener al menos 6 caracteres.';
    }
    if (code === 'auth/invalid-email') {
      return 'Ingresa un correo electrónico válido.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Correo o clave incorrecta. Verifica tus credenciales.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'El acceso con correo y clave debe habilitarse en Firebase Console (Authentication > Sign-in method > Email/Password), o puedes entrar de inmediato con Google.';
    }
    return 'No se pudo completar la autenticación. Intenta de nuevo o usa Google.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y clave.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Ingresa tu nombre completo o nombre de empresa.');
        return;
      }
      if (password.length < 6) {
        setError('La clave debe tener mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Las claves no coinciden.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await updateProfile(cred.user, { displayName: fullName.trim() });
        try {
          await sendEmailVerification(cred.user);
          setInfo(
            'Cuenta creada. Enviamos un enlace de verificación a tu correo para activar el guardado protegido en la nube.',
          );
        } catch {
          setInfo('Cuenta creada correctamente.');
        }
        await onAuthenticated(cred.user, true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await onAuthenticated(cred.user, false);
        onClose();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await onAuthenticated(cred.user, false);
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 id="auth-modal-title" className="text-base font-semibold text-slate-900">
              Cuenta y Protección de Historial
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de acceso"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Crear Usuario y Clave
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar Sesión
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 p-3 text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p>{info}</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 font-semibold underline cursor-pointer"
                >
                  Continuar al sistema
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nombre Completo o Razón Social
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Juan Pérez / Mi Empresa SRL"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Correo Electrónico (Usuario)
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@tuempresa.do"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Clave de Acceso
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-password-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Confirmar Clave
                </label>
                <input
                  id="auth-password-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu clave"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading
                ? 'Procesando...'
                : mode === 'register'
                  ? 'Crear usuario y proteger datos'
                  : 'Entrar a mi historial'}
            </button>
          </form>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-500">o acceso rápido</span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Continuar con Google (Verificación inmediata)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
