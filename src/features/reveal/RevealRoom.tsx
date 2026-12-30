import { useEffect, useRef, useState } from 'react';
import { CARD } from '../../design/paperArt';
import { CardCover, Countdown, DecorLayer, GiftParcel } from '../../design/Drawn';
import { INKS, LETTER_FONTS, defaultDesign, letterSize, readDesign, readWrapPreview, shownTitle } from '../../design/giftDesign';
import type { RevealGift, RevealStatus } from './types';
import { getMyGift, getMySignature, getMyWrapPreview, getRevealStatus, openMyGift, readStage, saveStage, RevealApiError } from './services/revealAPI';
import { TearPaper, unwrapTear } from './TearPaper';

const describe = (e: unknown) => e instanceof RevealApiError && e.status === 401 ? 'Your session expired. Please sign in again.' : e instanceof Error ? e.message : 'Something went wrong. Please try again.';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function RevealRoom({ roomId, userId, onBack }: { roomId: string; userId: string; onBack?: () => void }) {
  const [status, setStatus] = useState<RevealStatus | null>(null);
  const [serverOffset, setServerOffset] = useState(0);
  const [remaining, setRemaining] = useState(Number.POSITIVE_INFINITY);
  const [gift, setGift] = useState<RevealGift | null>(null);
  const [previewWrap, setPreviewWrap] = useState(() => defaultDesign().wrap);
  const [giftState, setGiftState] = useState<'checking' | 'wrapping' | 'ready'>('checking');
  const [stage, setStage] = useState(() => readStage(roomId, userId));
  const [sender, setSender] = useState('');
  const [guess, setGuess] = useState('');
  const [turned, setTurned] = useState(false);
  const [mute, setMute] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState('');
  const [error, setError] = useState('');
  const [pull, setPull] = useState(0);
  const pullRef = useRef(0);
  const tearHost = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    let alive = true;
    async function poll(first: boolean) {
      try {
        const next = await getRevealStatus(roomId);
        if (!alive) return;
        setStatus(next);
        setServerOffset(new Date(next.serverTime).getTime() - Date.now());
        setFatal('');
      } catch (e) {
        if (alive && (first || (e instanceof RevealApiError && e.status === 403))) setFatal(describe(e));
      } finally {
        if (alive && first) setLoading(false);
      }
    }
    void poll(true);
    const id = window.setInterval(() => void poll(false), 5000);
    return () => { alive = false; window.clearInterval(id); };
  }, [roomId]);

  useEffect(() => {
    if (!status) return;
    const tick = () => setRemaining(Math.max(0, new Date(status.revealAt).getTime() - (Date.now() + serverOffset)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [status, serverOffset]);

  const notDrawn = status?.phase === 'LOBBY';
  const unlocked = !!status && !notDrawn && (status.phase === 'REVEALED' || remaining <= 0);

  useEffect(() => {
    if (!status || notDrawn || unlocked) return;
    let alive = true;
    void getMyWrapPreview(roomId).then(preview => {
      if (alive) setPreviewWrap(readWrapPreview(preview.wrap));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [roomId, status, notDrawn, unlocked]);

  useEffect(() => {
    if (!unlocked || giftState === 'ready') return;
    let alive = true;
    async function load() {
      try {
        const result = await getMyGift(roomId);
        if (!alive) return;
        if (result.kind === 'wrapping') return setGiftState('wrapping');
        if (result.kind === 'locked') return setGiftState('checking');
        setGift(result.gift);
        setGiftState('ready');
        if (result.gift.opened) setStage(current => Math.max(current, readStage(roomId, userId), 4));
      } catch (e) {
        if (alive && e instanceof RevealApiError && (e.status === 401 || e.status === 403)) setFatal(describe(e));
      }
    }
    void load();
    const id = window.setInterval(() => void load(), 4000);
    return () => { alive = false; window.clearInterval(id); };
  }, [roomId, userId, unlocked, giftState]);

  function sound(kind: 'ribbon' | 'tear' | 'reveal') {
    if (mute) return;
    audio.current ||= new AudioContext();
    const ctx = audio.current;
    const t = ctx.currentTime;
    if (kind === 'reveal') {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.13); g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.13 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.13 + 1.4);
        o.connect(g).connect(ctx.destination); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 1.5);
      });
      return;
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination); src.start();
  }

  const design = readDesign(gift?.design ?? defaultDesign());
  const wrap = gift ? design.wrap : previewWrap;
  const title = shownTitle(gift?.title ?? '', design.cardId, CARD);
  const font = LETTER_FONTS.find(item => item.id === design.letterFont) ?? LETTER_FONTS[0];
  const ink = INKS.find(item => item[0] === design.ink)?.[2] ?? '#2a211a';
  const urls = gift?.decorUrls ?? {};

  async function beginOpen() {
    setError('');
    try {
      await openMyGift(roomId);
      setStage(wrap.ribbon === 'none' ? 2 : 1);
      saveStage(roomId, userId, 1);
    } catch (e) { setError(describe(e)); }
  }

  async function revealSender() {
    const name = guess.trim();
    if (!name) { setError('Type a name first.'); return; }
    try {
      const signature = await getMySignature(roomId);
      setSender(signature.senderName);
      setTurned(true);
      setStage(6);
      saveStage(roomId, userId, 6);
      sound('reveal');
    } catch (e) { setError(describe(e)); }
  }

  function saveImage() {
    const canvas = document.createElement('canvas');
    canvas.width = 900; canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx || !gift) return;
    ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, 900, 1200);
    ctx.fillStyle = '#8a2a32'; ctx.font = '48px "Mountains of Christmas"'; ctx.textAlign = 'center';
    ctx.fillText(title, 450, 120);
    ctx.fillStyle = ink; ctx.font = '36px Caveat'; ctx.textAlign = 'left';
    gift.letter.split('\n').forEach((line, i) => ctx.fillText(line, 80, 220 + i * 48));
    const link = document.createElement('a');
    link.download = 'christmas-card.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  if (loading) return <main className="sx recv"><p className="d">Preparing your gift…</p></main>;
  if (fatal || !status) return <main className="sx recv"><p>{fatal || 'Unable to load your room.'}</p><button className="btn secondary" onClick={() => window.location.reload()}>Try again</button></main>;

  const hit = Boolean(sender) && guess.trim().toLowerCase() === sender.trim().toLowerCase();

  return (
    <main className={`sx recv ${turned && hit ? 'right' : ''}`}>
      <div className="recv-t">
        <button type="button" className="brand" onClick={onBack}><i className="wax">s</i>santa.exe</button>
        <button type="button" className="link" aria-pressed={mute} onClick={() => setMute(value => !value)}>{mute ? 'Sound is off' : 'Sound is on'}</button>
      </div>

      {stage <= 0 && (
        <>
          <div className="stagebox"><div className="hold"><GiftParcel wrap={wrap} items={gift ? design.wrap.items : previewWrap.items} urls={gift ? urls : {}} /></div></div>
          <h1 className="d">{notDrawn ? 'Names have not been drawn yet.' : unlocked && giftState === 'wrapping' ? 'Yours is still being wrapped.' : unlocked ? "It's time." : 'Someone has a little something for you.'}</h1>
          <p>{unlocked ? (giftState === 'ready' ? 'Find somewhere comfortable first.' : 'Your letter is not on this device yet.') : 'The ribbon comes loose when the room opens. Your letter is not sent here before then.'}</p>
          {!unlocked && !notDrawn && <Countdown remaining={remaining} />}
          {unlocked && giftState === 'ready' && <button className="btn primary" onClick={() => void beginOpen()}>Untie the ribbon</button>}
        </>
      )}

      {stage === 1 && gift && (
        <>
          <div className="stagebox"><div className={`hold untie ${pull >= 1 ? 'loose' : ''}`} style={{ ['--p' as string]: String(pull) }}
            onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); sound('ribbon'); }}
            onPointerMove={event => { if (event.buttons) setPull(value => { const next = Math.min(1, value + Math.abs(event.movementY) / 140); pullRef.current = next; return next; }); }}
            onPointerUp={() => { if (pullRef.current > 0.6) { pullRef.current = 1; setPull(1); window.setTimeout(() => { setStage(2); saveStage(roomId, userId, 2); }, calm() ? 200 : 900); } else { pullRef.current = 0; setPull(0); } }}>

            <GiftParcel wrap={wrap} items={design.wrap.items} urls={urls} />
          </div></div>
          <h1 className="d">Pull the ribbon</h1>
          <p>Drag either end down until the bow gives.</p>
          <button className="btn secondary" onClick={() => { pullRef.current = 1; setPull(1); sound('ribbon'); window.setTimeout(() => { setStage(2); saveStage(roomId, userId, 2); }, calm() ? 200 : 900); }}>Untie it for me</button>
        </>
      )}

      {stage === 2 && gift && (
        <>
          <div className="stagebox" ref={tearHost}>
            <TearPaper wrap={wrap} items={design.wrap.items} cardId={design.cardId} title={title} calm={calm()} onSound={() => sound('tear')} onDone={() => { setStage(3); saveStage(roomId, userId, 3); sound('reveal'); }} />
          </div>
          <h1 className="d">Now the paper</h1>
          <p>Drag across it to tear, or tap to pull off a piece.</p>
          <button className="btn secondary" onClick={() => unwrapTear(tearHost.current?.querySelector('.hold') ?? null)}>Unwrap it for me</button>
        </>
      )}

      {stage === 3 && gift && (
        <>
          <div className="stagebox"><div className="hold out"><CardCover cardId={design.cardId} title={title} /></div></div>
          <h1 className="d">There&apos;s something inside for you.</h1>
          <button className="btn primary" onClick={() => { setStage(4); saveStage(roomId, userId, 4); }}>Open your letter</button>
        </>
      )}

      {stage >= 4 && gift && stage < 5 && (
        <>
          <div className="reading">
            <div className="spread">
              <div className="leaf photo"><div className="leaf-in">{gift.photoUrl ? <div className="snap"><img src={gift.photoUrl} alt="A shared memory" /></div> : <div className="plate"><CardCover cardId={design.cardId} title={title} /></div>}</div></div>
              <div className="leaf letter"><div className="leaf-in" style={{ ['--ac' as string]: CARD[design.cardId]?.accent }}>
                <div className="leaf-t" style={{ color: CARD[design.cardId]?.accent }}>{title}</div>
                <div className="leaf-b" style={{ fontFamily: font.family, color: ink, fontSize: `${(letterSize(gift.letter.length) * font.scale).toFixed(2)}cqw` }}>{gift.letter}</div>
                <DecorLayer items={design.items} urls={urls} edit={false} selected={-1} layer="read" />
              </div></div>
            </div>
          </div>
          {gift.audioUrl && <audio controls src={gift.audioUrl} />}
          <div className="row mid">
            <button className="btn secondary" onClick={() => setStage(4)}>Read again</button>
            <button className="btn secondary" onClick={() => { setStage(wrap.ribbon === 'none' ? 2 : 1); setPull(0); setTurned(false); }}>Replay the opening</button>
            <button className="btn secondary" onClick={saveImage}>Save as image</button>
            <button className="btn primary" onClick={() => setStage(5)}>Who was it from?</button>
          </div>
        </>
      )}

      {stage >= 5 && gift && (
        <div className={`flip namecard ${turned ? 'turned' : ''}`}>
          <div className="flip-in">
            <div className="face front" aria-hidden={turned}>
              <form className="guess" onSubmit={event => { event.preventDefault(); void revealSender(); }}>
                <p>Who do you think it was from?</p>
                <input className="guess-name" value={guess} maxLength={60} placeholder="Type a name" aria-label="Who do you think it was from?" onChange={e => setGuess(e.target.value)} />
                <button className="btn primary" type="submit">Turn the card</button>
              </form>
            </div>
            <div className="face back" aria-hidden={!turned}>
              <div className="signed">
                <p>With love from</p>
                <h1 className="d">{sender || '…'}</h1>
                <p>your Secret Santa</p>
                {guess && <p className="guessed">{hit ? 'You guessed it.' : `You guessed ${guess}.`}</p>}
              </div>
            </div>
          </div>
          {turned && <div className="row mid"><button className="btn secondary" onClick={() => setStage(4)}>Back to the letter</button>{onBack && <button className="btn primary" onClick={onBack}>Back to the room</button>}</div>}
        </div>
      )}

      {turned && hit && Array.from({ length: 12 }, (_, i) => <i key={i} className="spark" style={{ ['--i' as string]: i }} />)}
      {error && <p role="alert" className="alert">{error}</p>}
      {status && <p className="fine">{status.openedCount} of {status.totalGifts} gifts opened</p>}
    </main>
  );
}
