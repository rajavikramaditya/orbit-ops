'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Phone, Plus, Minus, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { useStore, update, uid, touch, logActivity, sum, inr, fmtDate, monthLabel, daysSince, pendency, cycleStartDayOf, clientCycle, clampCycleDay, formatDay, today, backlogOf, lastShootOn, lastPostedOn, moveContentStage, turnaroundDays, waitingDays, postedDate, STAGES, STUCK_AFTER_DAYS, type Client, type Payment, type Expense } from '@/lib/store';
import { useStageMover } from '@/components/stage-date';
import { useRole } from '@/lib/role';
import { useToast } from '@/components/toast';
import { Card, Button, Badge, HealthBadge, Avatar, ProgressBar, Field, Input, Select, Textarea, EmptyState, Sheet, SectionTitle, Segmented } from '@/components/ui';

const STATUSES: Client['status'][] = ['Onboarding', 'Active', 'Paused', 'Churned'];
const CATEGORIES = ['Ads', 'Shoot', 'Editing', 'Travel', 'Other'];

export default function ClientDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const data = useStore();
  const { isOwner, canEdit, canPii, canFees } = useRole();
  const toast = useToast();
  const client = data.clients.find(c => c.id === id);
  const mover = useStageMover(canEdit);
  const [logOpen, setLogOpen] = useState(false);
  const [lv, setLv] = useState({ title: '', shotOn: today(), posted: false, postedOn: today() });
  const [lvError, setLvError] = useState('');

  const [tab, setTab] = useState<'overview' | 'work' | 'money' | 'activity'>('overview');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Client>>({});
  const [money, setMoney] = useState<{ kind: 'payment' | 'expense'; editing?: string } | null>(null);
  const [mForm, setMForm] = useState({ amount: '', date: today(), note: '', category: 'Ads' });

  if (!client) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Link href="/clients" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Clients</Link>
        <EmptyState title="Client not found" hint="It may have been removed, or this link is from another device's data." />
      </div>
    );
  }

  const requests = data.requests.filter(r => r.clientId === id);
  const content = data.content.filter(c => c.clientId === id);
  const tasks = data.tasks.filter(t => t.clientId === id);
  const received = sum(client.payments);
  const spent = sum(client.expenses);
  const pace = pendency(client);
  const gap = pace.gap;

  const setStatus = (status: Client['status']) => {
    if (!canEdit) return;
    if (status === 'Churned' && !confirm(`${client.name} will move to the Bin. Continue?`)) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c || c.status === status) return;
      c.status = status;
      logActivity(d, id, `Status changed to ${status}`);
      touch(d, id);
    });
    toast(`Status: ${status}`);
  };

  const adjustPosted = (delta: number) => {
    if (!canEdit) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c) return;
      const next = Math.max(0, c.videosPosted + delta);
      if (next === c.videosPosted) return;
      c.videosPosted = next;
      logActivity(d, id, `Videos posted set to ${next}/${c.videosPromised}`);
      touch(d, id);
    });
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c) return;
      Object.assign(c, {
        name: (form.name || c.name).trim(),
        package: form.package ?? c.package,
        videosPromised: form.videosPromised ?? c.videosPromised,
        owner: form.owner ?? c.owner,
        monthlyFee: form.monthlyFee || undefined,
        onboardedOn: form.onboardedOn ?? c.onboardedOn,
        cycleStartDay: clampCycleDay(form.cycleStartDay ?? cycleStartDayOf(c)),
        notes: form.notes ?? c.notes,
        contactName: form.contactName?.trim() || undefined,
        phone: form.phone?.trim() || undefined,
        instagram: form.instagram?.trim() || undefined,
        industry: form.industry ?? c.industry,
        city: form.city ?? c.city,
      });
      const day = clampCycleDay(c.cycleStartDay ?? cycleStartDayOf(c));
      c.cycleStartDay = day;
      c.cycleMonth = clientCycle(day).key;
      logActivity(d, id, `Client details updated · month starts on the ${day}`);
      touch(d, id);
    });
    setEditing(false);
    toast('Saved');
  };

  const openMoney = (kind: 'payment' | 'expense', existing?: Payment | Expense) => {
    setMForm({
      amount: existing ? String(existing.amount) : '',
      date: existing?.date || today(),
      note: existing?.note || '',
      category: (existing && 'category' in existing ? existing.category : 'Ads'),
    });
    setMoney({ kind, editing: existing?.id });
  };

  const saveMoney = (e: React.FormEvent) => {
    e.preventDefault();
    if (!money || !isOwner) return;
    const amount = +mForm.amount;
    if (!(amount > 0)) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c) return;
      if (money.kind === 'payment') {
        if (money.editing) {
          const p = (c.payments || []).find(x => x.id === money.editing);
          if (p) Object.assign(p, { amount, date: mForm.date, note: mForm.note });
        } else {
          c.payments = [{ id: uid(), amount, date: mForm.date, note: mForm.note }, ...(c.payments || [])];
          logActivity(d, id, `Payment of ${inr(amount)} recorded`);
        }
      } else {
        if (money.editing) {
          const ex = (c.expenses || []).find(x => x.id === money.editing);
          if (ex) Object.assign(ex, { amount, date: mForm.date, note: mForm.note, category: mForm.category });
        } else {
          c.expenses = [{ id: uid(), amount, date: mForm.date, category: mForm.category, note: mForm.note }, ...(c.expenses || [])];
          logActivity(d, id, `Expense of ${inr(amount)} · ${mForm.category}`);
        }
      }
      touch(d, id);
    }, 'money');
    setMoney(null);
    toast(money.editing ? 'Updated' : 'Recorded');
  };

  const removeMoney = (kind: 'payment' | 'expense', mid: string) => {
    if (!isOwner) return;
    if (!confirm('Delete this entry?')) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c) return;
      if (kind === 'payment') c.payments = (c.payments || []).filter(p => p.id !== mid);
      else c.expenses = (c.expenses || []).filter(x => x.id !== mid);
    }, 'money');
    toast('Deleted');
  };

  const adjustBacklog = (delta: number) => {
    if (!canEdit) return;
    update(d => {
      const c = d.clients.find(x => x.id === id);
      if (!c) return;
      const next = Math.max(0, backlogOf(c) + delta);
      if (next === backlogOf(c)) return;
      c.backlog = next;
      logActivity(d, id, `Pending from earlier months set to ${next}`);
      touch(d, id);
    });
  };

  const logVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const day = today();
    if (lv.shotOn && lv.shotOn > day) return setLvError('The shoot date cannot be in the future.');
    if (lv.posted && lv.postedOn > day) return setLvError('The posted date cannot be in the future.');
    if (lv.posted && lv.shotOn && lv.postedOn < lv.shotOn) return setLvError('A video cannot be posted before it was shot.');
    let counted: 'backlog' | 'cycle' | undefined;
    update(d => {
      const now = new Date().toISOString();
      const vid = uid();
      const title = lv.title.trim() || `Video ${fmtDate(lv.shotOn || day)}`;
      d.content.unshift({ id: vid, clientId: id, title, stage: 'idea', assignee: '', createdAt: now, stageAt: now, stageLog: [{ stage: 'idea', at: now }] });
      counted = moveContentStage(d, vid, lv.posted ? 'posted' : 'shot', { shotOn: lv.shotOn || undefined, postedOn: lv.posted ? lv.postedOn : undefined });
      logActivity(d, id, `Video logged: ${title}`);
    });
    toast(counted === 'backlog' ? 'Video logged. Cleared 1 pending video from last month' : lv.posted ? 'Video logged as posted' : 'Shoot logged. Track it to posted from Work');
    setLogOpen(false);
    setLv({ title: '', shotOn: today(), posted: false, postedOn: today() });
    setLvError('');
  };

  const toggleTask = (tid: string) => {
    if (!canEdit) return;
    update(d => {
      const t = d.tasks.find(x => x.id === tid);
      if (!t) return;
      const done = t.status !== 'done';
      t.status = done ? 'done' : 'todo';
      t.doneAt = done ? new Date().toISOString() : undefined;
      logActivity(d, id, `${done ? 'Completed' : 'Reopened'} task: ${t.title}`);
      touch(d, id);
    });
  };

  const startEdit = () => {
    if (!canEdit) return;
    setForm({ ...client });
    setEditing(true);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Clients</Link>

      <div className="flex items-start gap-4">
        <Avatar name={client.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight truncate">{client.name}</h1>
            <HealthBadge health={client.health} />
          </div>
          <p className="text-sm text-muted-foreground mt-1">{[client.industry, client.city, client.owner && `owned by ${client.owner}`].filter(Boolean).join(' · ')}</p>
          {canPii && (
            <div className="mt-2 flex flex-wrap gap-2">
              {client.phone && <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1 text-xs rounded-full border px-2.5 py-1 hover:bg-muted"><Phone className="h-3 w-3" /> {client.phone}</a>}
              {client.instagram && <a href={`https://instagram.com/${client.instagram.replace('@', '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs rounded-full border px-2.5 py-1 hover:bg-muted"><ExternalLink className="h-3 w-3" /> {client.instagram}</a>}
              {client.contactName && <span className="text-xs rounded-full border px-2.5 py-1 text-muted-foreground">{client.contactName}</span>}
            </div>
          )}
        </div>
        {canEdit && <Button size="sm" onClick={startEdit}><Pencil className="h-3.5 w-3.5" /> Edit</Button>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Status</span>
        {canEdit ? (
          <Segmented<Client['status']>
            value={client.status}
            onChange={setStatus}
            options={STATUSES.map(s => ({ value: s, label: s === 'Churned' ? 'Churned · bin' : s }))}
          />
        ) : (
          <Badge>{client.status}</Badge>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">This cycle</p>
          <div className="flex items-center gap-2 mt-1">
            {canEdit && <button onClick={() => adjustPosted(-1)} aria-label="Correct count down" className="h-7 w-7 rounded-lg border flex items-center justify-center hover:bg-muted"><Minus className="h-3.5 w-3.5" /></button>}
            <p className="text-xl font-semibold tabular-nums flex-1 text-center">{client.videosPosted}<span className="text-muted-foreground text-sm">/{client.videosPromised}</span></p>
            {canEdit && <button onClick={() => adjustPosted(1)} aria-label="Correct count up" className="h-7 w-7 rounded-lg border flex items-center justify-center hover:bg-muted"><Plus className="h-3.5 w-3.5" /></button>}
          </div>
          <ProgressBar value={client.videosPosted} max={client.videosPromised} tone={client.health} className="mt-2" />
          <p className="text-[11px] text-muted-foreground mt-1.5">{gap > 0 ? `${gap} behind pace` : gap === 0 ? 'Exactly on pace' : `${-gap} ahead of pace`}</p>
          <p className="text-[11px] text-muted-foreground">Cycle {formatDay(pace.cycle.start)} – {formatDay(pace.cycle.end)} · {pace.daysLeft}d left</p>
          {backlogOf(client) > 0 && (
            <div className="mt-2 rounded-lg bg-red-soft px-2.5 py-1.5 text-[11px] text-red flex items-center justify-between gap-2">
              <span className="font-medium">{backlogOf(client)} pending from last month</span>
              {canEdit && (
                <span className="flex items-center gap-1">
                  <button onClick={() => adjustBacklog(-1)} aria-label="Reduce pending" className="h-5 w-5 rounded border border-red/30 flex items-center justify-center hover:bg-card"><Minus className="h-3 w-3" /></button>
                  <button onClick={() => adjustBacklog(1)} aria-label="Increase pending" className="h-5 w-5 rounded border border-red/30 flex items-center justify-center hover:bg-card"><Plus className="h-3 w-3" /></button>
                </span>
              )}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-1.5">Last shoot: {lastShootOn(data, id) ? fmtDate(lastShootOn(data, id)) : '—'} · Last post: {lastPostedOn(data, id) ? fmtDate(lastPostedOn(data, id)) : '—'}</p>
          {canEdit && <Button size="sm" className="mt-2 w-full" onClick={() => setLogOpen(true)}><Plus className="h-3.5 w-3.5" /> Log video</Button>}
        </Card>
        {canFees ? (
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Monthly fee</p>
            <p className="text-xl font-semibold tabular-nums mt-1">{client.monthlyFee ? inr(client.monthlyFee) : '—'}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Client since {fmtDate(client.onboardedOn, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          </Card>
        ) : (
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Client since</p>
            <p className="text-xl font-semibold mt-1">{fmtDate(client.onboardedOn, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Contact details hidden for Team</p>
          </Card>
        )}
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Last activity</p>
          <p className="text-xl font-semibold mt-1">{daysSince(client.lastActivityAt) === 0 ? 'Today' : `${daysSince(client.lastActivityAt)}d ago`}</p>
          <p className="text-[11px] text-muted-foreground mt-1">{fmtDate(client.lastActivityAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
        </Card>
        {isOwner && (
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Profit so far</p>
            <p className={`text-xl font-semibold tabular-nums mt-1 ${received - spent >= 0 ? 'text-green' : 'text-red'}`}>{inr(received - spent)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{inr(received)} in · {inr(spent)} out</p>
          </Card>
        )}
      </div>

      <Segmented<'overview' | 'work' | 'money' | 'activity'>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'work', label: 'Work', count: requests.length + content.length + tasks.length },
          ...(isOwner ? [{ value: 'money' as const, label: 'Money' }] : []),
          { value: 'activity', label: 'Activity', count: (client.activity || []).length },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <SectionTitle>Notes</SectionTitle>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{client.notes || 'No notes yet. Use Edit to add context the team should remember.'}</p>
          </Card>
          <Card className="p-5">
            <SectionTitle>Cycle history</SectionTitle>
            {(client.history || []).length === 0
              ? <p className="text-sm text-muted-foreground">History starts when this client&apos;s next cycle begins. The count resets on day {cycleStartDayOf(client)} of their month, not on the 1st.</p>
              : <div className="space-y-2">
                  {(client.history || []).map(h => {
                    const pct = h.promised > 0 ? Math.round((h.posted / h.promised) * 100) : 0;
                    return (
                      <div key={h.month} className="flex items-center gap-3 text-sm">
                        <span className="w-20 text-muted-foreground">{monthLabel(h.month)}</span>
                        <ProgressBar value={h.posted} max={h.promised} tone={pct >= 100 ? 'green' : pct >= 60 ? 'amber' : 'red'} className="flex-1" />
                        <span className="tabular-nums text-xs w-12 text-right">{h.posted}/{h.promised}</span>
                      </div>
                    );
                  })}
                </div>}
          </Card>
        </div>
      )}

      {tab === 'work' && (
        <div className="space-y-5">
          <section>
            <SectionTitle right={<Link href="/requests" className="text-xs text-muted-foreground hover:text-foreground">+ in Requests</Link>}>Requests</SectionTitle>
            {requests.length === 0 ? <EmptyState title="No requests logged" hint="Log calls and WhatsApp messages so nothing lives only in someone's memory." /> : (
              <Card>{requests.map(r => (
                <div key={r.id} className="px-4 py-3 border-b last:border-b-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm">{r.body}</p>
                    <Badge tone={r.status === 'done' ? 'green' : r.status === 'new' ? 'amber' : 'neutral'}>{r.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{r.channel} · {r.loggedBy} · {fmtDate(r.receivedAt, { day: 'numeric', month: 'short' })}</p>
                </div>
              ))}</Card>
            )}
          </section>
          <section>
            <SectionTitle right={<Link href="/content" className="text-xs text-muted-foreground hover:text-foreground">+ in Content</Link>}>Content</SectionTitle>
            {content.length === 0 ? <EmptyState title="No content in the pipeline" /> : (
              <Card>{content.map(item => (
                <div key={item.id} className="px-4 py-3 border-b last:border-b-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <span className="text-xs text-muted-foreground shrink-0">{item.assignee}</span>
                  </div>
                  <ContentDates item={item} canEdit={canEdit} onEdit={() => mover.editDates(item.id)} />
                  <div className="flex flex-wrap gap-1 mt-2">
                    {STAGES.map(s => (
                      <button
                        key={s}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => mover.requestMove(item.id, s)}
                        className={`text-[11px] px-2 py-1 rounded-full border ${item.stage === s ? 'bg-foreground text-background border-foreground' : canEdit ? 'hover:bg-muted' : 'opacity-60'}`}
                      >{s}</button>
                    ))}
                  </div>
                </div>
              ))}</Card>
            )}
          </section>
          <section>
            <SectionTitle right={<Link href="/tasks" className="text-xs text-muted-foreground hover:text-foreground">+ in Tasks</Link>}>Tasks</SectionTitle>
            {tasks.length === 0 ? <EmptyState title="No tasks for this client" /> : (
              <Card>{tasks.map(t => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0">
                  <button disabled={!canEdit} onClick={() => toggleTask(t.id)} className={`h-5 w-5 rounded-full border-2 shrink-0 ${t.status === 'done' ? 'bg-green border-green' : 'border-foreground/30'} ${!canEdit ? 'opacity-60' : ''}`} aria-label="Toggle task" />
                  <div className={`min-w-0 flex-1 ${t.status === 'done' ? 'line-through opacity-50' : ''}`}>
                    <p className="text-sm truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground">{t.assignee}{t.due ? ` · due ${fmtDate(t.due)}` : ''}</p>
                  </div>
                  <Badge>{t.priority}</Badge>
                </div>
              ))}</Card>
            )}
          </section>
        </div>
      )}

      {tab === 'money' && isOwner && (
        <div className="grid lg:grid-cols-2 gap-4">
          <MoneyList title="Payments received" total={received} tone="green" onAdd={() => openMoney('payment')} empty="No payments recorded yet."
            rows={(client.payments || []).map(p => ({ id: p.id, main: `${inr(p.amount)}${p.note ? ` · ${p.note}` : ''}`, sub: fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' }), onEdit: () => openMoney('payment', p), onDelete: () => removeMoney('payment', p.id) }))} />
          <MoneyList title="Expenses" total={spent} tone="red" onAdd={() => openMoney('expense')} empty="No expenses recorded yet."
            rows={(client.expenses || []).map(x => ({ id: x.id, main: `${inr(x.amount)} · ${x.category}${x.note ? ` · ${x.note}` : ''}`, sub: fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' }), onEdit: () => openMoney('expense', x), onDelete: () => removeMoney('expense', x.id) }))} />
        </div>
      )}

      {tab === 'activity' && (
        (client.activity || []).length === 0
          ? <EmptyState title="No activity yet" hint="Status changes, payments, posted videos and edits are recorded here automatically." />
          : <Card>{(client.activity || []).map(a => (
              <div key={a.id} className="flex items-start justify-between gap-3 px-4 py-3 border-b last:border-b-0 text-sm">
                <span>{a.text}</span>
                <span className="text-xs text-muted-foreground shrink-0">{fmtDate(a.at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              </div>
            ))}</Card>
      )}

      {mover.sheet}

      <Sheet open={logOpen} onClose={() => setLogOpen(false)} title="Log a video" footer={<><Button onClick={() => setLogOpen(false)}>Cancel</Button><Button form="log-video" type="submit" variant="primary">Save</Button></>}>
        <form id="log-video" onSubmit={logVideo} className="space-y-3">
          <p className="text-sm text-muted-foreground">Record a shoot, or a video that is already live. Dates are kept so shoot-to-post time can be tracked.</p>
          <Field label="Video title (optional)"><Input autoFocus value={lv.title} onChange={e => setLv({ ...lv, title: e.target.value })} placeholder="e.g. Nexon delivery reel" /></Field>
          <Field label="Shoot date"><Input type="date" max={today()} value={lv.shotOn} onChange={e => { setLv({ ...lv, shotOn: e.target.value }); setLvError(''); }} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lv.posted} onChange={e => setLv({ ...lv, posted: e.target.checked })} /> Already posted</label>
          {lv.posted && <Field label="Posted date"><Input type="date" required max={today()} value={lv.postedOn} onChange={e => { setLv({ ...lv, postedOn: e.target.value }); setLvError(''); }} /></Field>}
          {lvError && <p role="alert" className="text-sm text-red">{lvError}</p>}
        </form>
      </Sheet>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit client" footer={<><Button onClick={() => setEditing(false)}>Cancel</Button><Button form="edit-client" type="submit" variant="primary">Save changes</Button></>}>
        <form id="edit-client" onSubmit={saveEdit} className="space-y-3">
          <Field label="Name"><Input required value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Package"><Input value={form.package || ''} onChange={e => setForm({ ...form, package: e.target.value })} /></Field>
            <Field label="Videos / month"><Input type="number" min={1} value={form.videosPromised || 0} onChange={e => setForm({ ...form, videosPromised: +e.target.value })} /></Field>
            <Field label="Account owner">
              <Select value={form.owner || ''} onChange={e => setForm({ ...form, owner: e.target.value })}>
                <option value="">Unassigned</option>
                {data.team.map(m => <option key={m.id}>{m.name}</option>)}
              </Select>
            </Field>
            <Field label="Monthly fee (₹)"><Input type="number" min={0} value={form.monthlyFee || ''} onChange={e => setForm({ ...form, monthlyFee: +e.target.value })} /></Field>
            <Field label="Contact person"><Input value={form.contactName || ''} onChange={e => setForm({ ...form, contactName: e.target.value })} /></Field>
            <Field label="Phone"><Input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} inputMode="tel" /></Field>
            <Field label="Instagram"><Input value={form.instagram || ''} onChange={e => setForm({ ...form, instagram: e.target.value })} placeholder="@handle" /></Field>
            <Field label="Onboarded"><Input type="date" value={form.onboardedOn || ''} onChange={e => setForm({ ...form, onboardedOn: e.target.value })} /></Field>
            <Field label="Month starts on"><Input type="number" min={1} max={28} value={form.cycleStartDay ?? cycleStartDayOf(client)} onChange={e => setForm({ ...form, cycleStartDay: +e.target.value })} /></Field>
            <Field label="City"><Input value={form.city || ''} onChange={e => setForm({ ...form, city: e.target.value })} /></Field>
            <Field label="Industry"><Input value={form.industry || ''} onChange={e => setForm({ ...form, industry: e.target.value })} /></Field>
          </div>
          <Field label="Notes"><Textarea value={form.notes || ''} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} /></Field>
        </form>
      </Sheet>

      <Sheet open={!!money} onClose={() => setMoney(null)} title={money?.kind === 'expense' ? (money.editing ? 'Edit expense' : 'Add expense') : (money?.editing ? 'Edit payment' : 'Add payment')}
        footer={<><Button onClick={() => setMoney(null)}>Cancel</Button><Button form="money-form" type="submit" variant="primary">Save</Button></>}>
        <form id="money-form" onSubmit={saveMoney} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)"><Input required type="number" min={1} autoFocus value={mForm.amount} onChange={e => setMForm({ ...mForm, amount: e.target.value })} /></Field>
            <Field label="Date"><Input required type="date" value={mForm.date} onChange={e => setMForm({ ...mForm, date: e.target.value })} /></Field>
          </div>
          {money?.kind === 'expense' && (
            <Field label="Category">
              <Select value={mForm.category} onChange={e => setMForm({ ...mForm, category: e.target.value })}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Note"><Input value={mForm.note} onChange={e => setMForm({ ...mForm, note: e.target.value })} placeholder="Optional" /></Field>
        </form>
      </Sheet>
    </div>
  );
}

function MoneyList({ title, total, tone, onAdd, empty, rows }: { title: string; total: number; tone: 'green' | 'red'; onAdd: () => void; empty: string; rows: { id: string; main: string; sub: string; onEdit: () => void; onDelete: () => void }[] }) {
  return (
    <Card className="p-5">
      <SectionTitle right={<Button size="sm" onClick={onAdd}><Plus className="h-3.5 w-3.5" /> Add</Button>}>{title}</SectionTitle>
      <p className={`text-lg font-semibold tabular-nums mb-3 ${tone === 'green' ? 'text-green' : 'text-red'}`}>{inr(total)}</p>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
        <div className="space-y-1">
          {rows.map(r => (
            <div key={r.id} className="flex items-center gap-2 py-1.5 border-b last:border-b-0 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate">{r.main}</p>
                <p className="text-xs text-muted-foreground">{r.sub}</p>
              </div>
              <button onClick={r.onEdit} aria-label="Edit" className="h-8 w-8 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={r.onDelete} aria-label="Delete" className="h-8 w-8 rounded-lg hover:bg-red-soft flex items-center justify-center text-muted-foreground hover:text-red"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ContentDates({ item, canEdit, onEdit }: { item: import('@/lib/store').ContentItem; canEdit: boolean; onEdit: () => void }) {
  if (STAGES.indexOf(item.stage) < STAGES.indexOf('shot')) return null;
  const tat = turnaroundDays(item);
  const wait = waitingDays(item);
  const posted = postedDate(item);
  return (
    <p className="mt-1 text-[11px] text-muted-foreground">
      {item.shotOn ? `Shot ${fmtDate(item.shotOn)}` : 'Shoot date not set'}
      {posted ? ` · Posted ${fmtDate(posted)}` : ''}
      {tat !== undefined && <span className="text-green"> · {tat === 0 ? 'same day' : `${tat}d shoot to post`}</span>}
      {wait !== undefined && <span className={wait >= STUCK_AFTER_DAYS ? 'text-amber' : ''}> · waiting {wait}d since shoot</span>}
      {canEdit && <button type="button" onClick={onEdit} className="ml-2 underline hover:text-foreground">Edit dates</button>}
    </p>
  );
}
