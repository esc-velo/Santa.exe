import { useCallback, useEffect, useRef, useState } from 'react';
import { CARD, CARDS, CATS, PAPERS, RIBBONS, STICKERS } from '../../design/paperArt';
import { CardCover, DecorLayer, GiftParcel, PaperFill, useDecorGestures } from '../../design/Drawn';
import { cutoutPng } from '../../design/cutout';
import {
  CUTS,
  INKS,
  LETTER_FONTS,
  blankTitle,
  defaultDesign,
  letterSize,
  newItemId,
  readDesign,
  shownTitle,
  type CutShape,
  type DecorItem,
  type GiftDesign,
} from '../../design/giftDesign';
import {
  getDraft,
  requestUploadUrl,
  saveDraft,
  sealCard,
  uploadFileToPresignedUrl,
  USE_MOCK,
} from './composerApi';
import { LETTER_MAX_LENGTH, TITLE_MAX_LENGTH, WRITING_PROMPTS, validatePhotoFile } from './prompts';
import { canOpenComposerStep, canSealComposer, composerStepError, COMPOSER_STEPS } from './composerSteps';
import { SealModal } from './SealModal';
import { ApiError, type CardRecord } from './types';

const STEPS = COMPOSER_STEPS;
const WRAP_STICKERS = ['snowflake', 'bell', 'christmas_tree', 'heart_with_ribbon', 'candy', 'teddy_bear'];

export function ComposerPage({ roomId, onLeave }: { roomId: string; onLeave?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);
  const [card, setCard] = useState<CardRecord | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [recipientWishlist, setRecipientWishlist] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [letter, setLetter] = useState('');
  const [promptUsed, setPromptUsed] = useState<string | null>(null);
  const [pendingPhotoKey, setPendingPhotoKey] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [decorUrls, setDecorUrls] = useState<Record<string, string>>({});
  const [design, setDesign] = useState<GiftDesign>(defaultDesign);
  const [step, setStep] = useState(1);
  const [cat, setCat] = useState('Holidays');
  const [tray, setTray] = useState('Holiday');
  const [cut, setCut] = useState<CutShape>('circle');
  const [selected, setSelected] = useState(-1);
  const [words, setWords] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [sealModalOpen, setSealModalOpen] = useState(false);
  const [sealing, setSealing] = useState(false);
  const [sealError, setSealError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const localPhoto = useRef<string | null>(null);

  const isSealed = card?.status === 'SEALED';
  const sealingRef = useRef(false);
  const faceTitle = shownTitle(title, design.cardId, CARD);
  const font = LETTER_FONTS.find(item => item.id === design.letterFont) ?? LETTER_FONTS[0];
  const ink = INKS.find(item => item[0] === design.ink)?.[2] ?? '#2a211a';

  const loadDraft = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    hydratedRef.current = false;
    try {
      const data = await getDraft(roomId);
      setCard(data.card);
      setRecipientName(data.recipientName);
      const rawWishlist = data.recipientWishlist as string | string[] | null | undefined;
      setRecipientWishlist(Array.isArray(rawWishlist) ? rawWishlist.filter(Boolean).join(', ') || null : rawWishlist ?? null);
      setTitle(data.card.title);
      setLetter(data.card.letter);
      setPromptUsed(data.card.promptUsed);
      setPendingPhotoKey(data.card.pendingPhotoKey);
      setPhotoMime(data.card.photoMime);
      setPhotoPreviewUrl(data.photoPreviewUrl ?? null);
      setDecorUrls(data.decorPreviewUrls ?? {});
      const next = readDesign(data.card.design);
      setDesign(next);
      setCat(CARD[next.cardId]?.cat ?? 'Holidays');
      setSaveStatus(data.card.version > 0 ? 'saved' : 'idle');
      window.setTimeout(() => { hydratedRef.current = true; }, 0);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your draft.');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => { void loadDraft(); }, [loadDraft]);
  useEffect(() => () => { if (localPhoto.current) URL.revokeObjectURL(localPhoto.current); }, []);

  const persist = useCallback(async () => {
    if (!card || card.status === 'SEALED' || isSealed || sealingRef.current) return;
    setSaveStatus('saving');
    try {
      const updated = await saveDraft(roomId, {
        assignmentId: card.assignmentId,
        title,
        letter,
        promptUsed,
        pendingPhotoKey,
        photoMime,
        design,
      });
      setCard(updated);
      setSaveStatus('saved');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        if (err.code !== 'ALREADY_SEALED') setConflictBanner(err.message);
        void loadDraft();
        return;
      }
      setSaveStatus('error');
    }
  }, [card, design, letter, loadDraft, pendingPhotoKey, photoMime, promptUsed, roomId, title]);

  useEffect(() => {
    if (!hydratedRef.current || !card || isSealed) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => { void persist(); }, 1000);
    return () => { if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current); };
  }, [title, letter, promptUsed, pendingPhotoKey, photoMime, design, card, isSealed, persist]);

  const setLetterItems = useCallback((items: DecorItem[]) => setDesign(current => ({ ...current, items })), []);
  const setWrapItems = useCallback((items: DecorItem[]) => setDesign(current => ({ ...current, wrap: { ...current.wrap, items } })), []);
  useDecorGestures(step === 3 && !isSealed, design.items, setLetterItems, setSelected);
  useDecorGestures(step === 4 && !isSealed, design.wrap.items, setWrapItems, setSelected);

  async function uploadPhoto(file: File) {
    if (!card || isSealed) return;
    const problem = validatePhotoFile(file);
    if (problem) { setNotice(problem); return; }
    try {
      const { uploadUrl, objectKey } = await requestUploadUrl(roomId, { assignmentId: card.assignmentId, mediaKind: 'photo', contentType: file.type, sizeBytes: file.size, fileName: file.name });
      await uploadFileToPresignedUrl(roomId, uploadUrl, objectKey, file, () => undefined);
      if (localPhoto.current) URL.revokeObjectURL(localPhoto.current);
      localPhoto.current = URL.createObjectURL(file);
      setPhotoPreviewUrl(localPhoto.current);
      setPendingPhotoKey(objectKey);
      setPhotoMime(file.type);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  }

  async function addPicture(file: File) {
    if (!card || isSealed) return;
    const problem = validatePhotoFile(file);
    if (problem) { setNotice(problem); return; }
    try {
      const cutBlob = await cutoutPng(file, cut);
      const png = new File([cutBlob], 'cutout.png', { type: 'image/png' });
      const { uploadUrl, objectKey } = await requestUploadUrl(roomId, { assignmentId: card.assignmentId, mediaKind: 'decor', contentType: 'image/png', sizeBytes: png.size, fileName: png.name });
      await uploadFileToPresignedUrl(roomId, uploadUrl, objectKey, png, () => undefined);
      const preview = URL.createObjectURL(png);
      setDecorUrls(current => ({ ...current, [objectKey]: preview }));
      const item: DecorItem = { id: newItemId(), t: 'pic', v: objectKey, x: 50, y: 88, s: 34, r: 0, cut };
      setDesign(current => ({ ...current, items: [...current.items, item] }));
      setSelected(design.items.length);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Picture upload failed.');
    }
  }

  async function confirmSeal() {
    if (!card) return;
    if (!canSealComposer({ cardId: design.cardId, letter })) {
      setSealError('Write your letter before sealing.');
      return;
    }
    sealingRef.current = true;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSealing(true);
    setSealError(null);
    try {
      const sealedTitle = title.trim() || blankTitle(design.cardId, CARD);
      await saveDraft(roomId, { assignmentId: card.assignmentId, title: sealedTitle, letter, promptUsed, pendingPhotoKey, photoMime, design });
      const res = await sealCard(roomId, { assignmentId: card.assignmentId });
      setCard(res.card);
      setTitle(sealedTitle);
      setSealModalOpen(false);
      setConflictBanner(null);
      setSaveStatus('saved');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSealModalOpen(false);
        setConflictBanner(err.message);
        void loadDraft();
        return;
      }
      setSealError(err instanceof Error ? err.message : 'Could not seal your card. Please try again.');
    } finally {
      sealingRef.current = false;
      setSealing(false);
    }
  }

  const shareLink = `${window.location.origin}/?roomId=${encodeURIComponent(roomId)}`;
  const shareMessage = `Someone in this room wrapped a little something for you. Open it from the room when the reveal time arrives: ${shareLink}`;
  const draftFields = { cardId: design.cardId, letter };
  const canSeal = canSealComposer(draftFields) && !isSealed;
  function goToStep(next: number) {
    if (next === step) return;
    if (next < step || isSealed) { setStep(next); setNotice(''); return; }
    const problem = composerStepError(step, draftFields) ?? (canOpenComposerStep(next, step, draftFields) ? null : 'Write your letter before continuing.');
    if (problem) { setNotice(problem); return; }
    setNotice('');
    setStep(next);
  }

  if (loading) return <div className="sx desk"><p>Loading your keepsake editor…</p></div>;
  if (loadError || !card) return <div className="sx desk"><p role="alert">{loadError ?? 'Something went wrong.'}</p><button className="btn secondary" onClick={() => void loadDraft()}>Try again</button></div>;

  const letterPage = (
    <div className="leaf letter">
      <div className="leaf-in" style={{ ['--ac' as string]: CARD[design.cardId]?.accent ?? '#1f4a38' }}>
        {step === 2 && !isSealed ? (
          <input className="leaf-t" maxLength={TITLE_MAX_LENGTH} aria-label="Card title" placeholder={blankTitle(design.cardId, CARD)} value={title} onChange={e => setTitle(e.target.value)} style={{ color: CARD[design.cardId]?.accent }} />
        ) : <div className="leaf-t" style={{ color: CARD[design.cardId]?.accent }}>{faceTitle}</div>}
        {step === 2 && !isSealed ? (
          <textarea className="leaf-b" aria-label="Your letter" maxLength={LETTER_MAX_LENGTH} value={letter} onChange={e => setLetter(e.target.value)} placeholder="Write something they'll want to keep..." style={{ width: '100%', border: 0, background: 'transparent', resize: 'none', minHeight: '70cqw', fontFamily: font.family, color: ink, fontSize: `${(letterSize(letter.length) * font.scale).toFixed(2)}cqw` }} />
        ) : <div className="leaf-b" style={{ fontFamily: font.family, color: ink, fontSize: `${(letterSize(letter.length) * font.scale).toFixed(2)}cqw` }}>{letter}</div>}
        <DecorLayer items={design.items} urls={decorUrls} edit={step === 3 && !isSealed} selected={selected} layer="items" onSelect={setSelected} />
      </div>
    </div>
  );
  const photoPage = (
    <div className="leaf photo">
      <div className="leaf-in">
        {photoPreviewUrl ? <div className="snap"><img src={photoPreviewUrl} alt="Photo added by the sender" /></div> : <div className="plate"><CardCover cardId={design.cardId} title={faceTitle} /></div>}
        {step === 2 && !isSealed && (
          <div className="photo-act">
            <label className="btn secondary sm">{photoPreviewUrl ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const file = e.target.files?.[0]; if (file) void uploadPhoto(file); }} /></label>
            {photoPreviewUrl && <button type="button" className="btn quiet sm" onClick={() => { setPhotoPreviewUrl(null); setPendingPhotoKey(null); setPhotoMime(null); }}>Remove</button>}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="sx comp">
      <header className="comp-h">
        <p>For {recipientName}</p>
        <ol>
          {STEPS.map((label, index) => (
            <li key={label} aria-current={step === index + 1 ? 'step' : undefined} className={step > index + 1 ? 'did' : ''}>
              <button type="button" onClick={() => goToStep(index + 1)}>{label}</button>
            </li>
          ))}
        </ol>
        <p className="saved" role="status">{isSealed ? 'Sealed' : saveStatus === 'saving' ? 'Saving…' : saveStatus === 'error' ? 'Could not save' : 'Draft saved'}</p>
      </header>
      {conflictBanner && <p role="alert" className="alert">{conflictBanner}</p>}
      {notice && <p role="status" className="fine" style={{ padding: '0 32px' }}>{notice}</p>}
      {USE_MOCK && <p className="fine" style={{ padding: '0 32px' }}>Local preview mode. Drafts stay in this browser.</p>}
      {recipientWishlist && step > 1 && <p className="fine" style={{ padding: '8px 32px' }}>{recipientName}&apos;s wishlist: {recipientWishlist}</p>}

      <div className="comp-m">
        <div className="work">
          {step === 1 && <div className="stand"><CardCover cardId={design.cardId} title={faceTitle} /></div>}
          {(step === 2 || step === 3) && <div className="stand wide"><div className="spread">{photoPage}{letterPage}</div></div>}
          {(step === 4 || step === 5) && <div className="stand wide"><GiftParcel wrap={design.wrap} items={design.wrap.items} urls={decorUrls} edit={step === 4 && !isSealed} selected={selected} /></div>}
        </div>
        <div className="tools">
          {step === 1 && <>
            <h1 className="d">Choose a card</h1>
            <p className="sub">Christmas designs come first. Pick another occasion if you like.</p>
            <div className="tabs">{CATS.map((name: string) => <button key={name} type="button" aria-pressed={cat === name} onClick={() => { setCat(name); const first = CARDS.find((cardItem: { cat: string; id: string }) => cardItem.cat === name); if (first && CARD[design.cardId]?.cat !== name) setDesign(current => ({ ...current, cardId: first.id })); }}>{name}</button>)}</div>
            <div className="covers">{CARDS.filter((cardItem: { cat: string }) => cardItem.cat === cat).map((cardItem: { id: string; name: string }) => (
              <button key={cardItem.id} type="button" aria-pressed={cardItem.id === design.cardId} onClick={() => setDesign(current => ({ ...current, cardId: cardItem.id }))}>
                <CardCover cardId={cardItem.id} title={shownTitle(title, cardItem.id, CARD)} />
                <span>{cardItem.name}</span>
              </button>
            ))}</div>
            <label className="field">Title on the front<input maxLength={TITLE_MAX_LENGTH} value={title} onChange={e => setTitle(e.target.value)} placeholder={blankTitle(design.cardId, CARD)} /><small>Leave it empty and the card says &quot;{blankTitle(design.cardId, CARD)}&quot;.</small></label>
          </>}
          {step === 2 && <>
            <h1 className="d">Write it</h1>
            <p className="sub">Type on the page. The title is yours to change too.</p>
            <div className="grp"><b>Handwriting</b><div className="fonts">{LETTER_FONTS.map(item => <button key={item.id} type="button" aria-pressed={design.letterFont === item.id} aria-label={item.name} onClick={() => setDesign(current => ({ ...current, letterFont: item.id }))}><span style={{ fontFamily: item.family, fontSize: 20 * item.scale }}>Dear {recipientName || 'you'}</span></button>)}</div></div>
            <div className="grp"><b>Ink</b><div className="dots">{INKS.map(([id, name, color]) => <button key={id} type="button" aria-pressed={design.ink === id} aria-label={name} title={name} style={{ background: color }} onClick={() => setDesign(current => ({ ...current, ink: id }))} />)}</div></div>
            <div className="grp prompts"><b>Stuck? Start with one of these</b>{WRITING_PROMPTS.map(prompt => <button key={prompt} type="button" onClick={() => { setPromptUsed(prompt); setLetter(current => `${current ? current.trimEnd() + '\n\n' : ''}${prompt}: `); }}>{prompt}</button>)}</div>
            <p className="count">{letter.length} of {LETTER_MAX_LENGTH} characters</p>
          </>}
          {step === 3 && <>
            <h1 className="d">Decorate it</h1>
            <p className="sub">Tap a sticker, or add a picture from this device. Then drag it into place. The corners resize and turn it.</p>
            <div className="tabs">{Object.keys(STICKERS).map(name => <button key={name} type="button" aria-pressed={tray === name} onClick={() => setTray(name)}>{name}</button>)}</div>
            <div className="tray">{((STICKERS as Record<string, string[]>)[tray] ?? []).map(name => <button key={name} type="button" aria-label={`Add ${name.replace(/_/g, ' ')}`} onClick={() => { const item: DecorItem = { id: newItemId(), t: 'img', v: name, x: 40, y: 80, s: 20, r: 0 }; setDesign(current => ({ ...current, items: [...current.items, item] })); setSelected(design.items.length); }}><img src={`/stickers/${name}.svg`} alt="" /></button>)}</div>
            <div className="grp"><b>A picture of your own</b>
              <label className="btn secondary sm">Choose from this device<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const file = e.target.files?.[0]; if (file) void addPicture(file); e.currentTarget.value = ''; }} /></label>
              <div className="cuts" role="group" aria-label="Cutout">{CUTS.map(([id, name]) => <button key={id} type="button" aria-pressed={cut === id} onClick={() => setCut(id)}>{name}</button>)}</div>
              <small>The cutout applies to the next picture you add. JPEG, PNG or WebP, up to 5 MB.</small>
            </div>
            <label className="field">Your own words<span className="inline"><input maxLength={40} value={words} onChange={e => setWords(e.target.value)} placeholder="e.g. keep this one" /><button type="button" className="btn secondary" onClick={() => { const text = words.trim(); if (!text) return; setDesign(current => ({ ...current, items: [...current.items, { id: newItemId(), t: 'txt', v: text, x: 50, y: 110, s: 28, r: -4, c: '#8a2a32' }] })); setWords(''); }}>Add</button></span></label>
            {design.items.length > 0 && <button type="button" className="btn quiet" onClick={() => setDesign(current => ({ ...current, items: [] }))}>Remove all decorations</button>}
          </>}
          {step === 4 && <>
            <h1 className="d">Wrap it</h1>
            <p className="sub">This is what {recipientName || 'they'} will see while the gift is still shut.</p>
            <div className="grp"><b>Paper: {PAPERS.find((paper: { id: string }) => paper.id === design.wrap.paper)?.name}</b><div className="sw">{PAPERS.map((paper: { id: string; name: string; group: string }) => <button key={paper.id} type="button" aria-pressed={design.wrap.paper === paper.id} aria-label={`${paper.name}, ${paper.group}`} onClick={() => setDesign(current => ({ ...current, wrap: { ...current.wrap, paper: paper.id } }))}><PaperFill id={paper.id} /></button>)}</div></div>
            <div className="grp"><b>Ribbon</b><div className="kinds">{([['bow', 'Bow'], ['band', 'Flat band'], ['twine', 'Twine'], ['none', 'None']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={design.wrap.ribbon === id} onClick={() => setDesign(current => ({ ...current, wrap: { ...current.wrap, ribbon: id } }))}>{name}</button>)}</div>
              {design.wrap.ribbon !== 'none' && <div className="dots">{RIBBONS.map((ribbon: { id: string; name: string; c: string }) => <button key={ribbon.id} type="button" aria-pressed={design.wrap.color === ribbon.id} aria-label={ribbon.name} style={{ background: ribbon.c }} onClick={() => setDesign(current => ({ ...current, wrap: { ...current.wrap, color: ribbon.id } }))} />)}</div>}
            </div>
            <div className="grp"><b>Gift tag</b><div className="two"><label className="field">To<input maxLength={18} value={design.wrap.to} onChange={e => setDesign(current => ({ ...current, wrap: { ...current.wrap, to: e.target.value } }))} /></label><label className="field">From<input maxLength={18} value={design.wrap.from} onChange={e => setDesign(current => ({ ...current, wrap: { ...current.wrap, from: e.target.value } }))} /></label></div><small>&quot;From me&quot; keeps you a secret until they open it.</small></div>
            <div className="grp"><b>Extras</b><label className="tick"><input type="checkbox" checked={design.wrap.tape} onChange={e => setDesign(current => ({ ...current, wrap: { ...current.wrap, tape: e.target.checked } }))} /> Gold tape on the corners</label>
              <label className="field">Words on the paper<input maxLength={22} value={design.wrap.words} onChange={e => setDesign(current => ({ ...current, wrap: { ...current.wrap, words: e.target.value } }))} placeholder="e.g. do not shake" /></label>
              <div className="tray six">{WRAP_STICKERS.map(name => <button key={name} type="button" aria-label={`Add ${name.replace(/_/g, ' ')} to the paper`} onClick={() => setDesign(current => ({ ...current, wrap: { ...current.wrap, items: [...current.wrap.items, { id: newItemId(), t: 'img', v: name, x: 30, y: 70, s: 17, r: 0 }] } }))}><img src={`/stickers/${name}.svg`} alt="" /></button>)}</div>
            </div>
          </>}
          {step === 5 && <>
            <h1 className="d">{isSealed ? `It's waiting for ${recipientName}` : `Ready for ${recipientName}?`}</h1>
            <p className="sub">{isSealed ? 'Their gift is already in the room. You do not have to send anything else.' : 'Once you seal it, the letter and wrapping cannot be changed.'}</p>
            <dl className="facts"><div><dt>For</dt><dd>{recipientName}</dd></div><div><dt>Card</dt><dd>{faceTitle}</dd></div></dl>
            <p className="fine">The host chose the opening time for the whole room, so it cannot be changed here.</p>
            {!isSealed && <button type="button" className="btn primary wide" disabled={!canSeal} onClick={() => { if (!canSeal) { setNotice('Write your letter before sealing.'); return; } setSealModalOpen(true); }}>Seal and send</button>}
            {isSealed && <>
              <div className="grp"><b>Gift link</b><div className="copyline"><span>{shareLink}</span><button type="button" className="btn primary sm" onClick={() => void navigator.clipboard.writeText(shareLink).then(() => setNotice('Copied'))}>Copy link</button></div></div>
              <div className="grp"><b>Message for WhatsApp, email or text</b><div className="msg"><p>{shareMessage}</p><button type="button" className="btn secondary sm" onClick={() => void navigator.clipboard.writeText(shareMessage).then(() => setNotice('Copied'))}>Copy message</button></div></div>
              <p className="fine">If you send this from your own phone, they may guess it was you. The link opens the room, never the letter.</p>
            </>}
          </>}
        </div>
      </div>
      <footer className="comp-f">
        <button type="button" className="btn secondary" onClick={() => step > 1 ? setStep(step - 1) : onLeave?.()}>{step > 1 ? 'Back' : 'Leave'}</button>
        {step < 5 && <button type="button" className="btn primary" onClick={() => goToStep(step + 1)}>{['', 'Write the letter', 'Decorate it', 'Wrap it', 'Check and send'][step]}</button>}
      </footer>
      <SealModal open={sealModalOpen} sealing={sealing} error={sealError} onCancel={() => setSealModalOpen(false)} onConfirm={() => void confirmSeal()} />
    </div>
  );
}
