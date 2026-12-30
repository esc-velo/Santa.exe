import { useMemo, useState } from 'react';
import { ComposerPage } from './features/composer/ComposerPage';
import { getSessionToken, setAuthTokenProvider, USE_MOCK } from './features/composer/composerApi';
import { matchingApi } from './features/matching/matchingApi';
import { MatchingPage } from './features/matching/MatchingPage';
import { RevealRoom } from './features/reveal/RevealRoom';
import { getCognitoJwt } from './features/rooms/auth';
import { AuthGate } from './features/rooms/AuthGate';
import { JoinCodePage, LandingPage } from './features/rooms/LandingPage';
import { CreateRoomPage, JoinRoomPage } from './features/rooms/RoomsPage';
import { RoomDashboard } from './features/rooms/RoomDashboard';

setAuthTokenProvider(getCognitoJwt);
type Page = 'home' | 'create' | 'join-code' | 'room' | 'matching' | 'composer' | 'reveal';

function lastRoom(userId: string): string {
  try { return localStorage.getItem(`memory-exchange:last-room:${userId}`) ?? ''; } catch { return ''; }
}

export default function App() {
  const query = new URLSearchParams(window.location.search);
  const roomId = query.get('roomId')?.trim() ?? '';
  const joinCode = window.location.pathname === '/join' ? query.get('code')?.trim() ?? '' : null;
  // Production builds keep mock off. Demo chrome is only for local mock mode.
  const isDemo = USE_MOCK;
  const [page, setPage] = useState<Page>(
    isDemo
      ? query.has('demo')
        ? 'reveal'
        : query.get('preview') === 'matching'
          ? 'matching'
          : 'composer'
      : roomId
        ? 'room'
        : 'home'
  );
  const api = useMemo(() => matchingApi(import.meta.env.VITE_API_BASE_URL ?? '', roomId, getSessionToken), [roomId]);

  if (isDemo) {
    return (
      <div className="sx">
        <nav className="row" style={{ justifyContent: 'center', padding: 16 }}>
          <button className="btn secondary sm" onClick={() => setPage('matching')}>My Match</button>
          <button className="btn secondary sm" onClick={() => setPage('composer')}>Gift Composer</button>
          <button className="btn secondary sm" onClick={() => setPage('reveal')}>Christmas Reveal</button>
        </nav>
        {page === 'reveal' ? <RevealRoom roomId={roomId || 'room-winter-2026'} userId="local" /> : page === 'matching' ? <MatchingPage /> : <ComposerPage roomId={roomId || 'room-winter-2026'} />}
      </div>
    );
  }

  const unsignedJoin = joinCode !== null;

  return (
    <AuthGate
      startOnAuth={unsignedJoin}
      guest={unsignedJoin ? undefined : (openAuth) => (
        page === 'join-code'
          ? <JoinCodePage onBack={() => setPage('home')} onContinue={code => { window.location.assign(`/join?code=${encodeURIComponent(code)}`); }} />
          : <LandingPage onCreate={openAuth} onJoin={() => setPage('join-code')} onLogin={openAuth} />
      )}
    >
      {(user, signOut) => {
        if (joinCode !== null) return <JoinRoomPage user={user} code={joinCode} />;
        // Signed-in create and join stay available on `/`, which has no roomId yet.
        if (page === 'create') return <CreateRoomPage user={user} onBack={() => setPage('home')} />;
        if (page === 'join-code') return <JoinCodePage onBack={() => setPage('home')} onContinue={code => { window.location.assign(`/join?code=${encodeURIComponent(code)}`); }} />;
        if (!roomId || page === 'home') {
          return (
            <LandingPage
              signedInName={user.displayName}
              onCreate={() => setPage('create')}
              onJoin={() => setPage('join-code')}
              onLogin={() => undefined}
              onSignOut={signOut}
              onOpenLastRoom={lastRoom(user.userId) ? () => window.location.assign(`/?roomId=${encodeURIComponent(lastRoom(user.userId))}`) : undefined}
            />
          );
        }
        if (page === 'composer') return <ComposerPage key={roomId} roomId={roomId} onLeave={() => setPage('room')} />;
        if (page === 'reveal') return <RevealRoom key={roomId} roomId={roomId} userId={user.userId} onBack={() => setPage('room')} />;
        return (
          <RoomDashboard
            roomId={roomId}
            api={api}
            signedInAs={user.displayName}
            onSignOut={signOut}
            onCompose={() => setPage('composer')}
            onReveal={() => setPage('reveal')}
            onHome={() => { window.location.assign('/'); }}
          />
        );
      }}
    </AuthGate>
  );
}
