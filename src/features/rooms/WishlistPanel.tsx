import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { getSessionToken } from '../composer/composerApi';
import { createWishlistApi, WishlistError, type WishlistStatus } from './wishlistApi';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please retry.';
function toLines(value: WishlistStatus['me']['wishlist']): string {
  return Array.isArray(value) ? value.join('\n') : typeof value === 'string' ? value : '';
}

/** A personal wishlist editor shared by all members, including the host. */
export function WishlistPanel({ roomId, onSaved }: { roomId: string; onSaved?: () => void }) {
  const api = useMemo(() => createWishlistApi(import.meta.env.VITE_API_BASE_URL ?? '', roomId, getSessionToken), [roomId]);
  const [status, setStatus] = useState<WishlistStatus | null>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (setEditor: boolean) => {
    const next = await api.status();
    setStatus(next);
    if (setEditor) setText(toLines(next.me.wishlist));
  }, [api]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    api.status().then(next => { if (active) { setStatus(next); setText(toLines(next.me.wishlist)); } })
      .catch(err => { if (active) setError(errorText(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const items = text.split('\n').map(line => line.trim()).filter(Boolean);
    if (items.length > 20 || items.some(item => item.length > 200)) {
      setError('Please enter up to 20 items, each no longer than 200 characters.'); return;
    }
    setSaving(true); setError(''); setMessage('');
    try {
      await api.save(items);
      setText(items.join('\n'));
      setMessage(items.length ? 'Wishlist saved! You’re ready for the draw.' : 'Wishlist cleared. Add at least one item to be ready.');
      onSaved?.();
      try { await load(false); } catch { setMessage('Wishlist saved. Refresh the room to see everyone’s latest status.'); }
    } catch (err) {
      setError(errorText(err));
      if (err instanceof WishlistError && err.status === 409) {
        await load(false).catch(() => undefined);
      }
    }
    finally { setSaving(false); }
  }

  const editable = status?.room.phase === 'LOBBY';
  return (
    <section className="note" aria-labelledby="wishlist-title">
      <h2 id="wishlist-title" className="d">Your wishlist</h2>
      <p>Add at least one wish before the draw. Your wishes are private.</p>
      {loading && <p role="status">Loading wishlist…</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      {message && <p role="status" className="fine">{message}</p>}
      {status && <>
        <form onSubmit={save}>
          <label className="field" htmlFor="my-wishlist">One wish per line</label>
          <textarea id="my-wishlist" value={text} onChange={e => setText(e.target.value)} rows={4}
            disabled={!editable || saving} style={{ width: '100%', marginTop: 6, minHeight: 120, padding: 12, border: '1px solid #b9a486', borderRadius: 6, background: '#fffdf8' }}
            placeholder={'A handwritten note\nChocolate'} />
          {editable ? <button type="submit" disabled={saving} className="btn primary" style={{ marginTop: 12 }}>{saving ? 'Saving…' : 'Save wishlist'}</button>
            : <p className="fine">The draw has started, so wishlists are now read-only.</p>}
        </form>
        <div style={{ marginTop: 18 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h3>Wishlist status</h3>
            <button type="button" disabled={saving} onClick={() => { setError(''); void load(false).catch(err => setError(errorText(err))); }} className="link">Refresh</button></div>
          <ul style={{ padding: 0, listStyle: 'none' }}>{status.members.filter(member => member.status === 'ACTIVE').map(member => <li key={member.userId} className="row" style={{ justifyContent: 'space-between' }}><span>{member.displayName}{member.userId === status.me.userId ? ' (you)' : ''}</span><span>{member.wishlistReady ? 'Ready ✓' : 'Not ready yet'}</span></li>)}</ul>
        </div>
      </>}
    </section>
  );
}
