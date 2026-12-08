import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword } from 'firebase/auth';
import { auth } from '../firebase';
import Alert from './Alert';
import { EyeIcon, EyeOffIcon, LockIcon, SendIcon } from './Icons';

const MIN_LENGTH = 6;
const EMPTY = { current: '', next: '', confirm: '' };

const authError = (error) => {
  switch (error?.code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Your current password is incorrect.';
    case 'auth/weak-password':
      return `Choose a stronger password (at least ${MIN_LENGTH} characters).`;
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out, sign in again and retry.';
    case 'auth/network-request-failed':
      return 'Network connection lost. Please check your internet and try again.';
    case 'auth/user-not-found':
      return 'No account was found for this email address.';
    default:
      return 'Something went wrong. Please try again.';
  }
};

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          minLength={autoComplete === 'new-password' ? MIN_LENGTH : undefined}
          required
        />
        <button
          type="button"
          className="password-toggle"
          onClick={onToggle}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {visible ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
        </button>
      </div>
    </div>
  );
}

/**
 * "Security & Password / Badili Neno la Siri" (My Profile).
 * Changing the password re-authenticates with the current password first
 * (EmailAuthProvider.credential + reauthenticateWithCredential), then calls
 * updatePassword. A reset email is offered as a fallback for a forgotten password.
 */
export default function PasswordSettings() {
  const [form, setForm] = useState(EMPTY);
  const [visible, setVisible] = useState({ current: false, next: false, confirm: false });
  const [busy, setBusy] = useState(''); // '' | 'update' | 'reset'
  const [message, setMessage] = useState({ type: '', text: '' });

  const user = auth.currentUser;
  const email = user?.email || '';

  const set = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (message.text) setMessage({ type: '', text: '' });
  };
  const toggle = (key) => () => setVisible((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (busy || !user || !email) return;

    if (form.next.length < MIN_LENGTH) {
      setMessage({ type: 'error', text: `Your new password must have at least ${MIN_LENGTH} characters.` });
      return;
    }
    if (form.next !== form.confirm) {
      setMessage({ type: 'error', text: 'The new passwords do not match.' });
      return;
    }
    if (form.next === form.current) {
      setMessage({ type: 'error', text: 'Choose a new password that is different from the current one.' });
      return;
    }

    setBusy('update');
    setMessage({ type: 'info', text: 'Updating your password…' });
    try {
      const credential = EmailAuthProvider.credential(email, form.current);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, form.next);
      setForm(EMPTY);
      setVisible({ current: false, next: false, confirm: false });
      setMessage({ type: 'success', text: 'Password updated. Use your new password next time you sign in.' });
    } catch (error) {
      console.error('Password update error:', error);
      setMessage({ type: 'error', text: authError(error) });
    } finally {
      setBusy('');
    }
  };

  const handleReset = async () => {
    if (busy || !email) return;
    setBusy('reset');
    setMessage({ type: 'info', text: 'Sending the reset email…' });
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage({ type: 'success', text: `A password reset link was sent to ${email}. Check your inbox (and spam folder).` });
    } catch (error) {
      console.error('Password reset error:', error);
      setMessage({ type: 'error', text: authError(error) });
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="panel security-panel" aria-labelledby="security-title">
      <div className="panel-head">
        <h3 id="security-title">
          <LockIcon width={18} height={18} />
          Security &amp; Password
        </h3>
        <span className="security-sw" lang="sw">
          Badili Neno la Siri
        </span>
      </div>

      {message.text && <Alert type={message.type}>{message.text}</Alert>}

      <form className="security-form" onSubmit={handleUpdate}>
        {/* Hidden username helps password managers update the right entry. */}
        <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
        <PasswordField
          id="pw-current"
          label="Current Password"
          value={form.current}
          onChange={set('current')}
          visible={visible.current}
          onToggle={toggle('current')}
          autoComplete="current-password"
        />
        <div className="profile-grid-2">
          <PasswordField
            id="pw-new"
            label="New Password"
            value={form.next}
            onChange={set('next')}
            visible={visible.next}
            onToggle={toggle('next')}
            autoComplete="new-password"
          />
          <PasswordField
            id="pw-confirm"
            label="Confirm New Password"
            value={form.confirm}
            onChange={set('confirm')}
            visible={visible.confirm}
            onToggle={toggle('confirm')}
            autoComplete="new-password"
          />
        </div>
        <p className="security-hint">At least {MIN_LENGTH} characters. You stay signed in on this device.</p>

        <div className="form-actions security-actions">
          <button type="button" className="btn btn-outline" onClick={handleReset} disabled={Boolean(busy) || !email}>
            {busy === 'reset' ? <span className="spinner" /> : <SendIcon width={16} height={16} />}
            <span>Send Password Reset Email</span>
          </button>
          <button type="submit" className="btn btn-primary" disabled={Boolean(busy) || !form.current || !form.next}>
            {busy === 'update' && <span className="spinner spinner-light" />}
            <span>{busy === 'update' ? 'Updating…' : 'Update Password'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
