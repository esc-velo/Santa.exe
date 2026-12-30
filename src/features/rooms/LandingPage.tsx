import { CARD } from '../../design/paperArt';
import { Brand, CardCover, GiftParcel, PaperFill } from '../../design/Drawn';
import { defaultDesign, DEFAULT_TITLE } from '../../design/giftDesign';

export function LandingPage({
  signedInName,
  onCreate,
  onJoin,
  onLogin,
  onSignOut,
  onOpenLastRoom,
}: {
  signedInName?: string;
  onCreate: () => void;
  onJoin: () => void;
  onLogin: () => void;
  onSignOut?: () => void;
  onOpenLastRoom?: () => void;
}) {
  const wrap = defaultDesign().wrap;
  return (
    <div className="sx landing">
      <header className="bar">
        <Brand />
        <div className="bar-r">
          <button type="button" className="link" onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })}>How it works</button>
          {signedInName ? (
            <>
              <span>{signedInName}</span>
              <button type="button" className="link" onClick={onSignOut}>Sign out</button>
            </>
          ) : (
            <button type="button" className="btn quiet" onClick={onLogin}>Log in</button>
          )}
        </div>
      </header>
      <section className="hero">
        <div className="copy">
          <h1 className="d"><span>a little secret.</span> <span className="red">a lot of santa</span></h1>
          <p>Draw names with your people. Write yours a card, wrap it by hand, and open everything at the same moment.</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={onCreate}>Create a room</button>
            <button type="button" className="btn secondary" onClick={onJoin}>Join a room</button>
          </div>
          {onOpenLastRoom && <button type="button" className="link" onClick={onOpenLastRoom}>Open your last room</button>}
        </div>
        <div className="scene">
          <div className="o1"><CardCover cardId="hol-robin" title={DEFAULT_TITLE} /></div>
          <div className="o2"><GiftParcel wrap={{ ...wrap, tag: true }} /></div>
        </div>
      </section>
      <section className="how" id="how">
        <h2 className="d">Made by you, opened by them</h2>
        <ol className="made">
          <li><div><CardCover cardId="hol-fir" title={DEFAULT_TITLE} /></div><b>Pick a card</b><span>Christmas, birthday, thank you, or a blank one.</span></li>
          <li><div className="tilt"><MiniLetter /></div><b>Write it</b><span>In your choice of handwriting and ink.</span></li>
          <li><div><MiniLetter decorated /></div><b>Decorate it</b><span>Stickers and little notes, placed where you like.</span></li>
          <li><div className="tilt"><GiftParcel wrap={{ ...wrap, paper: 'stripe', color: 'forest', tag: false }} /></div><b>Wrap it</b><span>Twelve papers, eight ribbon colours, one gift tag.</span></li>
          <li><div><CardCover cardId={CARD['hol-wreath'] ? 'hol-wreath' : 'hol-robin'} title={DEFAULT_TITLE} /></div><b>They tear it open</b><span>Ribbon first, then the paper, then your letter.</span></li>
        </ol>
      </section>
      <section className="band">
        <PaperFill id="forest" />
        <div className="slip">
          <h2 className="d">The ribbon stays tied until your date</h2>
          <p>Pick the day and time when you create the room. Every gift stays shut until then, even for the person hosting.</p>
          <button type="button" className="btn primary" onClick={onCreate}>Create a room</button>
        </div>
      </section>
      <footer className="foot">
        <Brand />
        <p>Secret Santa for people you would write to.</p>
        <div>
          <button type="button" className="link" onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })}>How it works</button>
          <button type="button" className="link" onClick={onJoin}>Join a room</button>
          {!signedInName && <button type="button" className="link" onClick={onLogin}>Log in</button>}
          {signedInName && onSignOut && <button type="button" className="link" onClick={onSignOut}>Sign out</button>}
        </div>
      </footer>
    </div>
  );
}

function MiniLetter({ decorated = false }: { decorated?: boolean }) {
  return (
    <div className="leaf letter">
      <div className="leaf-in" style={{ ['--ac' as string]: '#7b2430' }}>
        <div className="leaf-t" style={{ color: '#7b2430' }}>{DEFAULT_TITLE}</div>
        <div className="leaf-b" style={{ fontFamily: 'Caveat, cursive', fontSize: '9.5cqw', color: '#2a211a' }}>You lent me your umbrella in March and walked home laughing.</div>
        {decorated && (
          <div className="items">
            <div className="it" style={{ left: '76cqw', top: '70cqw', width: '28cqw', transform: 'translate(-50%,-50%) rotate(8deg)' }}><img src="/stickers/christmas_tree.svg" alt="" /></div>
            <div className="it" style={{ left: '26cqw', top: '78cqw', width: '24cqw', transform: 'translate(-50%,-50%) rotate(-12deg)' }}><img src="/stickers/heart_with_ribbon.svg" alt="" /></div>
          </div>
        )}
      </div>
    </div>
  );
}

function inviteCode(raw: string): string {
  try {
    const url = new URL(raw);
    return url.searchParams.get('code')?.trim() || raw;
  } catch {
    const match = raw.match(/[?&]code=([^&]+)/);
    return match ? decodeURIComponent(match[1]).trim() : raw;
  }
}

export function JoinCodePage({ onBack, onContinue }: { onBack: () => void; onContinue: (code: string) => void }) {
  return (
    <div className="sx desk">
      <Brand onClick={onBack} />
      <form
        className="sheet slim"
        onSubmit={(event) => {
          event.preventDefault();
          const raw = String(new FormData(event.currentTarget).get('code') ?? '').trim();
          const code = inviteCode(raw);
          if (code) onContinue(code);
        }}
      >
        <h1 className="d">Come on in</h1>
        <p className="sub">Paste the code or the link your host sent you.</p>
        <label className="field">Room code or link<input name="code" placeholder="Paste the invite code" /></label>
        <button className="btn primary wide" type="submit">Join a room</button>
      </form>
    </div>
  );
}
