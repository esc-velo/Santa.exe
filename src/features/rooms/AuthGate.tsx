import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Brand } from '../../design/Drawn';
import { confirmSignUp, currentUser, resendConfirmation, signIn, signOut, signUp, type SignedInUser } from './auth';

const describe = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

function SignInScreen({ onSuccess, onBack }: { onSuccess: (user: SignedInUser) => void; onBack?: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup' | 'verify'>('login');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState(''), [code, setCode] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'signup') {
        if (!name.trim()) throw new Error('Please enter a display name.');
        await signUp(email, password, name); setMode('verify'); setNotice('Check your email for a verification code.');
      }
      else if (mode === 'verify') { await confirmSignUp(email, code); setMode('login'); setNotice('Email verified! Sign in to continue.'); }
      else onSuccess(await signIn(email, password));
    } catch (e) { setError(describe(e)); } finally { setBusy(false); }
  }
  async function resend() { setBusy(true); setError(''); try { if (!email.trim()) throw new Error('Enter your email first.'); await resendConfirmation(email); setNotice('A new verification code has been sent.'); } catch (e) { setError(describe(e)); } finally { setBusy(false); } }
  return (
    <div className="sx desk">
      <Brand onClick={onBack} />
      <section className="sheet slim">
        <h1 className="d">{mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Pull up a chair' : 'Check your email'}</h1>
        <p className="sub">{mode === 'verify' ? 'Enter the verification code sent to your email.' : 'Log in and we will take you back to where you were.'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && <label className="field">Display name<input required maxLength={60} value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>}
          <label className="field">Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
          {mode !== 'verify' ? <label className="field">Password<input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>
            : <label className="field">Verification code<input required value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" /></label>}
          {mode === 'signup' && <p className="fine">Use at least 8 characters, including uppercase, lowercase, a number and a symbol.</p>}
          {error && <p role="alert" className="alert">{error}</p>}
          {notice && <p role="status" className="fine">{notice}</p>}
          <button className="btn primary wide" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Verify email'}</button>
        </form>
        {mode === 'verify' && <button type="button" onClick={() => void resend()} disabled={busy} className="link">Resend code</button>}
        <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setNotice(''); }} className="link">{mode === 'login' ? 'New here? Create an account' : 'Back to sign in'}</button>
        {mode === 'login' && <button type="button" onClick={() => { setMode('verify'); setError(''); setNotice('Enter your email and the code you received.'); }} className="link">Already have a verification code?</button>}
      </section>
    </div>
  );
}

export function AuthGate({ children, guest, startOnAuth = false }: { children: (user: SignedInUser, signOutAndReset: () => void) => ReactNode; guest?: (openAuth: () => void) => ReactNode; startOnAuth?: boolean }) {
  const [user, setUser] = useState<SignedInUser | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [authOpen, setAuthOpen] = useState(startOnAuth);
  useEffect(() => { let active = true; currentUser().then(value => { if (active) setUser(value); }).catch(e => { if (active) setError(describe(e)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  if (loading) return <p className="sx" style={{ padding: 32, textAlign: 'center' }}>Checking your account…</p>;
  if (error) return <p role="alert" className="sx" style={{ padding: 32, textAlign: 'center', color: '#8a2a32' }}>{error}</p>;
  if (!user && guest && !authOpen) return <>{guest(() => setAuthOpen(true))}</>;
  if (!user) return <SignInScreen onSuccess={setUser} onBack={guest ? () => setAuthOpen(false) : undefined} />;
  return <>{children(user, () => { signOut(); setUser(null); setAuthOpen(false); })}</>;
}
