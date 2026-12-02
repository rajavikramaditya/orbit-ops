'use client';

import { useState, type ReactNode } from 'react';
import { STAGES, update, moveContentStage, setContentDates, today, useStore, type Stage } from '@/lib/store';
import { useToast } from '@/components/toast';
import { Sheet, Button, Field, Input } from '@/components/ui';

type Pending = { id: string; stage?: Stage };

const SHOT = STAGES.indexOf('shot');
const STAGE_LABEL: Record<Stage, string> = {
  idea: 'Idea', planned: 'Planned', shot: 'Shot', editing: 'Editing', ready: 'Ready', approved: 'Approved', scheduled: 'Scheduled', posted: 'Posted',
};

/**
 * Moves a content item between stages. When the move records a real-world date
 * (the shoot, or the day it went live) it asks for that date first, so the
 * shoot-to-post time is tracked instead of guessed.
 */
export function useStageMover(canEdit: boolean): { requestMove: (id: string, stage: Stage) => void; editDates: (id: string) => void; sheet: ReactNode } {
  const data = useStore();
  const toast = useToast();
  const [pending, setPending] = useState<Pending | null>(null);
  const [shotOn, setShotOn] = useState('');
  const [postedOn, setPostedOn] = useState('');
  const [error, setError] = useState('');

  const item = pending ? data.content.find(i => i.id === pending.id) : undefined;
  const stage = pending?.stage;
  const asksShot = !!item && (stage ? (STAGES.indexOf(stage) >= SHOT) : STAGES.indexOf(item.stage) >= SHOT);
  const asksPosted = stage ? stage === 'posted' : item?.stage === 'posted';

  const run = (id: string, to: Stage, dates: { shotOn?: string; postedOn?: string }) => {
    let counted: 'backlog' | 'cycle' | undefined;
    update(d => { counted = moveContentStage(d, id, to, dates); });
    toast(counted === 'backlog' ? 'Posted. Cleared 1 pending video from last month' : `Moved to ${STAGE_LABEL[to].toLowerCase()}`);
  };

  const requestMove = (id: string, to: Stage) => {
    if (!canEdit) return;
    const it = data.content.find(i => i.id === id);
    if (!it || it.stage === to) return;
    const needsShootDate = STAGES.indexOf(to) >= SHOT && (to === 'shot' || !it.shotOn);
    if (to !== 'posted' && !needsShootDate) { run(id, to, {}); return; }
    setShotOn(it.shotOn || (to === 'shot' ? today() : ''));
    setPostedOn(today());
    setError('');
    setPending({ id, stage: to });
  };

  const editDates = (id: string) => {
    if (!canEdit) return;
    const it = data.content.find(i => i.id === id);
    if (!it) return;
    setShotOn(it.shotOn || '');
    setPostedOn(it.postedOn || (it.postedAt ? it.postedAt.slice(0, 10) : today()));
    setError('');
    setPending({ id });
  };

  const close = () => setPending(null);

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending || !item) return;
    const day = today();
    if (shotOn && shotOn > day) return setError('The shoot date cannot be in the future.');
    if (asksPosted && postedOn && postedOn > day) return setError('The posted date cannot be in the future.');
    if (asksPosted && shotOn && postedOn && postedOn < shotOn) return setError('A video cannot be posted before it was shot.');
    if (pending.stage) run(pending.id, pending.stage, { shotOn: shotOn || undefined, postedOn: postedOn || undefined });
    else { update(d => setContentDates(d, pending.id, { shotOn: shotOn || undefined, postedOn: postedOn || undefined })); toast('Dates saved'); }
    close();
  };

  const title = !pending ? '' : !stage ? 'Shoot and posting dates' : stage === 'posted' ? 'When did it go live?' : 'When was it shot?';

  const sheet = (
    <Sheet open={!!pending && !!item} onClose={close} title={title} footer={<><Button onClick={close}>Cancel</Button><Button form="stage-date" type="submit" variant="primary">{stage ? 'Save and move' : 'Save dates'}</Button></>}>
      <form id="stage-date" onSubmit={confirm} className="space-y-3">
        {item && <p className="text-sm text-muted-foreground">{item.title}</p>}
        {asksShot && (
          <Field label={stage === 'posted' && !item?.shotOn ? 'Shoot date (optional)' : 'Shoot date'} hint="The day the footage was shot">
            <Input type="date" max={today()} value={shotOn} onChange={e => { setShotOn(e.target.value); setError(''); }} />
          </Field>
        )}
        {asksPosted && (
          <Field label="Posted date" hint="The day the video went live">
            <Input type="date" max={today()} required value={postedOn} onChange={e => { setPostedOn(e.target.value); setError(''); }} />
          </Field>
        )}
        {!asksShot && !asksPosted && <p className="text-sm text-muted-foreground">Dates appear once this video has been shot.</p>}
        {error && <p role="alert" className="text-sm text-red">{error}</p>}
      </form>
    </Sheet>
  );

  return { requestMove, editDates, sheet };
}
