"use client";

/* eslint @next/next/no-img-element: off -- local WebP photos, the transparent PNG logo, and the custom PNG icon family. */

import { useCallback, useEffect, useId, useMemo, useState, type ComponentType, type CSSProperties, type FormEvent, type ReactNode } from "react";

type BrandIconProps = { size?: number; className?: string };
function pngIcon(name: string): ComponentType<BrandIconProps> {
  return function VezaliPngIcon({ size = 18, className }: BrandIconProps) {
    const dimension = Math.min(128, Math.max(14, Math.round(size)));
    return <span className={`vezali-icon-frame${className ? ` ${className}` : ""}`} style={{ "--vezali-icon-frame-size": `${dimension}px` } as CSSProperties}><img className="vezali-icon-png" src={`/assets/icons/${name}.png`} width={dimension + 6} height={dimension + 6} alt="" aria-hidden="true" draggable={false} decoding="async" /></span>;
  };
}
const Activity = pngIcon("activity");
const ArrowRight = pngIcon("arrow-right");
const BarChart3 = pngIcon("bar-chart-3");
const Bell = pngIcon("bell");
const CalendarDays = pngIcon("calendar-days");
const Check = pngIcon("check");
const CheckCircle2 = pngIcon("check-circle-2");
const ChevronDown = pngIcon("chevron-down");
const ChevronLeft = pngIcon("chevron-left");
const ChevronRight = pngIcon("chevron-right");
const Clock3 = pngIcon("clock-3");
const Coffee = pngIcon("coffee");
const DoorOpen = pngIcon("door-open");
const FileClock = pngIcon("file-clock");
const LayoutDashboard = pngIcon("layout-dashboard");
const LogOut = pngIcon("log-out");
const MoreHorizontal = pngIcon("more-horizontal");
const Plus = pngIcon("plus");
const Search = pngIcon("search");
const Settings = pngIcon("settings");
const ShieldCheck = pngIcon("shield-check");
const Stethoscope = pngIcon("stethoscope");
const Trash2 = pngIcon("trash-2");
const Users = pngIcon("users");
const X = pngIcon("x");
const HomeIcon = pngIcon("home");

type Role = "client" | "professional" | "admin";
type Profile = { id: string; name: string; role: Role; roleLabel: string; subtitle: string; accent: string; professionalId?: string };
type ProfileOption = { id: string; name: string; role: Role; subtitle: string; accent: string };
type Service = { id: string; name: string; category: string; summary: string; durationMinutes: number; bufferMinutes: number; priceCents: number; resourceType: string; imagePath: string; cancelHours: number; professionalIds: string[] };
type Professional = { id: string; name: string; title: string; bio: string; accent: string; serviceIds: string[] };
type Appointment = { id: string; code: string; startsAt: string; endsAt: string; durationMinutes: number; bufferMinutes: number; status: string; serviceId: string; serviceName: string; professionalId: string; professionalName: string; professionalTitle: string; resourceId: string; resourceName: string; clientName: string; clientId?: string; clientPhone?: string; clientEmail?: string; priceCents: number; imagePath: string; cancelReason?: string };
type Slot = { startsAt: string; endsAt: string; professionalId: string; professionalName: string; resourceId: string; resourceName: string; durationMinutes: number; bufferMinutes: number };
type Notice = { id: string; profileId: string; profileName?: string; kind: string; title: string; message: string; startsAt?: string | null; waitlistId?: string | null; appointmentId?: string | null; readAt?: string | null; createdAt: string };
type WaitEntry = { id: string; profileId: string; clientName?: string; serviceId: string; serviceName: string; professionalId?: string | null; professionalName?: string | null; dateFrom: string; dateTo: string; preference: string; status: string; notifiedStartAt?: string | null };
type Availability = { id: number; professionalId: string; professionalName: string; weekday: number; startMinute: number; endMinute: number; enabled: boolean };
type Block = { id: string; professionalId?: string | null; professionalName?: string | null; resourceId?: string | null; resourceName?: string | null; startsAt: string; endsAt: string; kind: string; note: string };
type Resource = { id: string; name: string; resource_type: string; description: string };
type Boot = { profile: Profile | null; profiles: ProfileOption[]; services: Service[]; professionals: Professional[]; resources: Resource[]; appointments: Appointment[]; notifications: Notice[]; waitlist: WaitEntry[]; availability: Availability[]; blocks: Block[]; today: string; rules: { minLeadMinutes: number; maxAdvanceDays: number; cancelHours: number; slotStepMinutes: number } };
type Metric = { total: number; active: number; cancelled: number; noShow: number; cancellationRate: number; noShowRate: number; occupancy: number; projectedValue: number; capacityMinutes: number; occupiedMinutes: number; trend: Array<{ date: string; label: string; scheduled: number; cancelled: number }>; services: Array<{ name: string; count: number }> };
type Toast = { id: number; text: string; error?: boolean };
type BookingState = { step: number; serviceId: string; professionalId: string; date: string; selectedSlot: Slot | null; rebookingId: string | null; result: { code?: string; message?: string; startsAt?: string } | null };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(payload.error || "Não foi possível concluir a ação.");
  return payload as T;
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
function shiftDay(day: string, amount: number) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + amount));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}
function weekday(day: string, short = false) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: short ? "short" : "long", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");
}
function displayDate(day: string, format: "long" | "short" | "day" = "long") {
  const opts: Intl.DateTimeFormatOptions = format === "long"
    ? { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }
    : format === "short" ? { day: "2-digit", month: "short", timeZone: "UTC" } : { day: "2-digit", timeZone: "UTC" };
  return new Intl.DateTimeFormat("pt-BR", opts).format(new Date(`${day}T12:00:00Z`));
}
function dateTimeLabel(stamp: string) {
  const [day, time] = stamp.split(" ");
  return `${weekday(day, true)}, ${displayDate(day, "short")} · ${time}`;
}
function timeOf(stamp: string) { return stamp?.slice(11, 16) ?? ""; }
function wallMinute(stamp: string) {
  const [day, time] = stamp.split(" ");
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return Date.UTC(year, month - 1, date, hour, minute) / 60000;
}
function nowWallMinute() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (key: string) => parts.find((part) => part.type === key)?.value ?? "00";
  return Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")), Number(get("hour")), Number(get("minute"))) / 60000;
}
function currency(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
function statusLabel(status: string) {
  return ({ scheduled: "Agendado", confirmed: "Confirmado", completed: "Concluído", cancelled: "Cancelado", no_show: "Não compareceu" } as Record<string, string>)[status] ?? status;
}
function roleTitle(role: Role) { return ({ client: "Cliente", professional: "Profissional", admin: "Administração" } as const)[role]; }
function nextAppointments(items: Appointment[]) {
  const now = nowWallMinute();
  return items.filter((item) => ["scheduled", "confirmed"].includes(item.status) && wallMinute(item.startsAt) >= now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

const daysOfWeek = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function Avatar({ name, accent = "blue", size = "normal" }: { name: string; accent?: string; size?: "normal" | "large" }) {
  return <span className={`person-avatar ${accent} ${size === "large" ? "avatar-large" : ""}`} aria-hidden="true">{initials(name)}</span>;
}

function Status({ status }: { status: string }) {
  return <span className={`status-pill status-${status}`}>{statusLabel(status)}</span>;
}

function StatCard({ label, value, detail, icon: Icon, tone = "" }: { label: string; value: string | number; detail: string; icon: typeof CalendarDays; tone?: string }) {
  return <article className="stat-card">
    <div className="stat-top"><span className={`stat-icon ${tone}`}><Icon size={18} /></span><span className="small-caps">Atualizado agora</span></div>
    <p className="stat-label">{label}</p><div className="stat-value">{value}</div><div className="stat-foot">{detail}</div>
  </article>;
}

function OccupancyRing({ value }: { value: number }) {
  const circumference = 251.2;
  return <svg className="occupancy-ring" viewBox="0 0 100 100" role="img" aria-label={`Ocupação de ${value}%`}>
    <circle cx="50" cy="50" r="40" fill="none" stroke="#e7f0f4" strokeWidth="9" />
    <circle cx="50" cy="50" r="40" fill="none" stroke="#246f9b" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference - (circumference * value) / 100} transform="rotate(-90 50 50)" />
    <text x="50" y="55" textAnchor="middle" fill="#173b64" fontSize="17" fontWeight="700">{value}%</text>
  </svg>;
}

function TrendChart({ trend }: { trend: Metric["trend"] }) {
  const max = Math.max(1, ...trend.map((entry) => entry.scheduled + entry.cancelled));
  return <div className="chart-bars" aria-label="Atendimentos e cancelamentos por dia">
    {trend.map((entry) => {
      const height = (entry.scheduled + entry.cancelled) / max;
      const scheduledHeight = Math.max(entry.scheduled ? 8 : 0, height * 118 * (entry.scheduled / Math.max(1, entry.scheduled + entry.cancelled)));
      const cancelledHeight = Math.max(entry.cancelled ? 7 : 0, height * 118 * (entry.cancelled / Math.max(1, entry.scheduled + entry.cancelled)));
      return <div className="chart-column" key={entry.date}>
        <b>{entry.scheduled + entry.cancelled}</b>
        <div className="bar-area"><span className="chart-bar" style={{ height: `${scheduledHeight}px` }} /><span className="chart-bar accent" style={{ height: `${cancelledHeight}px` }} /></div>
        <span className="chart-day-label">{entry.label}</span>
      </div>;
    })}
  </div>;
}

function ServiceCard({ service, professionals, onBook, compact = false }: { service: Service; professionals: Professional[]; onBook: (id: string) => void; compact?: boolean }) {
  const names = professionals.filter((person) => service.professionalIds.includes(person.id)).map((person) => person.name.split(" ")[0]).join(", ");
  return <article className="service-card">
    <div className="service-photo-frame"><img className="service-photo" src={service.imagePath} alt={`Atendimento de ${service.name.toLowerCase()}`} loading="lazy" /></div>
    <div className="service-body">
      <span className="service-category">{service.category}</span>
      <h3>{service.name}</h3>
      <p>{service.summary}</p>
      <div className="service-meta"><span><Clock3 size={14} /> {service.durationMinutes} min</span><strong>{currency(service.priceCents)}</strong></div>
      <div className="service-footer"><small>{names || "Equipe Vezali"}</small><button className={`btn btn-small ${compact ? "btn-secondary" : "btn-primary"}`} onClick={() => onBook(service.id)}>{compact ? "Ver horário" : "Agendar"}<ArrowRight size={14} /></button></div>
    </div>
  </article>;
}

function AppointmentCard({ appointment, role, onStatus, onCancel, onReschedule, onHistory }: {
  appointment: Appointment; role: Role; onStatus: (id: string, action: string) => void;
  onCancel: (appointment: Appointment) => void; onReschedule: (appointment: Appointment) => void;
  onHistory: (appointment: Appointment) => void;
}) {
  const clientCanChange = wallMinute(appointment.startsAt) - nowWallMinute() >= 12 * 60;
  const canReschedule = role === "admin" || (role === "client" && clientCanChange);
  const canCancel = role === "admin" || (role === "client" && clientCanChange);
  const showClientName = role !== "client";
  return <article className="appointment-card">
    <div className="appointment-card-main">
      <div className="appointment-date-block"><strong>{timeOf(appointment.startsAt)}</strong><span>{displayDate(appointment.startsAt.slice(0, 10), "short")}</span></div>
      <div className="appointment-card-copy">
        <div className="appointment-card-title"><strong>{appointment.serviceName}</strong><Status status={appointment.status} /></div>
        <span>{showClientName ? appointment.clientName : appointment.professionalName} · {appointment.durationMinutes} min · {appointment.resourceName}</span>
        <small>Código {appointment.code} · {dateTimeLabel(appointment.startsAt)}</small>
      </div>
    </div>
    <div className="appointment-card-actions">
      {role === "client" && appointment.status === "scheduled" && <button className="btn btn-small btn-secondary" onClick={() => onStatus(appointment.id, "confirm")}>Confirmar</button>}
      {(role === "admin" || role === "professional") && appointment.status === "scheduled" && <button className="btn btn-small btn-secondary" onClick={() => onStatus(appointment.id, "confirm")}>Confirmar</button>}
      {(role === "admin" || role === "professional") && appointment.status === "confirmed" && <>
        <button className="btn btn-small btn-primary" onClick={() => onStatus(appointment.id, "completed")}>Concluir</button>
        <button className="btn btn-small btn-ghost" onClick={() => onStatus(appointment.id, "no_show")}>Não compareceu</button>
      </>}
      {canReschedule && ["scheduled", "confirmed"].includes(appointment.status) && <button className="btn btn-small btn-ghost" onClick={() => onReschedule(appointment)}>Reagendar</button>}
      {canCancel && ["scheduled", "confirmed"].includes(appointment.status) && <button className="btn btn-small btn-ghost cancel-action" onClick={() => onCancel(appointment)}>Cancelar</button>}
      <button className="btn btn-small btn-ghost" onClick={() => onHistory(appointment)}><FileClock size={14} /> Histórico</button>
      {role === "client" && !clientCanChange && ["scheduled", "confirmed"].includes(appointment.status) && <small className="policy-note">Alterações até 12h antes</small>}
    </div>
  </article>;
}

function LoginScreen({ boot, onChoose, onCreate, creating, onToast, onBackToSite }: { boot: Boot; onChoose: (id: string) => void; onCreate: (name: string, phone: string, email: string) => Promise<void>; creating: boolean; onToast: (text: string, error?: boolean) => void; onBackToSite: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [activeAccess, setActiveAccess] = useState<"client" | "team">("client");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const clients = boot.profiles.filter((profile) => profile.role === "client");
  const staff = boot.profiles.filter((profile) => profile.role !== "client");
  const activeProfiles = activeAccess === "client" ? clients : staff;
  async function submit(event: FormEvent) {
    event.preventDefault();
    try { await onCreate(name, phone, email); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível criar o perfil.", true); }
  }
  return <main className="login-screen">
    <section className="login-left">
      <div className="login-content">
        <div className="login-topline"><button className="login-back-link" onClick={onBackToSite}><ArrowRight size={15} /> Voltar ao site</button><img className="login-brand" src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /></div>
        {!showForm ? <>
          <div className="login-intro"><p className="login-eyebrow">Seu acesso ao Vezali</p><h1>Bom ter você por aqui.</h1><p className="login-lede">Escolha seu perfil para seguir para a agenda.</p></div>
          <div className="login-access-tabs" role="tablist" aria-label="Tipo de acesso">
            <button type="button" role="tab" aria-selected={activeAccess === "client"} aria-controls="login-profiles" className={activeAccess === "client" ? "active" : ""} onClick={() => setActiveAccess("client")}><Users size={18} /><span>Cliente</span><small>{clients.length}</small></button>
            <button type="button" role="tab" aria-selected={activeAccess === "team"} aria-controls="login-profiles" className={activeAccess === "team" ? "active" : ""} onClick={() => setActiveAccess("team")}><Stethoscope size={18} /><span>Equipe</span><small>{staff.length}</small></button>
          </div>
          <div className="login-profile-grid" id="login-profiles" role="tabpanel" aria-label={activeAccess === "client" ? "Perfis de cliente" : "Perfis da equipe"}>
            {activeProfiles.map((profile) => <button className="role-card" key={profile.id} onClick={() => onChoose(profile.id)}>
              <Avatar name={profile.name} accent={profile.accent} />
              <span className="role-card-copy"><small>{roleTitle(profile.role)}</small><strong>{profile.name}</strong><span>{profile.subtitle}</span></span><ArrowRight className="role-card-arrow" size={18} />
            </button>)}
            {activeProfiles.length === 0 && <p className="login-empty">Nenhum perfil disponível nesta categoria.</p>}
          </div>
          {activeAccess === "client" && <button className="login-create-link" onClick={() => setShowForm(true)}><span><Plus size={17} /> Criar perfil de cliente</span><ArrowRight size={16} /></button>}
        </> : <form className="login-form" onSubmit={submit}>
          <div className="login-form-head"><div><p className="login-eyebrow">Novo acesso</p><h1>Cadastre um cliente.</h1><p>Um perfil simples para entrar na agenda.</p></div><button className="close-btn" type="button" aria-label="Voltar aos perfis" onClick={() => setShowForm(false)}><X size={17} /></button></div>
          <div className="login-form-fields"><Field label="Nome" value={name} onChange={setName} required placeholder="Como devemos chamar você?" /><Field label="Telefone (opcional)" value={phone} onChange={setPhone} placeholder="(00) 00000-0000" /><Field label="E-mail (opcional)" type="email" value={email} onChange={setEmail} placeholder="voce@exemplo.com" /></div>
          <div className="login-form-actions"><button className="btn btn-secondary" type="button" onClick={() => setShowForm(false)}>Voltar</button><button className="btn btn-primary" type="submit" disabled={creating}>{creating ? "Criando perfil..." : "Criar e acessar"}<ArrowRight size={16} /></button></div>
        </form>}
      </div>
      <footer className="login-footer"><small>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</small></footer>
    </section>
    <aside className="login-photo" aria-label="Recepção de um espaço de cuidado">
      <img src="/assets/clinic-reception.webp" alt="Recepção contemporânea de um espaço de cuidado" />
      <div className="login-photo-copy"><p>VEZALI · AGENDA PROFISSIONAL</p><h2>A rotina encontra espaço para o cuidado.</h2><span>Serviços, pessoas e horários conectados em um só lugar.</span></div>
      <div className="login-photo-fibers" aria-hidden="true"><i /><i /><i /></div>
    </aside>
  </main>;
}

function LandingScreen({ onEnterDemo }: { onEnterDemo: () => void }) {
  return <main className="vezali-landing">
    <header className="vz-nav">
      <a className="vz-logo" href="#inicio" aria-label="Vezali, início da página"><img src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /></a>
      <nav aria-label="Navegação principal"><a href="#experiencia">A experiência</a><a href="#fluxo">Como funciona</a><a href="#equipe">Para sua equipe</a></nav>
      <button className="vz-nav-cta" onClick={onEnterDemo}>Acessar <ArrowRight size={16} /></button>
    </header>

    <section className="vz-hero" id="inicio" aria-labelledby="vz-title">
      <div className="vz-hero-copy">
        <p className="vz-kicker"><span /> Cuidado em sintonia com a sua rotina</p>
        <h1 id="vz-title">Sua agenda se conecta ao que <em>realmente importa.</em></h1>
        <p className="vz-hero-lede">Agendamentos, disponibilidade e atendimentos em um só fluxo — para clientes, profissionais e equipe.</p>
        <div className="vz-hero-actions"><button className="vz-primary" onClick={onEnterDemo}>Conhecer o Vezali <ArrowRight size={17} /></button><a href="#fluxo">Veja como funciona <span>↓</span></a></div>
        <div className="vz-hero-signature"><div className="vz-signature-lines"><i /><i /><i /></div><span>Mais clareza para organizar. Mais presença para atender.</span></div>
      </div>
      <div className="vz-hero-art" aria-label="Agenda organizada em um espaço de atendimento">
        <img className="vz-hero-photo" src="/assets/clinic-reception.webp" alt="Recepção contemporânea de um espaço de atendimento" loading="eager" fetchPriority="high" decoding="async" />
        <div className="vz-photo-caption"><span>VEZALI</span><i /><span>Agenda profissional</span></div>
        <article className="vz-agenda-card" aria-label="Exemplo de agenda da equipe">
          <div className="vz-agenda-top"><div><span>PRÓXIMOS ATENDIMENTOS</span><strong>Agenda da equipe</strong></div><span className="vz-agenda-icon"><CalendarDays size={17} /></span></div>
          <div className="vz-agenda-entry"><time>09:30</time><span className="vz-entry-mark" /><div><strong>Fisioterapia</strong><small>Profissional de movimento · Sala 1</small></div><CheckCircle2 size={17} /></div>
          <div className="vz-agenda-entry"><time>11:00</time><span className="vz-entry-mark sea" /><div><strong>Consulta nutricional</strong><small>Cliente demonstração · Sala 2</small></div><CheckCircle2 size={17} /></div>
          <div className="vz-agenda-bottom"><span><i /> Horários organizados</span><span>Ver agenda <ArrowRight size={13} /></span></div>
        </article>
        <div className="vz-float-card"><span className="vz-float-icon"><Clock3 size={17} /></span><span><small>Disponibilidade</small><strong>Fácil de acompanhar</strong></span></div>
        <div className="vz-orbit vz-orbit-one" /><div className="vz-orbit vz-orbit-two" />
      </div>
    </section>

    <section className="vz-audience" aria-label="Pessoas que usam o Vezali"><span>Uma rotina compartilhada</span><div><p><Users size={18} /> Clientes</p><i /><p><Stethoscope size={18} /> Profissionais</p><i /><p><BarChart3 size={18} /> Gestão</p></div></section>

    <section className="vz-experience" id="experiencia" aria-labelledby="vz-experience-title">
      <div className="vz-section-heading"><p className="vz-kicker"><span /> Uma experiência para cada pessoa</p><h2 id="vz-experience-title">A agenda acompanha o ritmo <em>de todo mundo.</em></h2><p>O mesmo espaço conecta quem marca, quem atende e quem coordena — com a informação certa em cada etapa.</p></div>
      <div className="vz-role-grid">
        <article className="vz-role-card vz-role-client"><span className="vz-role-index">01 / CLIENTE</span><span className="vz-role-icon"><CalendarDays size={21} /></span><h3>Encontrar um horário fica leve.</h3><p>Explore serviços e profissionais, escolha uma disponibilidade e acompanhe seus atendimentos.</p><a href="#fluxo">Da escolha ao agendamento <ArrowRight size={15} /></a></article>
        <article className="vz-role-card vz-role-pro"><span className="vz-role-index">02 / PROFISSIONAL</span><span className="vz-role-icon"><Clock3 size={21} /></span><h3>Seu dia, no ritmo certo.</h3><p>Visualize compromissos, organize sua disponibilidade e acompanhe mudanças na agenda.</p><a href="#equipe">Organização da rotina <ArrowRight size={15} /></a></article>
        <article className="vz-role-card vz-role-manage"><span className="vz-role-index">03 / GESTÃO</span><span className="vz-role-icon"><Activity size={21} /></span><h3>Uma visão que conecta.</h3><p>Acompanhe a operação, configure serviços e tenha mais clareza sobre o movimento da equipe.</p><a href="#equipe">Visibilidade para a equipe <ArrowRight size={15} /></a></article>
      </div>
    </section>

    <section className="vz-flow" id="fluxo" aria-labelledby="vz-flow-title">
      <div className="vz-flow-photo"><img src="/assets/nutrition-consultation.webp" alt="Profissional conversa com uma cliente durante um atendimento" loading="lazy" decoding="async" /><div className="vz-photo-note"><span><Check size={16} /></span><div><strong>Do serviço ao horário</strong><small>Um fluxo simples, sem ruído</small></div></div></div>
      <div className="vz-flow-copy"><p className="vz-kicker"><span /> Como funciona</p><h2 id="vz-flow-title">Menos etapas soltas. <em>Mais cuidado em cada encontro.</em></h2><p>Da primeira escolha ao acompanhamento, cada passo fica visível para quem precisa dele.</p>
        <ol className="vz-steps"><li><span>01</span><div><strong>Encontre o atendimento</strong><p>Veja os serviços, a duração e quem pode atender.</p></div></li><li><span>02</span><div><strong>Escolha o melhor horário</strong><p>Consulte os horários disponíveis e confirme sua escolha.</p></div></li><li><span>03</span><div><strong>Acompanhe sua agenda</strong><p>Consulte seus compromissos e avisos no próprio sistema.</p></div></li></ol>
      </div>
    </section>

    <section className="vz-team" id="equipe" aria-labelledby="vz-team-title">
      <div className="vz-team-copy"><p className="vz-kicker"><span /> Para profissionais e gestão</p><h2 id="vz-team-title">Uma equipe alinhada cuida melhor da rotina.</h2><p>Disponibilidade, atendimentos e mudanças ficam organizados em uma visão feita para o dia a dia.</p><ul><li><Check size={16} /> Agenda por profissional e período</li><li><Check size={16} /> Serviços, pausas e indisponibilidades</li><li><Check size={16} /> Indicadores para acompanhar a operação</li></ul></div>
      <div className="vz-team-visual"><div className="vz-team-rings" /><article className="vz-team-panel"><div className="vz-panel-head"><span className="vz-panel-icon"><CalendarDays size={17} /></span><div><small>VISÃO DA EQUIPE</small><strong>Uma agenda em movimento</strong></div><span className="vz-panel-dots">•••</span></div><div className="vz-panel-summary"><div><span>Seu dia, bem organizado</span><strong>Atendimentos por horário</strong></div><div className="vz-panel-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div></div><div className="vz-panel-row"><span className="vz-panel-dot" /><div><strong>Disponibilidade</strong><small>Horários e pausas configurados</small></div><CheckCircle2 size={17} /></div><div className="vz-panel-row"><span className="vz-panel-dot amber" /><div><strong>Acompanhamento</strong><small>Confirmações e alterações visíveis</small></div><CheckCircle2 size={17} /></div></article><span className="vz-team-note"><Bell size={15} /> Avisos dentro do sistema</span></div>
    </section>

    <section className="vz-last-call" aria-labelledby="vz-last-title"><div className="vz-last-mark"><span className="vz-signature-lines"><i /><i /><i /></span></div><div><p className="vz-kicker"><span /> Conheça o Vezali por dentro</p><h2 id="vz-last-title">Sua próxima etapa começa com uma agenda mais clara.</h2><p>Explore as rotinas de cliente, profissional e gestão.</p></div><button className="vz-primary" onClick={onEnterDemo}>Acessar a plataforma <ArrowRight size={17} /></button></section>

    <footer className="vz-footer"><a className="vz-footer-brand" href="#inicio" aria-label="Voltar ao início"><img src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /><span>Agenda profissional com mais clareza.</span></a><p>Demonstração: use apenas dados fictícios. Pagamentos e mensagens externas não estão ativos.</p><small>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</small></footer>
  </main>;
}

function Field({ label, value, onChange, type = "text", required = false, placeholder, min, max, step }: {
  label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string; min?: string; max?: string; step?: string;
}) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><input id={id} className="field-input" type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} placeholder={placeholder} min={min} max={max} step={step} /></div>;
}

function AppShell({ profile, profiles, section, setSection, unread, onSwitch, onLogout, onBackToSite, onSearch, search, children }: {
  profile: Profile; profiles: ProfileOption[]; section: string; setSection: (section: string) => void; unread: number;
  onSwitch: (id: string) => void; onLogout: () => void; onBackToSite: () => void; onSearch: (value: string) => void; search: string; children: ReactNode;
}) {
  const [profileMenu, setProfileMenu] = useState(false);
  const [moreMenu, setMoreMenu] = useState(false);
  const navItems = useMemo(() => {
    const all = profile.role === "client" ? [
      { id: "home", label: "Início", icon: HomeIcon }, { id: "booking", label: "Agendar", icon: CalendarDays }, { id: "appointments", label: "Atendimentos", icon: Clock3 }, { id: "waitlist", label: "Lista de espera", icon: Users }, { id: "notifications", label: "Avisos", icon: Bell },
    ] : profile.role === "professional" ? [
      { id: "home", label: "Resumo", icon: LayoutDashboard }, { id: "agenda", label: "Agenda", icon: CalendarDays }, { id: "availability", label: "Disponibilidade", icon: Settings }, { id: "notifications", label: "Avisos", icon: Bell },
    ] : [
      { id: "home", label: "Visão geral", icon: LayoutDashboard }, { id: "agenda", label: "Agenda", icon: CalendarDays }, { id: "appointments", label: "Atendimentos", icon: Clock3 }, { id: "services", label: "Serviços", icon: Stethoscope }, { id: "availability", label: "Disponibilidade", icon: Settings }, { id: "waitlist", label: "Lista de espera", icon: Users }, { id: "metrics", label: "Indicadores", icon: BarChart3 }, { id: "notifications", label: "Avisos internos", icon: Bell },
    ];
    return all;
  }, [profile.role]);
  const visibleMobile = navItems.slice(0, 4);
  const remainingMobile = navItems.slice(4);
  function changeProfile(id: string) { setProfileMenu(false); onSwitch(id); }
  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand-lockup" onClick={onBackToSite} aria-label="Voltar para o site do Vezali"><img src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /></button>
      <div className="workspace-chip"><span className="workspace-dot" /> Centro Vezali</div>
      <div><p className="side-group-label">Espaço de trabalho</p><nav className="side-nav">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-btn ${section === id ? "active" : ""}`} onClick={() => setSection(id)}><Icon size={17} />{label}{id === "notifications" && unread > 0 && <span className="nav-count">{unread}</span>}</button>)}
      </nav></div>
      <div className="sidebar-spacer" />
      <div className="sidebar-foot"><small>Desenvolvido por<br />LMX Soluções Digitais/Segundo Almeida</small></div>
    </aside>
    <main className="app-main">
      <header className="topbar">
        <button className="topbar-mobile-brand" onClick={onBackToSite} aria-label="Voltar para o site do Vezali"><img src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /></button>
        <label className="topbar-search"><Search size={16} /><input aria-label="Buscar na agenda" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Buscar atendimento, serviço..." /></label>
        <div className="topbar-right"><span className="topbar-date">{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date())}</span>
          <button className="icon-btn" aria-label={`Avisos${unread ? `, ${unread} não lidos` : ""}`} onClick={() => setSection("notifications")}><Bell size={17} />{unread > 0 && <span className="notification-dot" />}</button>
          <div className="profile-menu-wrap"><button className="profile-trigger" onClick={() => setProfileMenu((open) => !open)} aria-expanded={profileMenu}><Avatar name={profile.name} accent={profile.accent} /><span className="profile-trigger-copy"><strong>{profile.name}</strong><span>{profile.roleLabel}</span></span><ChevronDown size={15} /></button>
            {profileMenu && <div className="profile-menu"><strong>Trocar perfil</strong>{profiles.map((option) => <button key={option.id} onClick={() => changeProfile(option.id)}><Avatar name={option.name} accent={option.accent} /><span><b>{option.name}</b><small>{roleTitle(option.role)}</small></span></button>)}<div className="profile-menu-divider" /><button className="logout-option" onClick={onLogout}><LogOut size={15} /> Sair</button></div>}
          </div>
        </div>
      </header>
      {children}
    </main>
    <nav className="mobile-nav" aria-label="Navegação principal">
      {visibleMobile.map(({ id, label, icon: Icon }) => <button key={id} className={section === id ? "active" : ""} onClick={() => setSection(id)}><Icon />{label}</button>)}
      {remainingMobile.length > 0 && <button className={moreMenu ? "active" : ""} onClick={() => setMoreMenu((open) => !open)}><MoreHorizontal />Mais</button>}
      {moreMenu && <div className="mobile-more">{remainingMobile.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setSection(id); setMoreMenu(false); }}><Icon size={17} />{label}</button>)}</div>}
    </nav>
  </div>;
}

function PageTitle({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="page-title-row"><div><p className="eyebrow">{eyebrow}</p><h1 className="page-title">{title}</h1><p className="page-subtitle">{subtitle}</p></div>{action && <div className="title-actions">{action}</div>}</div>;
}

function HomeScreen({ boot, metrics, onBook, onStatus, onCancel, onReschedule, onHistory, onSection }: {
  boot: Boot; metrics: Metric | null; onBook: (id?: string) => void; onStatus: (id: string, action: string) => void;
  onCancel: (appointment: Appointment) => void; onReschedule: (appointment: Appointment) => void; onHistory: (appointment: Appointment) => void; onSection: (section: string) => void;
}) {
  const profile = boot.profile!;
  const upcoming = nextAppointments(boot.appointments);
  const first = upcoming[0];
  const todayAppointments = boot.appointments.filter((item) => item.startsAt.slice(0, 10) === boot.today && !["cancelled", "completed", "no_show"].includes(item.status));
  const display = (items: Appointment[]) => items.slice(0, 3).map((item) => <AppointmentCard key={item.id} appointment={item} role={profile.role} onStatus={onStatus} onCancel={onCancel} onReschedule={onReschedule} onHistory={onHistory} />);
  if (profile.role === "client") return <div className="page-wrap">
    <PageTitle eyebrow="Área do cliente" title={`Olá, ${profile.name.split(" ")[0]}.`} subtitle="Veja seus próximos horários ou escolha um novo atendimento." action={<button className="btn btn-primary" onClick={() => onBook()}><Plus size={16} /> Agendar atendimento</button>} />
    <section className="hero-booking">
      <div className="hero-copy"><p className="eyebrow">Seu tempo, bem cuidado</p><h2>Um bom encontro começa com um horário que funciona.</h2><p>Escolha o serviço, a pessoa profissional e um horário realmente disponível.</p><button className="btn btn-amber" onClick={() => onBook()}>Encontrar horário <ArrowRight size={16} /></button></div>
      <div className="hero-media"><img src="/assets/consultation-room.webp" alt="Sala de atendimento iluminada" /></div>
    </section>
    <div className="client-dashboard-grid">
      <section className="surface client-next-panel"><div className="surface-head"><div><h2>Seu próximo atendimento</h2><p>Confirmações e mudanças aparecem por aqui.</p></div><button className="btn btn-ghost btn-small" onClick={() => onSection("appointments")}>Ver agenda</button></div>
        {first ? <div className="next-appointment-card"><div className="next-date-bubble"><span>{weekday(first.startsAt.slice(0, 10), true)}</span><strong>{displayDate(first.startsAt.slice(0, 10), "day")}</strong></div><div className="next-appointment-copy"><Status status={first.status} /><h3>{first.serviceName}</h3><p>{first.professionalName} · {timeOf(first.startsAt)} · {first.durationMinutes} minutos</p><span>Código {first.code} · {first.resourceName}</span></div><button className="icon-btn" aria-label="Ver detalhes do próximo atendimento" onClick={() => onHistory(first)}><ArrowRight size={16} /></button></div> : <div className="empty-state"><CalendarDays size={25} /><strong>Sem horário marcado ainda</strong><span>Encontre um atendimento e escolha o horário que combina com você.</span><button className="btn btn-primary" onClick={() => onBook()}>Escolher horário</button></div>}
      </section>
      <section className="surface client-tip"><span className="stat-icon amber"><Bell size={18} /></span><p className="eyebrow">Avisos no sistema</p><h3>Sem mensagens fora daqui.</h3><p>Confirmações, alterações e oportunidades da lista de espera ficam nesta área.</p><button className="btn btn-ghost btn-small" onClick={() => onSection("notifications")}>Abrir avisos <ArrowRight size={14} /></button></section>
    </div>
    <div className="surface-head service-section-heading"><div><h2>Explore os serviços</h2><p>Opções com duração, valores e profissionais disponíveis.</p></div><button className="btn btn-ghost btn-small" onClick={() => onBook()}>Ver catálogo completo</button></div>
    <div className="service-grid">{boot.services.slice(0, 3).map((service) => <ServiceCard key={service.id} service={service} professionals={boot.professionals} onBook={onBook} compact />)}</div>
  </div>;

  if (profile.role === "professional") return <div className="page-wrap">
    <PageTitle eyebrow="Área profissional" title={`Bom dia, ${profile.name.split(" ")[0]}.`} subtitle="Sua agenda do dia, com os horários e atualizações mais recentes." action={<button className="btn btn-primary" onClick={() => onSection("agenda")}><CalendarDays size={16} /> Abrir agenda</button>} />
    <div className="stat-grid"><StatCard label="Atendimentos hoje" value={todayAppointments.length} detail="Na sua agenda" icon={CalendarDays} /><StatCard label="Aguardando confirmação" value={boot.appointments.filter((item) => item.status === "scheduled").length} detail="Atualize o status quando necessário" icon={Clock3} tone="amber" /><StatCard label="Próximo horário" value={first ? timeOf(first.startsAt) : "—"} detail={first ? first.clientName : "Agenda livre"} icon={Activity} tone="soft-blue" /><StatCard label="Indisponibilidades" value={boot.blocks.filter((item) => item.professionalId === profile.professionalId).length} detail="Bloqueios futuros registrados" icon={DoorOpen} tone="soft-red" /></div>
    <div className="dashboard-grid"><section className="surface"><div className="surface-head"><div><h2>Hoje na sua agenda</h2><p>{displayDate(boot.today)} · horários em fuso local</p></div><button className="btn btn-ghost btn-small" onClick={() => onSection("agenda")}>Ver semana</button></div>{todayAppointments.length ? <div className="appointment-list">{display(todayAppointments)}</div> : <div className="empty-state"><CalendarDays size={24} /><strong>Um dia com espaço</strong><span>Nenhum atendimento está marcado para hoje.</span></div>}</section><section className="surface"><div className="surface-head"><div><h2>Agenda próxima</h2><p>Seus próximos compromissos</p></div></div>{upcoming.slice(0, 4).length ? <div className="timeline">{upcoming.slice(0, 4).map((item) => <button className="timeline-item" key={item.id} onClick={() => onHistory(item)}><span className="timeline-time">{timeOf(item.startsAt)}</span><div className="timeline-card"><strong>{item.clientName} · {item.serviceName}</strong><span>{dateTimeLabel(item.startsAt)} · {item.resourceName}</span><small>Abrir histórico e detalhes <ArrowRight size={13} /></small></div></button>)}</div> : <div className="empty-state"><Clock3 size={24} /><strong>Sem próximos atendimentos</strong></div>}</section></div>
    <div className="section-spacer" />
    <section className="surface"><div className="surface-head"><div><h2>Atendimentos recentes</h2><p>Marque confirmações, conclusões ou ausências na própria agenda.</p></div><button className="btn btn-secondary btn-small" onClick={() => onSection("availability")}>Gerir disponibilidade</button></div>{boot.appointments.length ? <div className="appointment-list">{display(boot.appointments.slice(0, 4))}</div> : <div className="empty-state"><span>Sem atendimentos para mostrar.</span></div>}</section>
  </div>;

  const metric = metrics;
  return <div className="page-wrap">
    <PageTitle eyebrow="Painel de gestão" title="Agenda em movimento." subtitle="Acompanhe horários, ocupação e as mudanças que precisam de atenção." action={<button className="btn btn-primary" onClick={() => onSection("agenda")}><CalendarDays size={16} /> Abrir agenda</button>} />
    <div className="stat-grid"><StatCard label="Atendimentos no período" value={metric?.total ?? "—"} detail="Janela móvel de sete dias" icon={CalendarDays} /><StatCard label="Ocupação da equipe" value={`${metric?.occupancy ?? 0}%`} detail="Tempo marcado sobre capacidade" icon={Activity} tone="soft-blue" /><StatCard label="Cancelamentos" value={`${metric?.cancellationRate ?? 0}%`} detail={`${metric?.cancelled ?? 0} no período`} icon={Clock3} tone="amber" /><StatCard label="Não compareceu" value={metric?.noShow ?? 0} detail={`${metric?.noShowRate ?? 0}% dos horários`} icon={Users} tone="soft-red" /></div>
    <div className="dashboard-grid"><section className="surface"><div className="surface-head"><div><h2>Ritmo da semana</h2><p>Atendimentos e cancelamentos por dia.</p></div><button className="btn btn-ghost btn-small" onClick={() => onSection("metrics")}>Mais indicadores</button></div>{metric ? <><TrendChart trend={metric.trend} /><div className="chart-legend"><span className="legend-dot">Agendados</span><span className="legend-dot amber">Cancelados</span></div></> : <div className="empty-state"><span>Carregando indicadores…</span></div>}</section>
      <section className="surface"><div className="surface-head"><div><h2>Ocupação da agenda</h2><p>Período de sete dias · disponibilidade configurada</p></div></div><div className="occupancy-wrap"><OccupancyRing value={metric?.occupancy ?? 0} /><div className="occupancy-copy"><strong>{metric ? `${metric.occupancy}%` : "—"}</strong><span>{metric ? `${Math.round(metric.occupiedMinutes / 60)}h marcadas de ${Math.round(metric.capacityMinutes / 60)}h disponíveis.` : "Calculando capacidade e duração."}</span></div></div><div className="separator" /><div className="callout"><ShieldCheck size={16} /><span>Avisos e confirmações ficam dentro do sistema.</span></div></section></div>
    <section className="surface overview-agenda"><div className="surface-head"><div><h2>Próximos atendimentos</h2><p>Uma visão rápida do que vem pela frente.</p></div><button className="btn btn-secondary btn-small" onClick={() => onSection("appointments")}>Ver atendimentos</button></div>{boot.appointments.length ? <div className="appointment-list">{display(nextAppointments(boot.appointments).slice(0, 4))}</div> : <div className="empty-state"><span>Sem próximos horários.</span></div>}</section>
  </div>;
}

function BookingScreen({ boot, booking, setBooking, onToast, onRefresh, onAppointments, search }: {
  boot: Boot; booking: BookingState; setBooking: (value: BookingState) => void; onToast: (text: string, error?: boolean) => void; onRefresh: () => Promise<void>; onAppointments: () => void; search: string;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadedSlotsKey, setLoadedSlotsKey] = useState("");
  const [loadingSave, setLoadingSave] = useState(false);
  const [waitPreference, setWaitPreference] = useState("any");
  const [waitProfessional, setWaitProfessional] = useState(booking.professionalId);
  const services = boot.services.filter((service) => !search || `${service.name} ${service.category} ${service.summary}`.toLowerCase().includes(search.toLowerCase()));
  const selectedService = boot.services.find((service) => service.id === booking.serviceId);
  const eligible = boot.professionals.filter((person) => selectedService?.professionalIds.includes(person.id));
  const slotsKey = booking.step >= 2 && booking.serviceId && booking.date ? `${booking.serviceId}|${booking.date}|${booking.professionalId}` : "";
  const loadingSlots = Boolean(slotsKey && slotsKey !== loadedSlotsKey);
  useEffect(() => {
    if (!slotsKey) return;
    let active = true;
    const [serviceId, date, professionalId] = slotsKey.split("|");
    const params = new URLSearchParams({ serviceId, date });
    if (professionalId && professionalId !== "any") params.set("professionalId", professionalId);
    api<{ slots: Slot[] }>(`slots?${params}`).then((result) => { if (active) { setSlots(result.slots); setLoadedSlotsKey(slotsKey); } }).catch((error) => { if (active) { setSlots([]); setLoadedSlotsKey(slotsKey); onToast(error.message, true); } });
    return () => { active = false; };
  }, [slotsKey, onToast]);
  function change(patch: Partial<BookingState>) {
    const criteriaChanged = (patch.serviceId !== undefined && patch.serviceId !== booking.serviceId)
      || (patch.professionalId !== undefined && patch.professionalId !== booking.professionalId)
      || (patch.date !== undefined && patch.date !== booking.date);
    setBooking({ ...booking, ...patch, ...(criteriaChanged ? { selectedSlot: null } : {}) });
  }
  async function submitBooking() {
    if (!booking.selectedSlot || !selectedService) return;
    setLoadingSave(true);
    try {
      let result: { code?: string; message?: string; startsAt?: string };
      if (booking.rebookingId) {
        result = await api(`/appointments/${booking.rebookingId}`, "PATCH", { action: "reschedule", date: booking.date, startsAt: booking.selectedSlot.startsAt, professionalId: booking.selectedSlot.professionalId });
        result.message = "Seu atendimento foi reagendado.";
      } else {
        result = await api("appointments", "POST", { serviceId: booking.serviceId, professionalId: booking.selectedSlot.professionalId, startsAt: booking.selectedSlot.startsAt });
      }
      change({ step: 3, result });
      onToast(result.message || "Horário confirmado.");
      await onRefresh();
    } catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível reservar o horário.", true); }
    finally { setLoadingSave(false); }
  }
  async function joinWaitlist() {
    if (!selectedService) return;
    setLoadingSave(true);
    try {
      const result = await api<{ message: string }>("waitlist", "POST", { serviceId: selectedService.id, professionalId: waitProfessional || null, dateFrom: booking.date, dateTo: shiftDay(booking.date, 7), preference: waitPreference });
      onToast(result.message); await onRefresh(); onAppointments();
    } catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível entrar na lista.", true); }
    finally { setLoadingSave(false); }
  }
  if (booking.step === 3 && booking.result) return <div className="page-wrap"><PageTitle eyebrow="Tudo certo" title="Horário atualizado." subtitle="A confirmação e os avisos ficam disponíveis dentro do Vezali." />
    <section className="booking-confirmed"><span className="booking-check"><CheckCircle2 size={29} /></span><h2>{booking.rebookingId ? "Agendamento reagendado" : "Pedido de horário recebido"}</h2><p>{booking.result.message || "O horário foi registrado na agenda."}</p>{booking.result.code && <span className="confirmation-code">{booking.result.code}</span>}<p className="confirmation-datetime">{booking.selectedSlot && dateTimeLabel(booking.selectedSlot.startsAt)}</p><div className="inline-actions center-actions"><button className="btn btn-primary" onClick={onAppointments}>Ver meus atendimentos</button><button className="btn btn-secondary" onClick={() => setBooking({ step: 1, serviceId: "", professionalId: "any", date: shiftDay(boot.today, 1), selectedSlot: null, rebookingId: null, result: null })}>Novo agendamento</button></div></section>
  </div>;

  return <div className="page-wrap">
    <PageTitle eyebrow="Agendamento" title={booking.rebookingId ? "Escolha um novo horário." : "Encontre seu horário."} subtitle="A disponibilidade é recalculada antes da confirmação e validada novamente no servidor." action={booking.rebookingId ? <button className="btn btn-secondary" onClick={() => setBooking({ ...booking, step: 1, rebookingId: null, selectedSlot: null })}>Sair do reagendamento</button> : undefined} />
    <div className="booking-stepper"><Step active={booking.step >= 1} done={booking.step > 1} number="1" label="Serviço" /><span className="step-line" /><Step active={booking.step >= 2} done={booking.step > 2} number="2" label="Horário" /><span className="step-line" /><Step active={booking.step >= 3} done={booking.result !== null} number="3" label="Confirmar" /></div>
    {booking.step === 1 && <><div className="surface-head"><div><h2>Escolha o atendimento</h2><p>Duração e valor ficam visíveis em cada opção.</p></div></div><div className="booking-service-list">{services.map((service) => <button key={service.id} className={`booking-service ${booking.serviceId === service.id ? "selected" : ""}`} onClick={() => change({ serviceId: service.id, professionalId: "any" })}><span className="booking-photo-frame"><img src={service.imagePath} alt="" loading="lazy" /></span><span className="booking-service-copy"><strong>{service.name}</strong><span>{service.category} · {service.durationMinutes} min</span><em>{currency(service.priceCents)}</em></span></button>)}</div>{services.length === 0 && <div className="empty-state"><span>Nenhum serviço combina com a busca.</span></div>}<div className="booking-next-row"><button className="btn btn-primary" disabled={!selectedService} onClick={() => change({ step: 2, professionalId: booking.professionalId || "any", date: booking.date || shiftDay(boot.today, 1) })}>Escolher horário <ArrowRight size={16} /></button></div></>}
    {booking.step === 2 && selectedService && <div className="booking-layout"><section className="surface booking-panel"><div className="surface-head"><div><h2>Quando funciona para você?</h2><p>Horários livres para {selectedService.name}.</p></div><button className="btn btn-ghost btn-small" onClick={() => change({ step: 1 })}><ChevronLeft size={15} /> Trocar serviço</button></div>
      <div className="booking-date-row"><div className="field"><label>Data</label><input className="field-input" type="date" value={booking.date} min={boot.today} max={shiftDay(boot.today, 60)} onChange={(event) => change({ date: event.target.value, selectedSlot: null })} /></div><div className="field"><label>Profissional</label><select className="field-select" value={booking.professionalId || "any"} onChange={(event) => { change({ professionalId: event.target.value, selectedSlot: null }); setWaitProfessional(event.target.value === "any" ? "" : event.target.value); }}><option value="any">Qualquer profissional disponível</option>{eligible.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.title}</option>)}</select></div></div>
      <div className="slot-heading"><div><h3>Horários disponíveis</h3><span>{displayDate(booking.date, "long")}</span></div><button className="btn btn-ghost btn-small" onClick={() => change({ date: shiftDay(booking.date, 1), selectedSlot: null })}>Próximo dia <ChevronRight size={14} /></button></div>
      {loadingSlots ? <div className="empty-state"><span className="loading-mark" /><span>Atualizando disponibilidade…</span></div> : slots.length ? <div className="slot-grid">{slots.map((slot) => <button key={`${slot.startsAt}-${slot.professionalId}`} className={`slot-button ${booking.selectedSlot?.startsAt === slot.startsAt && booking.selectedSlot.professionalId === slot.professionalId ? "selected" : ""}`} onClick={() => change({ selectedSlot: slot })}>{timeOf(slot.startsAt)}<span>{booking.professionalId === "any" ? slot.professionalName.split(" ")[0] : `${slot.durationMinutes} min`}</span></button>)}</div> : <div className="no-slots"><span className="waitlist-icon"><Clock3 size={18} /></span><div><strong>Não há horários livres nessa combinação.</strong><p>Entre na lista de espera e veja os avisos por aqui quando a agenda abrir uma vaga.</p></div></div>}
      {!loadingSlots && slots.length === 0 && <div className="waitlist-inline"><div className="field"><label>Preferência</label><select className="field-select" value={waitPreference} onChange={(event) => setWaitPreference(event.target.value)}><option value="any">Qualquer período</option><option value="morning">Manhã</option><option value="afternoon">Tarde</option></select></div><button className="btn btn-secondary" onClick={joinWaitlist} disabled={loadingSave}><Bell size={15} /> {loadingSave ? "Registrando..." : "Entrar na lista de espera"}</button></div>}
      <div className="booking-next-row"><button className="btn btn-primary" disabled={!booking.selectedSlot} onClick={() => change({ step: 3 })}>Revisar escolha <ArrowRight size={16} /></button></div>
    </section><aside className="surface booking-summary"><div className="summary-image-frame"><img className="summary-image" src={selectedService.imagePath} alt={`Imagem de ${selectedService.name}`} /></div><div className="summary-inner"><p className="eyebrow">Resumo do atendimento</p><h3>{selectedService.name}</h3><div className="summary-line"><span>Duração</span><strong>{selectedService.durationMinutes} min</strong></div><div className="summary-line"><span>Intervalo</span><strong>{selectedService.bufferMinutes} min entre atendimentos</strong></div><div className="summary-line"><span>Valor</span><strong>{currency(selectedService.priceCents)}</strong></div>{booking.selectedSlot && <><div className="summary-line"><span>Profissional</span><strong>{booking.selectedSlot.professionalName}</strong></div><div className="summary-line"><span>Data e horário</span><strong>{dateTimeLabel(booking.selectedSlot.startsAt)}</strong></div><div className="summary-line"><span>Espaço</span><strong>{booking.selectedSlot.resourceName}</strong></div></>}<p className="field-help">Cancelamento e reagendamento até {selectedService.cancelHours}h antes do horário.</p></div></aside></div>}
    {booking.step === 3 && selectedService && booking.selectedSlot && <div className="booking-layout"><section className="surface booking-panel"><div className="surface-head"><div><h2>Revise antes de confirmar</h2><p>A reserva só será criada após a validação de disponibilidade.</p></div><button className="btn btn-ghost btn-small" onClick={() => change({ step: 2 })}><ChevronLeft size={15} /> Voltar</button></div><div className="booking-review"><div className="review-service"><div className="review-photo-frame"><img src={selectedService.imagePath} alt="" /></div><div><span className="service-category">{selectedService.category}</span><h3>{selectedService.name}</h3><p>{selectedService.durationMinutes} minutos · {currency(selectedService.priceCents)}</p></div></div><div className="review-details"><div><span>Data</span><strong>{displayDate(booking.date, "long")}</strong></div><div><span>Horário</span><strong>{timeOf(booking.selectedSlot.startsAt)}</strong></div><div><span>Profissional</span><strong>{booking.selectedSlot.professionalName}</strong></div><div><span>Espaço</span><strong>{booking.selectedSlot.resourceName}</strong></div></div><div className="callout amber"><Clock3 size={16} /><span>Você pode cancelar ou reagendar até {selectedService.cancelHours} horas antes. A confirmação e os avisos ficam dentro do Vezali.</span></div><button className="btn btn-primary confirm-booking" onClick={submitBooking} disabled={loadingSave}>{loadingSave ? "Validando disponibilidade..." : booking.rebookingId ? "Confirmar novo horário" : "Confirmar agendamento"}<Check size={16} /></button></div></section><aside className="surface summary-mini"><span className="stat-icon"><ShieldCheck size={18} /></span><h3>Horário validado no servidor</h3><p>A agenda, o profissional e o recurso são conferidos novamente antes de gravar a reserva.</p></aside></div>}
  </div>;
}

function Step({ active, done, number, label }: { active: boolean; done: boolean; number: string; label: string }) { return <span className={`step-indicator ${active ? "active" : ""} ${done ? "done" : ""}`}><b>{done ? <Check size={13} /> : number}</b>{label}</span>; }

function AppointmentsScreen({ boot, search, onStatus, onCancel, onReschedule, onHistory }: {
  boot: Boot; search: string; onStatus: (id: string, action: string) => void; onCancel: (appointment: Appointment) => void;
  onReschedule: (appointment: Appointment) => void; onHistory: (appointment: Appointment) => void;
}) {
  const [filter, setFilter] = useState("all");
  const appointments = boot.appointments.filter((item) => {
    const queryMatch = !search || `${item.serviceName} ${item.professionalName} ${item.clientName} ${item.code}`.toLowerCase().includes(search.toLowerCase());
    const statusMatch = filter === "all" || item.status === filter;
    return queryMatch && statusMatch;
  });
  const filters = [{ value: "all", label: "Todos" }, { value: "scheduled", label: "Agendados" }, { value: "confirmed", label: "Confirmados" }, { value: "completed", label: "Concluídos" }, { value: "cancelled", label: "Cancelados" }, { value: "no_show", label: "Faltas" }];
  return <div className="page-wrap"><PageTitle eyebrow={boot.profile?.role === "client" ? "Área do cliente" : "Gestão de atendimentos"} title={boot.profile?.role === "client" ? "Meus atendimentos." : "Acompanhe cada atendimento."} subtitle="Consulte detalhes, atualize o status e veja o histórico de mudanças." />
    <div className="appointments-summary-row"><span className="pill-soft">{appointments.length} {appointments.length === 1 ? "atendimento" : "atendimentos"}</span><span className="text-muted">{boot.profile?.role === "client" ? "Sua agenda pessoal" : "Agenda com acesso por perfil"}</span></div>
    <div className="filter-scroller">{filters.map((item) => <button className={`filter-chip ${filter === item.value ? "selected" : ""}`} key={item.value} onClick={() => setFilter(item.value)}>{item.label}</button>)}</div>
    {appointments.length ? <div className="appointment-list appointments-list-screen">{appointments.map((appointment) => <AppointmentCard key={appointment.id} appointment={appointment} role={boot.profile!.role} onStatus={onStatus} onCancel={onCancel} onReschedule={onReschedule} onHistory={onHistory} />)}</div> : <div className="surface empty-state"><CalendarDays size={25} /><strong>Nenhum atendimento neste filtro</strong><span>Troque o filtro ou use a busca para encontrar outro registro.</span></div>}
  </div>;
}

function AgendaScreen({ boot, search, onHistory, onGoAvailability, onReload }: { boot: Boot; search: string; onHistory: (appointment: Appointment) => void; onGoAvailability: () => void; onReload: () => Promise<void> }) {
  const [view, setView] = useState<"day" | "week" | "professional">("week");
  const [date, setDate] = useState(boot.today);
  const [pro, setPro] = useState(boot.profile?.role === "professional" ? boot.profile.professionalId ?? "" : "all");
  const [rows, setRows] = useState<Appointment[]>(boot.appointments);
  const [loadedAgendaKey, setLoadedAgendaKey] = useState("");
  const [loadedBootRows, setLoadedBootRows] = useState(boot.appointments);
  const mondayStart = shiftDay(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
  const from = view === "day" ? date : mondayStart;
  const to = view === "day" ? date : shiftDay(mondayStart, 6);
  const agendaKey = `${from}|${to}|${pro}`;
  const loading = loadedAgendaKey !== agendaKey || loadedBootRows !== boot.appointments;
  useEffect(() => {
    let active = true;
    const [rangeFrom, rangeTo, professionalId] = agendaKey.split("|");
    const params = new URLSearchParams({ from: rangeFrom, to: rangeTo });
    if (professionalId !== "all" && professionalId) params.set("professionalId", professionalId);
    api<{ appointments: Appointment[] }>(`admin/agenda?${params}`).then((data) => { if (active) { setRows(data.appointments); setLoadedAgendaKey(agendaKey); setLoadedBootRows(boot.appointments); } }).catch(() => { if (active) { setRows(boot.appointments); setLoadedAgendaKey(agendaKey); setLoadedBootRows(boot.appointments); } });
    return () => { active = false; };
  }, [agendaKey, boot.appointments]);
  const filtered = rows.filter((item) => !search || `${item.clientName} ${item.professionalName} ${item.serviceName} ${item.code}`.toLowerCase().includes(search.toLowerCase()));
  const visibleDays = Array.from({ length: view === "day" ? 1 : 7 }, (_, index) => shiftDay(from, index));
  function move(step: number) { setDate(shiftDay(date, step * (view === "day" ? 1 : 7))); }
  const activePros = boot.professionals.filter((person) => pro === "all" || person.id === pro);
  return <div className="page-wrap"><PageTitle eyebrow="Calendário operacional" title="A agenda da equipe." subtitle="Alterne entre dia, semana ou profissional. Indisponibilidades saem das opções de horário." action={<button className="btn btn-primary" onClick={onGoAvailability}><Plus size={16} /> Ajustar disponibilidade</button>} />
    <section className="surface agenda-surface"><div className="agenda-toolbar"><div className="inline-actions"><div className="segmented">{(["day", "week", "professional"] as const).map((item) => <button className={view === item ? "selected" : ""} key={item} onClick={() => setView(item)}>{item === "day" ? "Dia" : item === "week" ? "Semana" : "Profissional"}</button>)}</div><div className="date-navigator"><button className="icon-btn" aria-label="Período anterior" onClick={() => move(-1)}><ChevronLeft size={16} /></button><input aria-label="Data da agenda" className="field-input date-nav-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /><button className="icon-btn" aria-label="Próximo período" onClick={() => move(1)}><ChevronRight size={16} /></button><button className="btn btn-secondary btn-small" onClick={() => setDate(boot.today)}>Hoje</button></div></div>
      <div className="filter-row"><select className="filter-select" value={pro} onChange={(event) => setPro(event.target.value)} disabled={boot.profile?.role === "professional"}><option value="all">Todos os profissionais</option>{boot.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select><button className="btn btn-ghost btn-small" onClick={onReload}><Activity size={14} /> Atualizar</button></div></div>
      <div className="agenda-range-heading"><div><strong>{view === "day" ? displayDate(date, "long") : `${displayDate(from, "short")} — ${displayDate(to, "short")}`}</strong><span>{view === "professional" ? "Visão por profissional" : view === "day" ? weekday(date) : "Semana de atendimento"}</span></div>{loading && <span className="loading-inline">Atualizando</span>}</div>
      {view === "professional" ? <div className="professional-agenda-grid">{activePros.map((person) => <section className="professional-agenda-card" key={person.id}><div className="person-card-top"><Avatar name={person.name} accent={person.accent} /><div><strong>{person.name}</strong><span>{person.title}</span></div><span className="pill-soft">{filtered.filter((item) => item.professionalId === person.id).length} horários</span></div><div className="agenda-mini-list">{filtered.filter((item) => item.professionalId === person.id).length ? filtered.filter((item) => item.professionalId === person.id).map((item) => <button className="agenda-mini-event" key={item.id} onClick={() => onHistory(item)}><strong>{timeOf(item.startsAt)} · {item.serviceName}</strong><span>{item.clientName} · {displayDate(item.startsAt.slice(0,10), "short")}</span><Status status={item.status} /></button>) : <p className="field-help">Sem atendimentos neste período.</p>}</div></section>)}</div> : view === "week" ? <div className="agenda-days">{visibleDays.map((day) => {
        const appointments = filtered.filter((item) => item.startsAt.slice(0, 10) === day);
        return <div className={`agenda-day ${day === boot.today ? "today" : ""}`} key={day}><div className="agenda-day-head"><strong>{weekday(day, true)}</strong><span>{displayDate(day, "day")}</span></div><div className="agenda-events">{appointments.length ? appointments.map((item, index) => <button className={`agenda-event ${index % 3 === 1 ? "amber" : ""}`} key={item.id} onClick={() => onHistory(item)}><strong>{timeOf(item.startsAt)} · {item.status === "cancelled" ? "Cancelado" : item.serviceName}</strong><p>{item.clientName} · {item.professionalName.split(" ")[0]}</p></button>) : <span className="agenda-empty">Sem atendimentos</span>}</div></div>;
      })}</div> : <div className="day-agenda-list">{filtered.filter((item) => item.startsAt.slice(0, 10) === date).length ? filtered.filter((item) => item.startsAt.slice(0, 10) === date).map((item) => <button className="day-agenda-card" key={item.id} onClick={() => onHistory(item)}><span className="agenda-time-large">{timeOf(item.startsAt)}</span><span className="day-agenda-copy"><strong>{item.serviceName}</strong><span>{item.clientName} · {item.professionalName} · {item.resourceName}</span></span><Status status={item.status} /><ArrowRight size={16} /></button>) : <div className="empty-state"><CalendarDays size={24} /><strong>Agenda livre para este dia</strong><span>As opções de horário disponíveis são oferecidas aos clientes.</span></div>}</div>}
    </section>
    <section className="agenda-lower-grid"><div className="surface"><div className="surface-head"><div><h2>Indisponibilidades próximas</h2><p>Bloqueios, pausas e ausências configurados.</p></div><button className="btn btn-ghost btn-small" onClick={onGoAvailability}>Gerenciar</button></div><div className="block-preview-list">{boot.blocks.slice(0, 3).map((block) => <div className="block-card" key={block.id}><span className="block-icon"><DoorOpen size={16} /></span><span><strong>{block.kind} · {block.professionalName || block.resourceName}</strong><span>{dateTimeLabel(block.startsAt)} – {timeOf(block.endsAt)}{block.note ? ` · ${block.note}` : ""}</span></span></div>)}{boot.blocks.length === 0 && <p className="field-help">Nenhuma indisponibilidade próxima.</p>}</div></div><div className="surface"><div className="surface-head"><div><h2>Recursos de atendimento</h2><p>Salas vinculadas à disponibilidade.</p></div></div><div className="resource-pills">{boot.resources.map((resource) => <span className="resource-pill" key={resource.id}><DoorOpen size={14} /><span><b>{resource.name}</b><small>{resource.description}</small></span></span>)}</div></div></section>
  </div>;
}

function AvailabilityScreen({ boot, onToast, onRefresh }: { boot: Boot; onToast: (text: string, error?: boolean) => void; onRefresh: () => Promise<void> }) {
  const isAdmin = boot.profile?.role === "admin";
  const pros = boot.professionals;
  const [selectedPro, setSelectedPro] = useState(boot.profile?.role === "professional" ? boot.profile.professionalId ?? "" : pros[0]?.id ?? "");
  const [day, setDay] = useState(1);
  const rules = boot.availability.filter((rule) => rule.professionalId === selectedPro && rule.weekday === day).sort((a, b) => a.startMinute - b.startMinute);
  const [enabled, setEnabled] = useState(rules.length > 0);
  const [start, setStart] = useState(rules.length ? clockLabel(rules[0].startMinute) : "08:00");
  const [end, setEnd] = useState(rules.length ? clockLabel(rules[rules.length - 1].endMinute) : "18:00");
  const [breakStart, setBreakStart] = useState(rules.length > 1 ? clockLabel(rules[0].endMinute) : "12:00");
  const [breakEnd, setBreakEnd] = useState(rules.length > 1 ? clockLabel(rules[1].startMinute) : "13:00");
  const [saving, setSaving] = useState(false);
  function loadSchedule(professionalId: string, weekday: number) {
    const nextRules = boot.availability.filter((item) => item.professionalId === professionalId && item.weekday === weekday).sort((a, b) => a.startMinute - b.startMinute);
    setEnabled(nextRules.length > 0);
    setStart(nextRules.length ? clockLabel(nextRules[0].startMinute) : "08:00");
    setEnd(nextRules.length ? clockLabel(nextRules[nextRules.length - 1].endMinute) : "18:00");
    setBreakStart(nextRules.length > 1 ? clockLabel(nextRules[0].endMinute) : "");
    setBreakEnd(nextRules.length > 1 ? clockLabel(nextRules[1].startMinute) : "");
  }
  async function saveSchedule(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try {
      const result = await api<{ message: string }>("admin/availability", "PATCH", { professionalId: selectedPro, weekday: day, enabled, startTime: start, endTime: end, breakStart, breakEnd });
      onToast(result.message); await onRefresh();
    } catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível salvar a grade.", true); }
    finally { setSaving(false); }
  }
  async function addBlock(body: Record<string, unknown>) {
    const result = await api<{ message: string }>("admin/blocks", "POST", body); onToast(result.message); await onRefresh();
  }
  async function removeBlock(block: Block) {
    try { const result = await api<{ message: string }>(`admin/blocks/${block.id}`, "DELETE"); onToast(result.message); await onRefresh(); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível remover o bloqueio.", true); }
  }
  const selectedName = pros.find((person) => person.id === selectedPro)?.name ?? "Profissional";
  return <div className="page-wrap"><PageTitle eyebrow="Configuração de agenda" title="Disponibilidade bem definida." subtitle="Expedientes, pausas, folgas, ausências e tempo entre atendimentos ajustam as opções oferecidas ao cliente." />
    <div className="availability-overview"><section className="surface availability-config"><div className="surface-head"><div><h2>Horários semanais</h2><p>O sistema remove pausas e respeita atendimentos já marcados.</p></div><span className="pill-soft">Grade recorrente</span></div>
      {isAdmin ? <form onSubmit={saveSchedule}>
        <div className="form-grid"><div className="field span-2"><label>Profissional</label><select className="field-select" value={selectedPro} onChange={(event) => { const next = event.target.value; setSelectedPro(next); loadSchedule(next, day); }}>{pros.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.title}</option>)}</select></div></div>
        <div className="weekday-picker">{daysOfWeek.map((label, index) => <button className={day === index ? "selected" : ""} key={label} type="button" onClick={() => { setDay(index); loadSchedule(selectedPro, index); }}>{label.slice(0, 3)}</button>)}</div>
        <label className="check-row"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Atendimento disponível neste dia</label>
        {enabled && <div className="schedule-fields"><Field label="Início do expediente" type="time" value={start} onChange={setStart} required /><Field label="Fim do expediente" type="time" value={end} onChange={setEnd} required /><Field label="Início da pausa" type="time" value={breakStart} onChange={setBreakStart} /><Field label="Fim da pausa" type="time" value={breakEnd} onChange={setBreakEnd} /></div>}
        <div className="callout"><ShieldCheck size={16} /><span>Mudanças que deixariam um horário já marcado fora do expediente são recusadas. Intervalos entre consultas são configurados em cada serviço.</span></div>
        <button className="btn btn-primary save-schedule" type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar horário semanal"}<Check size={15} /></button>
      </form> : <><div className="professional-schedule-header"><Avatar name={selectedName} accent={pros.find((person) => person.id === selectedPro)?.accent} /><div><strong>{selectedName}</strong><span>Grade de trabalho semanal · selecione um dia</span></div></div><div className="weekly-preview">{daysOfWeek.map((label, index) => { const rows = boot.availability.filter((item) => item.professionalId === selectedPro && item.weekday === index).sort((a, b) => a.startMinute - b.startMinute); return <button type="button" className={`weekly-preview-day ${index === day ? "selected" : ""}`} key={label} onClick={() => setDay(index)}><strong>{label}</strong><span>{rows.length ? rows.map((row) => `${clockLabel(row.startMinute)}–${clockLabel(row.endMinute)}`).join(" · ") : "Folga"}</span></button>; })}</div><div className="callout amber"><Settings size={16} /><span>Para alterar expediente e pausas recorrentes, fale com a administração. Você pode registrar uma ausência temporária nesta página.</span></div></>}
    </section>
    <section className="surface"><div className="surface-head"><div><h2>Bloquear um período</h2><p>Inclua uma pausa, folga, ausência ou manutenção de sala.</p></div><span className="stat-icon"><DoorOpen size={18} /></span></div><BlockForm profile={boot.profile!} professionals={pros} resources={boot.resources} today={boot.today} onSubmit={addBlock} onToast={onToast} /></section></div>
    <section className="surface availability-blocks"><div className="surface-head"><div><h2>Indisponibilidades futuras</h2><p>Ao remover um bloqueio, os horários e avisos da lista de espera são recalculados.</p></div><span className="pill-soft">{boot.blocks.length} registrados</span></div>{boot.blocks.length ? <div className="block-list">{boot.blocks.map((block) => <div className="block-card" key={block.id}><span className="block-icon"><Coffee size={16} /></span><span><strong>{block.kind} · {block.professionalName || block.resourceName}</strong><span>{dateTimeLabel(block.startsAt)} até {timeOf(block.endsAt)}{block.note ? ` · ${block.note}` : ""}</span></span>{(isAdmin || block.professionalId === boot.profile?.professionalId) && <button className="icon-btn danger-icon" aria-label="Remover indisponibilidade" onClick={() => removeBlock(block)}><Trash2 size={15} /></button>}</div>)}</div> : <div className="empty-state"><DoorOpen size={23} /><strong>Sem períodos bloqueados</strong><span>As agendas seguem os horários semanais configurados.</span></div>}</section>
  </div>;
}

function clockLabel(minutes: number) { return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`; }

function BlockForm({ profile, professionals, resources, today, onSubmit, onToast }: { profile: Profile; professionals: Professional[]; resources: Resource[]; today: string; onSubmit: (body: Record<string, unknown>) => Promise<void>; onToast: (text: string, error?: boolean) => void }) {
  const admin = profile.role === "admin";
  const [target, setTarget] = useState("professional");
  const [professionalId, setProfessionalId] = useState(admin ? professionals[0]?.id ?? "" : profile.professionalId ?? "");
  const [resourceId, setResourceId] = useState(resources[0]?.id ?? "");
  const [date, setDate] = useState(shiftDay(today, 1));
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("13:00");
  const [kind, setKind] = useState("Ausência");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try { await onSubmit({ date, startTime, endTime, kind, note, professionalId: target === "professional" ? professionalId : null, resourceId: target === "resource" ? resourceId : null }); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível registrar o bloqueio.", true); }
    finally { setSaving(false); }
  }
  return <form className="block-form" onSubmit={submit}>
    {admin && <div className="field"><label>O que ficará indisponível?</label><select className="field-select" value={target} onChange={(event) => setTarget(event.target.value)}><option value="professional">Profissional</option><option value="resource">Sala ou recurso</option></select></div>}
    {target === "professional" && <div className="field"><label>Profissional</label><select className="field-select" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} disabled={!admin}>{professionals.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></div>}
    {admin && target === "resource" && <div className="field"><label>Sala ou recurso</label><select className="field-select" value={resourceId} onChange={(event) => setResourceId(event.target.value)}>{resources.map((resource) => <option value={resource.id} key={resource.id}>{resource.name}</option>)}</select></div>}
    <Field label="Data" type="date" value={date} onChange={setDate} required min={today} max={shiftDay(today, 180)} />
    <div className="form-grid"><Field label="Início" type="time" value={startTime} onChange={setStartTime} required /><Field label="Fim" type="time" value={endTime} onChange={setEndTime} required /></div>
    <div className="field"><label>Motivo</label><select className="field-select" value={kind} onChange={(event) => setKind(event.target.value)}><option>Ausência</option><option>Folga</option><option>Intervalo</option><option>Manutenção</option></select></div>
    <Field label="Observação (opcional)" value={note} onChange={setNote} placeholder="Ex.: reunião interna" />
    <button className="btn btn-primary block-submit" disabled={saving}>{saving ? "Salvando..." : "Registrar indisponibilidade"}<Plus size={15} /></button>
  </form>;
}

function ServicesScreen({ boot, search, onToast, onReload }: { boot: Boot; search: string; onToast: (text: string, error?: boolean) => void; onReload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Service | null>(null);
  const filtered = boot.services.filter((service) => !search || `${service.name} ${service.category} ${service.summary}`.toLowerCase().includes(search.toLowerCase()));
  async function save(body: Record<string, unknown>) {
    try { const result = await api<{ message: string }>(`admin/services/${editing?.id}`, "PATCH", body); onToast(result.message); setEditing(null); await onReload(); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível atualizar o serviço.", true); }
  }
  return <div className="page-wrap"><PageTitle eyebrow="Catálogo" title="Serviços e duração." subtitle="Ajuste tempos, intervalos e valores. Os próximos horários usam a configuração salva." />
    <div className="catalog-note"><span className="stat-icon amber"><Clock3 size={17} /></span><span><strong>Tempo entre atendimentos incluído</strong><small>O intervalo configurado também bloqueia a agenda do profissional e do recurso.</small></span></div>
    <div className="service-grid management-services">{filtered.map((service) => <article className="service-card management-service" key={service.id}><div className="service-photo-frame"><img className="service-photo" src={service.imagePath} alt={`Imagem ilustrativa de ${service.name}`} loading="lazy" /></div><div className="service-body"><span className="service-category">{service.category}</span><h3>{service.name}</h3><p>{service.summary}</p><div className="service-meta"><span><Clock3 size={14} /> {service.durationMinutes} min + {service.bufferMinutes} min</span><strong>{currency(service.priceCents)}</strong></div><div className="service-team">{boot.professionals.filter((person) => service.professionalIds.includes(person.id)).map((person) => <span className="team-chip" key={person.id}><Avatar name={person.name} accent={person.accent} />{person.name}</span>)}</div><div className="service-footer"><small>{service.cancelHours}h de antecedência para cancelamento</small><button className="btn btn-small btn-secondary" onClick={() => setEditing(service)}><Settings size={14} /> Configurar</button></div></div></article>)}</div>
    {editing && <ServiceEditModal service={editing} onClose={() => setEditing(null)} onSave={save} />}
  </div>;
}

function ServiceEditModal({ service, onClose, onSave }: { service: Service; onClose: () => void; onSave: (body: Record<string, unknown>) => Promise<void> }) {
  const [duration, setDuration] = useState(String(service.durationMinutes));
  const [buffer, setBuffer] = useState(String(service.bufferMinutes));
  const [price, setPrice] = useState(String(service.priceCents / 100));
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); try { await onSave({ durationMinutes: Number(duration), bufferMinutes: Number(buffer), priceCents: Math.round(Number(price) * 100) }); } finally { setSaving(false); } }
  return <Modal title={`Configurar ${service.name}`} subtitle="A duração salva recalcula as próximas opções de horário." onClose={onClose}><form onSubmit={submit}><div className="form-grid"><Field label="Duração (minutos)" type="number" min="15" max="240" step="5" value={duration} onChange={setDuration} required /><Field label="Intervalo (minutos)" type="number" min="0" max="60" step="5" value={buffer} onChange={setBuffer} required /><Field label="Preço (R$)" type="number" min="0" max="10000" step="0.01" value={price} onChange={setPrice} required /></div><div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Fechar</button><button className="btn btn-primary" disabled={saving}>{saving ? "Salvando..." : "Salvar serviço"}<Check size={15} /></button></div></form></Modal>;
}

function WaitlistScreen({ boot, onToast, onRefresh, onOpenBooking }: { boot: Boot; onToast: (text: string, error?: boolean) => void; onRefresh: () => Promise<void>; onOpenBooking: (serviceId: string, professionalId?: string, date?: string) => void }) {
  const isClient = boot.profile?.role === "client";
  const [showForm, setShowForm] = useState(false);
  const [serviceId, setServiceId] = useState(boot.services[0]?.id ?? "");
  const [professionalId, setProfessionalId] = useState("");
  const [dateFrom, setDateFrom] = useState(shiftDay(boot.today, 1));
  const [dateTo, setDateTo] = useState(shiftDay(boot.today, 7));
  const [preference, setPreference] = useState("any");
  const [saving, setSaving] = useState(false);
  const service = boot.services.find((item) => item.id === serviceId);
  const eligible = boot.professionals.filter((person) => service?.professionalIds.includes(person.id));
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try { const result = await api<{ message: string }>("waitlist", "POST", { serviceId, professionalId: professionalId || null, dateFrom, dateTo, preference }); onToast(result.message); setShowForm(false); await onRefresh(); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível registrar a preferência.", true); }
    finally { setSaving(false); }
  }
  async function remove(item: WaitEntry) {
    try { const result = await api<{ message: string }>(`waitlist/${item.id}`, "DELETE"); onToast(result.message); await onRefresh(); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível remover a entrada.", true); }
  }
  return <div className="page-wrap"><PageTitle eyebrow="Disponibilidade desejada" title="Lista de espera." subtitle={isClient ? "Registre um período preferido. Quando surgir uma vaga, você recebe um aviso dentro do sistema." : "Acompanhe quem aguarda por um horário e identifique vagas que podem atender à preferência."} action={isClient ? <button className="btn btn-primary" onClick={() => setShowForm((value) => !value)}><Plus size={16} /> Nova preferência</button> : undefined} />
    {showForm && isClient && <section className="surface waitlist-create"><div className="surface-head"><div><h2>Adicionar preferência</h2><p>Os avisos são internos e não reservam o horário automaticamente.</p></div><button className="close-btn" onClick={() => setShowForm(false)} aria-label="Fechar"><X size={16} /></button></div><form className="form-grid" onSubmit={submit}><div className="field span-2"><label>Serviço</label><select className="field-select" value={serviceId} onChange={(event) => { setServiceId(event.target.value); setProfessionalId(""); }}>{boot.services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div className="field"><label>Profissional</label><select className="field-select" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)}><option value="">Qualquer profissional</option>{eligible.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></div><div className="field"><label>Período</label><select className="field-select" value={preference} onChange={(event) => setPreference(event.target.value)}><option value="any">Qualquer horário</option><option value="morning">Manhã</option><option value="afternoon">Tarde</option></select></div><Field label="A partir de" type="date" value={dateFrom} onChange={setDateFrom} min={boot.today} max={shiftDay(boot.today, 60)} required /><Field label="Até" type="date" value={dateTo} onChange={setDateTo} min={dateFrom} max={shiftDay(boot.today, 60)} required /><div className="span-2 form-actions-left"><button className="btn btn-primary" disabled={saving}>{saving ? "Registrando..." : "Entrar na lista de espera"}<Bell size={15} /></button></div></form></section>}
    {boot.waitlist.length ? <div className="waitlist-list">{boot.waitlist.map((item) => <article className="waitlist-detail-card" key={item.id}><span className="waitlist-icon"><Clock3 size={18} /></span><div className="waitlist-detail-copy"><div className="waitlist-card-heading"><strong>{item.serviceName}</strong><span className={`wait-status ${item.status}`}>{item.status === "notified" ? "Vaga avisada" : "Aguardando"}</span></div><p>{item.clientName ? `${item.clientName} · ` : ""}{item.professionalName || "Qualquer profissional"} · {displayDate(item.dateFrom, "short")} a {displayDate(item.dateTo, "short")} · {item.preference === "any" ? "qualquer período" : item.preference === "morning" ? "manhã" : "tarde"}</p>{item.notifiedStartAt && <span className="waitlist-opened">Vaga compatível: {dateTimeLabel(item.notifiedStartAt)}</span>}</div><div className="waitlist-actions">{item.notifiedStartAt && <button className="btn btn-small btn-primary" onClick={() => onOpenBooking(item.serviceId, item.professionalId ?? undefined, item.notifiedStartAt!.slice(0,10))}>Ver horário</button>}{(isClient || boot.profile?.role === "admin") && <button className="icon-btn danger-icon" aria-label="Remover da lista" onClick={() => remove(item)}><Trash2 size={15} /></button>}</div></article>)}</div> : <div className="surface empty-state"><Clock3 size={25} /><strong>Lista vazia</strong><span>{isClient ? "Adicione uma preferência para receber avisos quando a disponibilidade mudar." : "Nenhum cliente está aguardando um horário no momento."}</span></div>}
    <div className="callout waitlist-explainer"><ShieldCheck size={16} /><span>Uma notificação indica que há um horário compatível. O cliente ainda precisa confirmar a reserva; o primeiro agendamento válido ocupa o horário.</span></div>
  </div>;
}

function NotificationsScreen({ boot, onToast, onRefresh, onOpenWaitlist, onOpenAppointment }: { boot: Boot; onToast: (text: string, error?: boolean) => void; onRefresh: () => Promise<void>; onOpenWaitlist: (item: Notice) => void; onOpenAppointment: (item: Notice) => void }) {
  const [filter, setFilter] = useState("all");
  const rows = boot.notifications.filter((item) => filter === "all" || (filter === "unread" ? !item.readAt : item.kind === "waitlist"));
  async function read(item: Notice) {
    if (item.readAt) return;
    try { await api(`notifications/${item.id}`, "PATCH", {}); await onRefresh(); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível atualizar o aviso.", true); }
  }
  return <div className="page-wrap"><PageTitle eyebrow="Central interna" title="Avisos do sistema." subtitle="Confirmações, cancelamentos e oportunidades de agenda aparecem nesta caixa." />
    <div className="filter-scroller"><button className={`filter-chip ${filter === "all" ? "selected" : ""}`} onClick={() => setFilter("all")}>Todos</button><button className={`filter-chip ${filter === "unread" ? "selected" : ""}`} onClick={() => setFilter("unread")}>Não lidos</button><button className={`filter-chip ${filter === "waitlist" ? "selected" : ""}`} onClick={() => setFilter("waitlist")}>Lista de espera</button></div>
    <section className="notifications-surface" aria-label="Avisos">
      {rows.length ? rows.map((item) => <article className={`notification-item ${!item.readAt ? "unread" : ""}`} key={item.id}>
        <div className="notification-card-head">
          <span className="notification-icon">{item.kind === "waitlist" ? <Clock3 size={16} /> : item.kind === "appointment" ? <CalendarDays size={16} /> : <Bell size={16} />}</span>
          <div className="notification-copy">
            <div className="notification-title-row"><strong>{item.title}</strong><span className={`notification-state ${item.readAt ? "read" : "new"}`}>{item.readAt ? "Lido" : "Novo"}</span></div>
            <p>{item.message}</p>
            {item.profileName && boot.profile?.role === "admin" && <small className="notification-recipient">Para {item.profileName}</small>}
          </div>
        </div>
        <div className="notification-card-foot">
          <div className="notification-actions">
            {item.kind === "waitlist" && item.waitlistId && <button className="notification-action" onClick={() => onOpenWaitlist(item)}><Clock3 size={14} /> Ver disponibilidade <ArrowRight size={14} /></button>}
            {item.appointmentId && <button className="notification-action" onClick={() => onOpenAppointment(item)}><CalendarDays size={14} /> Abrir atendimento <ArrowRight size={14} /></button>}
          </div>
          <div className="notification-meta"><time>{item.createdAt ? new Date(item.createdAt).toLocaleDateString("pt-BR") : "Agora"}</time>{!item.readAt && <button className="notification-mark-read" onClick={() => read(item)}>Marcar como lido</button>}</div>
        </div>
      </article>) : <div className="empty-state notification-empty"><Bell size={24} /><strong>Você está em dia</strong><span>Novos avisos aparecerão aqui quando a agenda mudar.</span></div>}
    </section>
    <p className="internal-note"><ShieldCheck size={15} /> Avisos somente dentro do Vezali. Não enviamos mensagens por WhatsApp, SMS ou e-mail.</p>
  </div>;
}

function MetricsScreen({ boot, initialMetrics, onToast }: { boot: Boot; initialMetrics: Metric | null; onToast: (text: string, error?: boolean) => void }) {
  const [localMetric, setLocalMetric] = useState<Metric | null>(null);
  const metric = localMetric ?? initialMetrics;
  const [from, setFrom] = useState(shiftDay(boot.today, -1));
  const [to, setTo] = useState(shiftDay(boot.today, 5));
  const [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    try { const result = await api<{ metrics: Metric }>(`admin/metrics?from=${from}&to=${to}`); setLocalMetric(result.metrics); }
    catch (error) { onToast(error instanceof Error ? error.message : "Não foi possível carregar os indicadores.", true); }
    finally { setLoading(false); }
  }
  return <div className="page-wrap"><PageTitle eyebrow="Indicadores da equipe" title="Acompanhe a operação." subtitle="Ocupação, cancelamentos, faltas e volume por período." />
    <section className="surface metric-period"><div className="form-grid"><Field label="De" type="date" value={from} onChange={setFrom} /><Field label="Até" type="date" value={to} onChange={setTo} /></div><button className="btn btn-primary" onClick={load} disabled={loading}>{loading ? "Atualizando..." : "Atualizar período"}<Activity size={15} /></button></section>
    {metric && <><div className="stat-grid"><StatCard label="Ocupação" value={`${metric.occupancy}%`} detail={`${Math.round(metric.occupiedMinutes / 60)} horas usadas`} icon={Activity} /><StatCard label="Cancelamentos" value={metric.cancelled} detail={`${metric.cancellationRate}% dos registros`} icon={Clock3} tone="amber" /><StatCard label="Faltas" value={metric.noShow} detail={`${metric.noShowRate}% dos registros`} icon={Users} tone="soft-red" /><StatCard label="Atendimentos ativos" value={metric.active} detail={`${metric.total} registros totais`} icon={CalendarDays} tone="soft-blue" /></div>
      <div className="dashboard-grid"><section className="surface"><div className="surface-head"><div><h2>Volume diário</h2><p>Atendimentos ativos e cancelados.</p></div></div><TrendChart trend={metric.trend} /><div className="chart-legend"><span className="legend-dot">Ativos</span><span className="legend-dot amber">Cancelamentos</span></div></section><section className="surface"><div className="surface-head"><div><h2>Serviços mais procurados</h2><p>Distribuição no período selecionado.</p></div></div><div className="service-mix">{metric.services.map((item, index) => <div className="service-mix-row" key={item.name}><div><span className={`mix-dot mix-${index % 4}`} /><strong>{item.name}</strong></div><span>{item.count}</span><div className="mix-track"><i style={{ width: `${Math.max(8, item.count / Math.max(1, ...metric.services.map((entry) => entry.count)) * 100)}%` }} /></div></div>)}{metric.services.length === 0 && <div className="empty-state"><span>Sem dados neste período.</span></div>}</div><div className="metric-revenue"><span>Valor previsto dos serviços</span><strong>{currency(metric.projectedValue)}</strong></div></section></div></>}
  </div>;
}

function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="close-btn" aria-label="Fechar" onClick={onClose}><X size={17} /></button></header>{children}</section></div>;
}

function CancelDialog({ appointment, onClose, onConfirm, loading }: { appointment: Appointment; onClose: () => void; onConfirm: (reason: string) => void; loading: boolean }) {
  const [reason, setReason] = useState("");
  return <Modal title="Cancelar atendimento?" subtitle={`${appointment.serviceName} · ${dateTimeLabel(appointment.startsAt)}`} onClose={onClose}><p className="cancel-dialog-copy">A agenda será atualizada e as pessoas na lista de espera poderão receber um aviso sobre a vaga.</p><Field label="Motivo (opcional)" value={reason} onChange={setReason} placeholder="Ex.: solicitação do cliente" /><div className="modal-actions"><button className="btn btn-secondary" onClick={onClose}>Manter horário</button><button className="btn btn-danger" disabled={loading} onClick={() => onConfirm(reason)}>{loading ? "Cancelando..." : "Confirmar cancelamento"}</button></div></Modal>;
}

function HistoryDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const [events, setEvents] = useState<Array<{ action: string; oldValue: Record<string, unknown>; newValue: Record<string, unknown>; createdAt: string; actorName: string }>>([]);
  useEffect(() => { api<{ events: typeof events }>(`appointments/${appointment.id}/history`).then((result) => setEvents(result.events)).catch(() => setEvents([])); }, [appointment.id]);
  const labels: Record<string, string> = { created: "Agendamento criado", scheduled: "Agendado", confirmed: "Atendimento confirmado", completed: "Atendimento concluído", cancelled: "Cancelamento registrado", rescheduled: "Horário alterado", no_show: "Falta registrada" };
  return <Modal title="Histórico do atendimento" subtitle={`${appointment.serviceName} · código ${appointment.code}`} onClose={onClose}><div className="history-list">{events.length ? events.map((event, index) => <div className="history-item" key={`${event.createdAt}-${index}`}><span className="history-marker" /><div><strong>{labels[event.action] || event.action}</strong><span>{event.actorName} · {new Date(event.createdAt).toLocaleString("pt-BR")}</span>{typeof event.newValue.startsAt === "string" && <span>Horário: {event.newValue.startsAt}</span>}</div></div>) : <div className="empty-state"><FileClock size={23} /><span>Carregando ou sem eventos registrados.</span></div>}</div><div className="modal-actions"><button className="btn btn-secondary" onClick={onClose}>Fechar histórico</button></div></Modal>;
}

export default function Home() {
  const [showApplication, setShowApplication] = useState(false);
  const [boot, setBoot] = useState<Boot | null>(null);
  const [metrics, setMetrics] = useState<Metric | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [section, setSection] = useState("home");
  const [search, setSearch] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [creating, setCreating] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Appointment | null>(null);
  const [savingCancel, setSavingCancel] = useState(false);
  const [booking, setBooking] = useState<BookingState>({ step: 1, serviceId: "", professionalId: "any", date: "", selectedSlot: null, rebookingId: null, result: null });
  const addToast = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((current) => [...current, { id, text, error }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4800);
  }, []);
  const refresh = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setLoadError("");
      const data = await api<Boot>("bootstrap");
      setBoot(data);
      if (data.profile?.role === "admin") {
        try {
          const from = shiftDay(data.today, -1); const to = shiftDay(data.today, 5);
          const result = await api<{ metrics: Metric }>(`admin/metrics?from=${from}&to=${to}`);
          setMetrics(result.metrics);
        } catch { setMetrics(null); }
      } else setMetrics(null);
    } catch (error) { setLoadError(error instanceof Error ? error.message : "Não foi possível carregar o Vezali."); }
    finally { setLoading(false); }
  }, []);
  function enterApplication() {
    setLoading(true);
    setLoadError("");
    setShowApplication(true);
  }
  useEffect(() => {
    if (!showApplication) return;
    let active = true;
    async function loadInitialData() {
      try {
        const data = await api<Boot>("bootstrap");
        if (!active) return;
        setBoot(data);
        if (data.profile?.role === "admin") {
          try {
            const from = shiftDay(data.today, -1); const to = shiftDay(data.today, 5);
            const result = await api<{ metrics: Metric }>(`admin/metrics?from=${from}&to=${to}`);
            if (active) setMetrics(result.metrics);
          } catch { if (active) setMetrics(null); }
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "Não foi possível carregar o Vezali.");
      } finally { if (active) setLoading(false); }
    }
    void loadInitialData();
    return () => { active = false; };
  }, [showApplication]);
  async function chooseProfile(id: string) {
    try { await api("profile", "POST", { profileId: id }); await refresh(true); setSection("home"); addToast("Perfil selecionado."); }
    catch (error) { addToast(error instanceof Error ? error.message : "Não foi possível entrar.", true); }
  }
  async function createProfile(name: string, phone: string, email: string) {
    setCreating(true);
    try { await api("register", "POST", { name, phone, email }); await refresh(true); setSection("home"); addToast("Perfil de cliente criado."); }
    finally { setCreating(false); }
  }
  async function logout() { try { await api("profile", "DELETE"); await refresh(true); setSection("home"); } catch (error) { addToast(error instanceof Error ? error.message : "Não foi possível sair.", true); } }
  function startBooking(serviceId?: string, rebooking?: Appointment) {
    setBooking({ step: serviceId ? 2 : 1, serviceId: serviceId ?? "", professionalId: rebooking?.professionalId ?? "any", date: shiftDay(boot?.today ?? "2026-12-08", 1), selectedSlot: null, rebookingId: rebooking?.id ?? null, result: null });
    setSection("booking");
  }
  async function updateStatus(id: string, action: string) {
    try { const result = await api<{ message: string }>(`appointments/${id}`, "PATCH", { action }); addToast(result.message); await refresh(); }
    catch (error) { addToast(error instanceof Error ? error.message : "Não foi possível atualizar o atendimento.", true); }
  }
  async function confirmCancel(reason: string) {
    if (!cancelTarget) return;
    setSavingCancel(true);
    try { const result = await api<{ message: string }>(`appointments/${cancelTarget.id}`, "PATCH", { action: "cancel", reason }); addToast(result.message); setCancelTarget(null); await refresh(); }
    catch (error) { addToast(error instanceof Error ? error.message : "Não foi possível cancelar.", true); }
    finally { setSavingCancel(false); }
  }
  function openWaitlistNotice(item: Notice) {
    const entry = boot?.waitlist.find((wait) => wait.id === item.waitlistId);
    if (entry) startBooking(entry.serviceId, undefined);
    if (item.startsAt && entry) setBooking((current) => ({ ...current, step: 2, serviceId: entry.serviceId, professionalId: entry.professionalId ?? "any", date: item.startsAt!.slice(0, 10) }));
  }
  function openAppointmentNotice(item: Notice) {
    const appointment = boot?.appointments.find((entry) => entry.id === item.appointmentId);
    if (appointment) setHistoryTarget(appointment);
  }

  if (!showApplication) return <LandingScreen onEnterDemo={enterApplication} />;
  if (loading && !boot) return <div className="loading-screen"><div><div className="loading-mark" /><p>Preparando a agenda Vezali…</p></div></div>;
  if (!boot) return <div className="loading-screen"><section className="load-error"><img src="/assets/vezali-logo.png" alt="Vezali" width="1200" height="400" /><h1>Não foi possível abrir a agenda.</h1><p>{loadError || "Tente carregar novamente."}</p><button className="btn btn-primary" onClick={() => void refresh(true)}>Tentar novamente</button></section></div>;
  if (!boot.profile) return <><LoginScreen boot={boot} onChoose={chooseProfile} onCreate={createProfile} creating={creating} onToast={addToast} onBackToSite={() => setShowApplication(false)} /><ToastStack toasts={toasts} /></>;

  const role = boot.profile.role;
  const unread = boot.notifications.filter((item) => !item.readAt).length;
  const show = () => {
    if (section === "booking" && role === "client") return <BookingScreen boot={boot} booking={booking} setBooking={setBooking} onToast={addToast} onRefresh={() => refresh()} onAppointments={() => setSection("appointments")} search={search} />;
    if (section === "appointments" && role !== "professional") return <AppointmentsScreen boot={boot} search={search} onStatus={updateStatus} onCancel={setCancelTarget} onReschedule={(item) => startBooking(item.serviceId, item)} onHistory={setHistoryTarget} />;
    if (section === "agenda" && role !== "client") return <AgendaScreen boot={boot} search={search} onHistory={setHistoryTarget} onGoAvailability={() => setSection("availability")} onReload={() => refresh()} />;
    if (section === "availability" && role !== "client") return <AvailabilityScreen boot={boot} onToast={addToast} onRefresh={() => refresh()} />;
    if (section === "services" && role === "admin") return <ServicesScreen boot={boot} search={search} onToast={addToast} onReload={() => refresh()} />;
    if (section === "waitlist") return <WaitlistScreen boot={boot} onToast={addToast} onRefresh={() => refresh()} onOpenBooking={(serviceId, professionalId, date) => { startBooking(serviceId); setBooking((current) => ({ ...current, step: 2, serviceId, professionalId: professionalId ?? "any", date: date ?? shiftDay(boot.today, 1) })); }} />;
    if (section === "notifications") return <NotificationsScreen boot={boot} onToast={addToast} onRefresh={() => refresh()} onOpenWaitlist={openWaitlistNotice} onOpenAppointment={openAppointmentNotice} />;
    if (section === "metrics" && role === "admin") return <MetricsScreen boot={boot} initialMetrics={metrics} onToast={addToast} />;
    return <HomeScreen boot={boot} metrics={metrics} onBook={(id) => startBooking(id)} onStatus={updateStatus} onCancel={setCancelTarget} onReschedule={(item) => startBooking(item.serviceId, item)} onHistory={setHistoryTarget} onSection={setSection} />;
  };
  return <>
    <AppShell profile={boot.profile} profiles={boot.profiles} section={section} setSection={setSection} unread={unread} onSwitch={chooseProfile} onLogout={logout} onBackToSite={() => setShowApplication(false)} search={search} onSearch={setSearch}>{show()}</AppShell>
    <ToastStack toasts={toasts} />
    {cancelTarget && <CancelDialog appointment={cancelTarget} onClose={() => setCancelTarget(null)} onConfirm={confirmCancel} loading={savingCancel} />}
    {historyTarget && <HistoryDialog appointment={historyTarget} onClose={() => setHistoryTarget(null)} />}
  </>;
}

function ToastStack({ toasts }: { toasts: Toast[] }) {
  return <div className="toast-stack" aria-live="polite">{toasts.map((toast) => <div className={`toast ${toast.error ? "error" : ""}`} key={toast.id}><CheckCircle2 size={16} />{toast.text}</div>)}</div>;
}
