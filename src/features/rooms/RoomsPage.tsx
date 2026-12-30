import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Brand, PaperFill } from '../../design/Drawn';
import type { SignedInUser } from './auth';
import { roomsApi, type RoomStatus } from './roomsApi';
import { WishlistPanel } from './WishlistPanel';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
const words = (s: string) => s.split('\n').map(item => item.trim()).filter(Boolean);
function showRoom(roomId: string) { window.location.assign(`/?roomId=${encodeURIComponent(roomId)}`); }
function rememberRoom(userId: string, roomId: string) {
  try { localStorage.setItem(`memory-exchange:last-room:${userId}`, roomId); } catch { /* The invite link still works if storage is unavailable. */ }
}
function lastRoom(userId: string): string {
  try { return localStorage.getItem(`memory-exchange:last-room:${userId}`) ?? ''; } catch { return ''; }
}

export function CreateRoomPage({ user, onEnterRoom = showRoom, onBack }: { user: SignedInUser; onEnterRoom?: (roomId: string) => void; onBack?: () => void }) {
  const [roomName, setRoomName] = useState(''), [displayName, setDisplayName] = useState(user.displayName), [budget, setBudget] = useState('0');
  const [revealAt, setRevealAt] = useState(''), [inviteExpiresAt, setInviteExpiresAt] = useState(''), [wish, setWish] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (!roomName.trim() || !displayName.trim()) throw new Error('Please enter a room name and display name.');
      const reveal = new Date(revealAt), expiry = new Date(inviteExpiresAt), wishes = words(wish);
      if (!Number.isFinite(reveal.getTime()) || !Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now() || reveal.getTime() <= Date.now() || expiry > reveal) throw new Error('Choose future dates. The invite must expire by the reveal.');
      if (wishes.length > 20 || wishes.some(item => item.length > 200)) throw new Error('Use at most 20 wishlist items of up to 200 characters each.');
      const result = await roomsApi.create({ roomName: roomName.trim(), displayName: displayName.trim(), budget: Number(budget), revealAt: reveal.toISOString(), inviteExpiresAt: expiry.toISOString(), wishlist: wishes });
      rememberRoom(user.userId, result.roomId);
      onEnterRoom(result.roomId);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }
  const revealDate = revealAt ? new Date(revealAt) : null;
  return (
    <div className="sx desk">
      <Brand onClick={onBack} />
      <div className="make">
        <form className="sheet" onSubmit={submit}>
          <h1 className="d">Start a room</h1>
          <p className="sub">You host it. Everyone else joins with your link.</p>
          {lastRoom(user.userId) && <button type="button" className="btn secondary" onClick={() => onEnterRoom(lastRoom(user.userId))}>Open your last room</button>}
          <div className="two">
            <label className="field">Room name<input required maxLength={80} value={roomName} onChange={e => setRoomName(e.target.value)} placeholder="Christmas with friends" /></label>
            <label className="field">Your display name<input required maxLength={60} value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>
          </div>
          <label className="field">Budget in ₹ (0 for digital gifts)<input type="number" min="0" max="10000000" step="1" required value={budget} onChange={e => setBudget(e.target.value)} /><small>Enter 0 if you are only exchanging letters.</small></label>
          <fieldset className="reveal-set">
            <legend>Reveal date and time</legend>
            <label className="field">Reveal date and time<input type="datetime-local" required value={revealAt} onChange={e => setRevealAt(e.target.value)} /></label>
            <small>This is the reveal time for the whole room. Every gift stays shut until then. Times are entered in your local time zone.</small>
          </fieldset>
          <label className="field">Invite expires at<input type="datetime-local" required value={inviteExpiresAt} onChange={e => setInviteExpiresAt(e.target.value)} /></label>
          <label className="field">Your wishlist (optional for now; one wish per line)<textarea rows={3} value={wish} onChange={e => setWish(e.target.value)} placeholder="A handwritten note" /></label>
          {error && <p role="alert" className="alert">{error}</p>}
          <button className="btn primary wide" disabled={busy}>{busy ? 'Creating…' : 'Create room'}</button>
        </form>
        <aside className="invite">
          <div className="cover-in"><PaperFill id="stars" /></div>
          <div className="card-in">
            <p>You are invited to</p>
            <h2 className="d">{roomName || 'Your room'}</h2>
            <p>We open everything together on<br /><b>{revealDate && Number.isFinite(revealDate.getTime()) ? revealDate.toLocaleString() : 'a date you choose'}</b></p>
            <p>{budget === '0' ? 'Letters only, no shopping' : `Around ₹${budget} each`}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function JoinRoomPage({ user, code, onEnterRoom = showRoom }: { user: SignedInUser; code: string; onEnterRoom?: (roomId: string) => void }) {
  const [displayName, setDisplayName] = useState(user.displayName), [wish, setWish] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try { const wishes = words(wish); if (!displayName.trim() || !code) throw new Error('This invitation or display name is missing.');
      if (wishes.length > 20 || wishes.some(item => item.length > 200)) throw new Error('Use at most 20 wishlist items of up to 200 characters each.');
      const result = await roomsApi.join({ code, displayName: displayName.trim(), wishlist: wishes }); rememberRoom(user.userId, result.roomId); onEnterRoom(result.roomId);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }
  return (
    <div className="sx desk">
      <Brand />
      <form className="sheet slim" onSubmit={submit}>
        <h1 className="d">Come on in</h1>
        <p className="sub">Your invite link filled in the code.</p>
        <label className="field">Your display name<input required maxLength={60} value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>
        <label className="field">Wishlist (optional for now; one wish per line)<textarea rows={4} value={wish} onChange={e => setWish(e.target.value)} placeholder={'Chocolate\nA handwritten note'} /></label>
        {error && <p role="alert" className="alert">{error}</p>}
        <button disabled={busy || !code} className="btn primary wide">{busy ? 'Joining…' : 'Join room'}</button>
        {!code && <p role="alert" className="alert">This link is missing its invitation code.</p>}
      </form>
    </div>
  );
}

const HANG = ['holly', 'stripe', 'evergreen', 'gingham', 'stars', 'kraft'];

export function RoomLobby({ roomId, embedded = false, onChanged }: { roomId: string; embedded?: boolean; onChanged?: () => void }) {
  const [data, setData] = useState<RoomStatus | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => setData(await roomsApi.status(roomId)), [roomId]);
  useEffect(() => { let current = true; roomsApi.status(roomId).then(status => { if (current) { setData(status); rememberRoom(status.me.userId, roomId); } }).catch(e => { if (current) setError(errorText(e)); }); return () => { current = false; }; }, [roomId]);
  async function remove(memberId: string, name: string) {
    if (!window.confirm(`Remove ${name} from the room?`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await roomsApi.remove(roomId, memberId); await load(); onChanged?.(); setNotice('Member removed.'); }
    catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  if (!data) return <section className={embedded ? '' : 'sx desk'}>{error ? <p role="alert" className="alert">{error}</p> : <p>Loading your room…</p>}</section>;
  const { room, me } = data; const host = room.hostId === me.userId;
  const invite = room.inviteCode ? `${window.location.origin}/join?code=${encodeURIComponent(room.inviteCode)}` : '';
  const members = data.members.filter(m => m.status === 'ACTIVE');
  const body = (
    <>
      {!embedded && (
        <div className="room-top">
          <div>
            <h1 className="d">{room.roomName}</h1>
            <p>₹{room.budget} budget · Reveal {new Date(room.revealAt).toLocaleString()}</p>
          </div>
          <button type="button" className="btn secondary sm" disabled={busy} onClick={() => { setError(''); void load().catch(e => setError(errorText(e))); }}>Refresh room</button>
        </div>
      )}
      <section className="garland" aria-label="People in this room">
        <svg className="rope" viewBox="0 0 1100 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8Q550 104 1100 8" stroke="#6b1c27" strokeWidth="7" fill="none" /><path d="M0 7Q550 103 1100 7" stroke="#c4636b" strokeWidth="1.5" fill="none" /></svg>
        <ul>
          {members.map((m, i) => (
            <li key={m.userId} style={{ ['--drop' as string]: `${[8, 27, 34, 27, 8, 18][i % 6]}px`, ['--tilt' as string]: `${[-3, 2, -1, 3, -2, 1][i % 6]}deg` }}>
              <div className="ptag">
                <i><PaperFill id={HANG[i % HANG.length]} /></i>
                <b>{m.displayName}{m.userId === me.userId ? ' (you)' : ''}</b>
                <span className={m.wishlistReady ? '' : 'wait'}>{m.userId === room.hostId ? 'Host · ' : ''}{room.phase === 'LOBBY' ? (m.wishlistReady ? 'Wishlist ready' : 'Writing a wishlist') : 'In the room'}</span>
                {host && m.userId !== me.userId && room.phase === 'LOBBY' && <button type="button" disabled={busy} onClick={() => void remove(m.userId, m.displayName)}>Remove</button>}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="room-in">
        <div>
          {invite && (
            <section className="ask">
              <h2 className="d">Invite your friends</h2>
              <p>Invite expires {new Date(room.inviteExpiresAt).toLocaleString()}</p>
              <div className="copyline">
                <input aria-label="Invitation link" readOnly value={invite} onFocus={e => e.currentTarget.select()} style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent' }} />
                <button type="button" className="btn primary sm" onClick={() => { void navigator.clipboard.writeText(invite).then(() => setNotice('Link copied!')).catch(() => setError('Copy the invite link from the box.')); }}>Copy</button>
              </div>
            </section>
          )}
          {host && room.phase === 'LOBBY' && <p className="fine">When everyone is ready, draw names from this room.</p>}
          {host && room.phase === 'DRAWN' && <p className="fine">If someone leaves after the draw, use the repair flow below.</p>}
          {error && <p role="alert" className="alert">{error}</p>}
          {notice && <p role="status" className="fine">{notice}</p>}
        </div>
        <WishlistPanel roomId={roomId} onSaved={() => { void load().catch(() => undefined); onChanged?.(); }} />
      </div>
    </>
  );
  if (embedded) return <div>{body}</div>;
  return <div className="sx room">{body}</div>;
}
