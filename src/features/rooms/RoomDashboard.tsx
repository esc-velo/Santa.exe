import { useEffect, useState } from 'react';
import { Countdown, GiftParcel } from '../../design/Drawn';
import { defaultDesign } from '../../design/giftDesign';
import { matchingApi } from '../matching/matchingApi';
import {
  computeWishlistReadiness,
  evaluateDrawEligibility,
  formatRoomBudget,
  resolveKeepsakeOpen,
} from '../matching/matchingHelpers';
import { roomsApi, type RoomStatus } from './roomsApi';
import { RoomLobby } from './RoomsPage';

type Api = ReturnType<typeof matchingApi>;
const describe = (error: unknown) => error instanceof Error ? error.message : 'Unable to reach the room.';

export function RoomDashboard({
  roomId,
  api,
  signedInAs,
  onSignOut,
  onCompose,
  onReveal,
  onHome,
}: {
  roomId: string;
  api: Api;
  signedInAs: string;
  onSignOut: () => void;
  onCompose: () => void;
  onReveal: () => void;
  onHome: () => void;
}) {
  const [room, setRoom] = useState<RoomStatus | null>(null);
  const [match, setMatch] = useState<StatusMatch | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(true);
  const [drop, setDrop] = useState('');
  const [revision, setRevision] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [serverOffset, setServerOffset] = useState(0);

  useEffect(() => {
    let current = true;
    setBusy(true);
    async function load() {
      const status = await roomsApi.status(roomId);
      const drawn = status.room.phase === 'DRAWN' || status.room.phase === 'REVEALED' ? await api.mine().catch(() => null) : null;
      if (!current) return;
      setRoom(status);
      setMatch(drawn);
      setServerOffset(status.serverTime ? new Date(status.serverTime).getTime() - Date.now() : 0);
      setError('');
    }
    void load().catch(e => { if (current) setError(describe(e)); }).finally(() => { if (current) setBusy(false); });
    return () => { current = false; };
  }, [api, roomId, revision]);

  useEffect(() => {
    if (!room) return;
    const tick = () => setRemaining(Math.max(0, new Date(room.room.revealAt).getTime() - (Date.now() + serverOffset)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [room, serverOffset]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setNotice(''); setError('');
    try { await action(); setRevision(n => n + 1); }
    catch (e) { setError(describe(e)); }
    finally { setBusy(false); }
  }

  if (!room && !error) return <div className="sx room"><p>Opening your room…</p></div>;
  if (!room) return <div className="sx room"><p role="alert" className="alert">{error}</p><button className="btn secondary" onClick={() => setRevision(n => n + 1)}>Try again</button></div>;

  const host = room.room.hostId === room.me.userId;
  const readiness = computeWishlistReadiness(room.members, room.me.userId, room.room.hostId);
  const drawEligibility = evaluateDrawEligibility(readiness);
  const budgetInfo = formatRoomBudget(room.room.budget);
  const eligible = room.members.filter(m => m.status === 'ACTIVE' && m.userId !== room.me.userId);
  const target = eligible.find(m => m.userId === drop);
  const revealed = room.room.phase === 'REVEALED' || remaining <= 0 && room.room.phase !== 'LOBBY';
  const wrap = defaultDesign().wrap;

  return (
    <div className="sx room">
      <header className="bar" style={{ padding: '0 0 18px' }}>
        <button type="button" className="brand" onClick={onHome}><i className="wax">s</i>santa.exe</button>
        <button type="button" className="btn secondary sm" disabled={busy} onClick={() => setRevision(n => n + 1)}>Refresh room</button>
      </header>
      <div className="room-top">
        <div>
          <h1 className="d">{room.room.roomName}</h1>
          <p>{revealed ? 'Opened together on ' : 'We open everything on '}{new Date(room.room.revealAt).toLocaleString()}</p>
          <p className="fine">{budgetInfo.kind === 'digital-only' ? budgetInfo.message : budgetInfo.kind === 'physical' ? `Budget ${budgetInfo.formatted}` : ''}</p>
        </div>
        {!revealed && <Countdown remaining={remaining} />}
      </div>

      <RoomLobby roomId={roomId} embedded onChanged={() => setRevision(n => n + 1)} />

      <div className="room-in">
        <div>
          {room.room.phase === 'LOBBY' && host && (
            <section className="ask">
              <h2 className="d">{drawEligibility.allowed ? 'Everyone is ready' : 'Waiting for wishlists'}</h2>
              <p>{drawEligibility.allowed ? 'Drawing names closes the invite and locks the lists.' : drawEligibility.reason}</p>
              <button type="button" className="btn primary" disabled={busy || !drawEligibility.allowed} onClick={() => {
                if (drawEligibility.allowed && window.confirm(drawEligibility.confirmationMessage)) {
                  void run(async () => { await api.draw(); });
                }
              }}>{busy ? 'Drawing names…' : 'Draw names'}</button>
            </section>
          )}
          {room.room.phase === 'LOBBY' && !host && <section className="ask"><h2 className="d">Waiting for the draw</h2><p>Once everyone is ready, your host can draw names. Your match will show up here.</p></section>}

          {(room.room.phase === 'DRAWN' || room.room.phase === 'REVEALED') && match && (
            <section className="ask match">
              <div className="obj"><GiftParcel wrap={wrap} /></div>
              <div>
                <h2 className="d">{match.reassigned ? 'Your match has changed' : `You have ${match.recipientName}`}</h2>
                <p>{match.reassigned ? `Someone had to leave, so you now have ${match.recipientName}.` : 'Keep it to yourself. Make them a card, wrap it, and it will wait here until everyone opens.'}</p>
                {match.recipientWishlist && <p>{Array.isArray(match.recipientWishlist) ? match.recipientWishlist.join(', ') : match.recipientWishlist}</p>}
                <div className="row">
                  <button type="button" className="btn primary" disabled={busy} onClick={() => {
                    void run(async () => {
                      const latest = await api.mine();
                      const decision = resolveKeepsakeOpen(match.assignmentId, latest);
                      if (decision.action === 'reassigned') { setMatch(decision.assignment); setNotice(decision.notice); }
                      else onCompose();
                    });
                  }}>Gift Composer</button>
                </div>
              </div>
            </section>
          )}

          {revealed && (
            <section className="mine">
              <div className="obj"><GiftParcel wrap={wrap} /></div>
              <div>
                <h2 className="d">It&apos;s time. Open yours</h2>
                <p>Your letter stays on the server until this room&apos;s reveal time. The countdown above follows that time.</p>
                <button type="button" className="btn primary" onClick={onReveal}>Open your gift</button>
              </div>
            </section>
          )}

          {host && room.room.phase === 'DRAWN' && (
            <section className="ask">
              <h2 className="d">Someone dropped out?</h2>
              <label className="field">Participant leaving
                <select aria-label="Participant leaving" disabled={busy} value={drop} onChange={e => setDrop(e.target.value)}>
                  <option value="">Choose a participant</option>
                  {eligible.map(m => <option key={m.userId} value={m.userId}>{m.displayName}</option>)}
                </select>
              </label>
              <button type="button" className="btn secondary" disabled={busy || !target || eligible.length < 2} onClick={() => {
                if (target && window.confirm('Remove ' + target.displayName + ' and repair assignments?')) {
                  void run(async () => {
                    const result = await api.repair(target.userId, room.room.version);
                    setNotice('Assignments preserved: ' + result.preservedCount + '. Changed: ' + result.changedCount + '.');
                  });
                }
              }}>Repair assignments</button>
            </section>
          )}
          {error && <p role="alert" className="alert">{error}</p>}
          {notice && <p role="status" className="fine">{notice}</p>}
        </div>
        <section className="note">
          <h2 className="d">My Match</h2>
          <p>{match ? `${match.recipientName} is yours to write to.` : room.room.phase === 'LOBBY' ? 'Your match appears after names are drawn.' : 'Your match is loading.'}</p>
          {room.room.phase !== 'LOBBY' && <button type="button" className="btn secondary" onClick={onReveal}>Christmas Reveal</button>}
        </section>
      </div>
      <footer className="room-foot">
        <span>santa.exe, signed in as {signedInAs}</span>
        <button type="button" className="link" onClick={onSignOut}>Sign out</button>
      </footer>
    </div>
  );
}

interface StatusMatch {
  assignmentId: string;
  recipientName: string;
  recipientWishlist: string | readonly string[] | null;
  reassigned: boolean;
}
