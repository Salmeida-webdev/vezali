import { env } from "cloudflare:workers";
import { ensureDemoSeeded, localToday, shiftDay, stamp, addMinutes } from "../lib/demo-data";

type Db = D1Database;
type Role = "client" | "professional" | "admin";
type Profile = {
  id: string;
  role: Role;
  name: string;
  subtitle: string;
  client_id: string | null;
  professional_id: string | null;
  accent: string;
};
type ServiceRow = {
  id: string; name: string; category: string; summary: string; duration_minutes: number;
  buffer_minutes: number; price_cents: number; resource_type: string; image_path: string;
  cancel_hours: number; professional_ids: string;
};
type Slot = {
  startsAt: string; endsAt: string; professionalId: string; professionalName: string;
  resourceId: string; resourceName: string; durationMinutes: number; bufferMinutes: number;
};

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const busyStates = "'scheduled', 'confirmed'";
const roleLabels: Record<Role, string> = { client: "Cliente", professional: "Profissional", admin: "Administração" };

function response(data: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", "no-store, private");
  responseHeaders.set("Vary", "Cookie");
  return Response.json(data, { status, headers: responseHeaders });
}

function fail(status: number, message: string): never { throw new ApiError(status, message); }

function database() {
  const db = env.DB as Db | undefined;
  if (!db) throw new ApiError(503, "A conexão com o banco de dados ainda não está disponível.");
  return db;
}

function cookieValue(request: Request, name: string) {
  const raw = request.headers.get("cookie") ?? "";
  const item = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}

function viewerId() {
  return "vezali-public-demo";
}

function cookieHeader(request: Request, value: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `vezali_session=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function currentProfile(request: Request, db: Db) {
  const viewer = viewerId();
  const session = cookieValue(request, "vezali_session");
  if (!viewer || !session) return null;
  return db.prepare(`
    SELECT p.id, p.role, p.name, p.subtitle, p.client_id, p.professional_id, p.accent
    FROM app_sessions s JOIN demo_profiles p ON p.id = s.profile_id
    WHERE s.id = ? AND s.viewer_id = ? AND s.expires_at > ?
  `).bind(session, viewer, Date.now()).first<Profile>();
}

async function requireProfile(request: Request, db: Db, roles?: Role[]) {
  const profile = await currentProfile(request, db);
  if (!profile) fail(401, "Escolha um perfil para continuar.");
  if (roles && !roles.includes(profile.role)) fail(403, "Seu perfil não tem acesso a esta área.");
  return profile;
}

function safeProfile(profile: Profile | null) {
  if (!profile) return null;
  return {
    id: profile.id, name: profile.name, role: profile.role, roleLabel: roleLabels[profile.role],
    subtitle: profile.subtitle, accent: profile.accent,
    ...(profile.role === "professional" ? { professionalId: profile.professional_id } : {}),
  };
}

function parseClock(value: unknown) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function clockAt(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function minuteStamp(value: string) {
  const [day, time] = value.split(" ");
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return Math.floor(Date.UTC(year, month - 1, date, hour, minute) / 60000);
}

function weekdayOf(day: string) { return new Date(`${day}T00:00:00Z`).getUTCDay(); }

function localNowWall() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function getService(db: Db, id: string) {
  return db.prepare("SELECT * FROM services WHERE id = ? AND active = 1").bind(id).first<ServiceRow>();
}

async function getSlots(db: Db, serviceId: string, day: string, requestedProfessionalId?: string | null): Promise<Slot[]> {
  if (!validDay(day)) fail(400, "Escolha uma data válida.");
  const today = localToday();
  if (day < today || day > shiftDay(today, 60)) return [];
  const service = await getService(db, serviceId);
  if (!service) fail(404, "Esse serviço não está disponível.");
  const weekday = weekdayOf(day);
  const providerRows = await db.prepare(`
    SELECT p.id AS professional_id, p.name AS professional_name,
      a.start_minute, a.end_minute
    FROM service_professionals sp
    JOIN professionals p ON p.id = sp.professional_id AND p.active = 1
    JOIN weekly_availability a ON a.professional_id = p.id AND a.enabled = 1
    WHERE sp.service_id = ? AND a.weekday = ?
    ORDER BY p.name, a.start_minute
  `).bind(serviceId, weekday).all<{ professional_id: string; professional_name: string; start_minute: number; end_minute: number }>();
  const providers = providerRows.results.filter((row) => !requestedProfessionalId || row.professional_id === requestedProfessionalId);
  if (requestedProfessionalId && !providers.length) return [];
  if (!providers.length) return [];

  const dayStart = `${day} 00:00`;
  const dayEnd = `${shiftDay(day, 1)} 00:00`;
  const appointments = await db.prepare(`
    SELECT professional_id, resource_id, starts_at, ends_at, buffer_minutes
    FROM appointments
    WHERE status IN (${busyStates}) AND starts_at < ? AND ends_at > ?
  `).bind(dayEnd, dayStart).all<{ professional_id: string; resource_id: string; starts_at: string; ends_at: string; buffer_minutes: number }>();
  const blocks = await db.prepare(`
    SELECT professional_id, resource_id, starts_at, ends_at
    FROM schedule_blocks WHERE starts_at < ? AND ends_at > ?
  `).bind(dayEnd, dayStart).all<{ professional_id: string | null; resource_id: string | null; starts_at: string; ends_at: string }>();
  const resources = await db.prepare("SELECT id, name FROM resources WHERE resource_type = ? AND active = 1 ORDER BY name").bind(service.resource_type).all<{ id: string; name: string }>();
  if (!resources.results.length) return [];

  const minStart = addMinutes(localNowWall(), 120);
  const slots: Slot[] = [];
  for (const provider of providers) {
    for (const intervalStart of [provider.start_minute]) {
      const first = Math.ceil(intervalStart / 30) * 30;
      for (let startMinute = first; startMinute + service.duration_minutes + service.buffer_minutes <= provider.end_minute; startMinute += 30) {
        const startsAt = stamp(day, clockAt(startMinute));
        if (day === today && startsAt < minStart) continue;
        const endsAt = addMinutes(startsAt, service.duration_minutes);
        const blockedUntil = minuteStamp(endsAt) + service.buffer_minutes;
        const candidateStart = minuteStamp(startsAt);
        const providerConflict = appointments.results.some((item) => {
          if (item.professional_id !== provider.professional_id) return false;
          const busyStart = minuteStamp(item.starts_at);
          const busyEnd = minuteStamp(item.ends_at) + item.buffer_minutes;
          return candidateStart < busyEnd && busyStart < blockedUntil;
        });
        if (providerConflict) continue;
        const resource = resources.results.find((candidate) => {
          const appointmentConflict = appointments.results.some((item) => {
            if (item.resource_id !== candidate.id) return false;
            const busyStart = minuteStamp(item.starts_at);
            const busyEnd = minuteStamp(item.ends_at) + item.buffer_minutes;
            return candidateStart < busyEnd && busyStart < blockedUntil;
          });
          if (appointmentConflict) return false;
          return !blocks.results.some((block) => {
            const applies = (!block.professional_id || block.professional_id === provider.professional_id) && (!block.resource_id || block.resource_id === candidate.id);
            if (!applies) return false;
            const blockStart = minuteStamp(block.starts_at);
            const blockEnd = minuteStamp(block.ends_at);
            return candidateStart < blockEnd && blockStart < minuteStamp(endsAt);
          });
        });
        if (!resource) continue;
        slots.push({
          startsAt, endsAt, professionalId: provider.professional_id,
          professionalName: provider.professional_name, resourceId: resource.id,
          resourceName: resource.name, durationMinutes: service.duration_minutes,
          bufferMinutes: service.buffer_minutes,
        });
      }
    }
  }
  return slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.professionalName.localeCompare(b.professionalName));
}

async function appointmentRows(db: Db, profile: Profile, from?: string, to?: string) {
  const scope = profile.role === "client" ? "a.client_id = ?"
    : profile.role === "professional" ? "a.professional_id = ?" : "1 = 1";
  const owner = profile.role === "client" ? profile.client_id : profile.role === "professional" ? profile.professional_id : null;
  if (profile.role !== "admin" && !owner) return [];
  const range = from && to ? "AND a.starts_at >= ? AND a.starts_at < ?" : "";
  const phone = profile.role === "admin" ? "c.phone AS client_phone, c.email AS client_email" : "NULL AS client_phone, NULL AS client_email";
  const params = profile.role === "admin"
    ? (from && to ? [from, to] : [])
    : (from && to ? [owner, from, to] : [owner]);
  const result = await db.prepare(`
    SELECT a.id, a.code, a.client_id, a.service_id, a.professional_id, a.resource_id,
      a.starts_at, a.ends_at, a.duration_minutes, a.buffer_minutes, a.status, a.cancel_reason,
      c.name AS client_name, ${phone}, s.name AS service_name, s.price_cents,
      p.name AS professional_name, p.title AS professional_title, r.name AS resource_name,
      s.image_path
    FROM appointments a
    JOIN clients c ON c.id = a.client_id
    JOIN services s ON s.id = a.service_id
    JOIN professionals p ON p.id = a.professional_id
    JOIN resources r ON r.id = a.resource_id
    WHERE ${scope} ${range}
    ORDER BY a.starts_at ASC LIMIT 200
  `).bind(...params).all<Record<string, unknown>>();
  return result.results.map((row) => {
    const { client_id, client_phone, client_email, ...safe } = row;
    return {
      ...safe,
      ...(profile.role === "admin" ? { clientId: client_id, clientPhone: client_phone, clientEmail: client_email } : {}),
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      durationMinutes: row.duration_minutes,
      bufferMinutes: row.buffer_minutes,
      serviceId: row.service_id,
      professionalId: row.professional_id,
      resourceId: row.resource_id,
      serviceName: row.service_name,
      professionalName: row.professional_name,
      professionalTitle: row.professional_title,
      resourceName: row.resource_name,
      clientName: row.client_name,
      priceCents: row.price_cents,
      imagePath: row.image_path,
      cancelReason: row.cancel_reason,
    };
  });
}

async function servicesForClient(db: Db) {
  const rows = await db.prepare(`
    SELECT s.*, GROUP_CONCAT(sp.professional_id) AS professional_ids
    FROM services s LEFT JOIN service_professionals sp ON sp.service_id = s.id
    WHERE s.active = 1 GROUP BY s.id ORDER BY s.category, s.name
  `).all<ServiceRow>();
  return rows.results.map((service) => ({
    id: service.id, name: service.name, category: service.category, summary: service.summary,
    durationMinutes: service.duration_minutes, bufferMinutes: service.buffer_minutes,
    priceCents: service.price_cents, resourceType: service.resource_type,
    imagePath: service.image_path, cancelHours: service.cancel_hours,
    professionalIds: (service.professional_ids ?? "").split(",").filter(Boolean),
  }));
}

async function notifyWaitlistForDate(db: Db, day: string) {
  const entries = await db.prepare(`
    SELECT w.id, w.profile_id, w.service_id, w.professional_id, w.date_from, w.date_to,
      w.preference, w.notified_start_at, s.name AS service_name
    FROM waitlist w JOIN services s ON s.id = w.service_id
    WHERE w.status IN ('open', 'notified') AND w.date_from <= ? AND w.date_to >= ?
  `).bind(day, day).all<{
    id: string; profile_id: string; service_id: string; professional_id: string | null;
    preference: string; notified_start_at: string | null; service_name: string;
  }>();
  const writes: D1PreparedStatement[] = [];
  for (const entry of entries.results) {
    const slots = await getSlots(db, entry.service_id, day, entry.professional_id);
    const match = slots.find((slot) => entry.preference === "any"
      || (entry.preference === "morning" && Number(slot.startsAt.slice(11, 13)) < 12)
      || (entry.preference === "afternoon" && Number(slot.startsAt.slice(11, 13)) >= 12));
    if (!match || entry.notified_start_at === match.startsAt) continue;
    const id = crypto.randomUUID();
    const prettyTime = match.startsAt.slice(11, 16);
    writes.push(db.prepare("INSERT INTO notifications (id, profile_id, waitlist_id, kind, title, message, starts_at) VALUES (?, ?, ?, 'waitlist', ?, ?, ?)")
      .bind(id, entry.profile_id, entry.id, "Uma vaga abriu para você", `${entry.service_name} com ${match.professionalName}: ${day.split("-").reverse().join("/")} às ${prettyTime}. A vaga ainda precisa ser confirmada.`, match.startsAt));
    writes.push(db.prepare("UPDATE waitlist SET status = 'notified', notified_start_at = ? WHERE id = ?")
      .bind(match.startsAt, entry.id));
  }
  if (writes.length) await db.batch(writes);
}

async function notificationRows(db: Db, profile: Profile) {
  const sql = profile.role === "admin"
    ? `SELECT n.*, p.name AS profile_name FROM notifications n JOIN demo_profiles p ON p.id = n.profile_id ORDER BY n.created_at DESC LIMIT 40`
    : `SELECT n.*, p.name AS profile_name FROM notifications n JOIN demo_profiles p ON p.id = n.profile_id WHERE n.profile_id = ? ORDER BY n.created_at DESC LIMIT 40`;
  const result = profile.role === "admin" ? await db.prepare(sql).all<Record<string, unknown>>() : await db.prepare(sql).bind(profile.id).all<Record<string, unknown>>();
  return result.results.map((row) => ({
    id: row.id, profileId: row.profile_id, profileName: row.profile_name, kind: row.kind,
    title: row.title, message: row.message, startsAt: row.starts_at,
    waitlistId: row.waitlist_id, appointmentId: row.appointment_id,
    readAt: row.read_at, createdAt: row.created_at,
  }));
}

async function waitlistRows(db: Db, profile: Profile) {
  const scope = profile.role === "client" ? "w.profile_id = ?"
    : profile.role === "professional" ? "(w.professional_id = ? OR (w.professional_id IS NULL AND sp.professional_id = ?))" : "1 = 1";
  const params = profile.role === "client" ? [profile.id]
    : profile.role === "professional" ? [profile.professional_id, profile.professional_id] : [];
  const rows = await db.prepare(`
    SELECT DISTINCT w.id, w.profile_id, w.service_id, w.professional_id, w.date_from, w.date_to,
      w.preference, w.status, w.notified_start_at, c.name AS client_name, s.name AS service_name,
      p.name AS professional_name
    FROM waitlist w
    JOIN demo_profiles dp ON dp.id = w.profile_id
    JOIN clients c ON c.id = dp.client_id
    JOIN services s ON s.id = w.service_id
    LEFT JOIN service_professionals sp ON sp.service_id = w.service_id
    LEFT JOIN professionals p ON p.id = COALESCE(w.professional_id, sp.professional_id)
    WHERE ${scope} AND w.status IN ('open', 'notified')
    ORDER BY w.date_from, w.created_at DESC LIMIT 100
  `).bind(...params).all<Record<string, unknown>>();
  return rows.results.map((row) => ({
    id: row.id, profileId: row.profile_id, clientName: profile.role === "client" ? undefined : row.client_name,
    serviceId: row.service_id, serviceName: row.service_name, professionalId: row.professional_id,
    professionalName: row.professional_name, dateFrom: row.date_from, dateTo: row.date_to,
    preference: row.preference, status: row.status, notifiedStartAt: row.notified_start_at,
  }));
}

async function availabilityRows(db: Db, professionalId?: string | null) {
  const rows = professionalId
    ? await db.prepare(`SELECT a.*, p.name AS professional_name FROM weekly_availability a JOIN professionals p ON p.id = a.professional_id WHERE a.professional_id = ? ORDER BY a.weekday, a.start_minute`).bind(professionalId).all<Record<string, unknown>>()
    : await db.prepare(`SELECT a.*, p.name AS professional_name FROM weekly_availability a JOIN professionals p ON p.id = a.professional_id ORDER BY p.name, a.weekday, a.start_minute`).all<Record<string, unknown>>();
  return rows.results.map((row) => ({
    id: row.id, professionalId: row.professional_id, professionalName: row.professional_name,
    weekday: row.weekday, startMinute: row.start_minute, endMinute: row.end_minute,
    enabled: Boolean(row.enabled),
  }));
}

async function blockRows(db: Db, profile: Profile) {
  const scope = profile.role === "professional" ? "(b.professional_id = ? OR b.professional_id IS NULL)" : "1 = 1";
  const query = `
    SELECT b.*, p.name AS professional_name, r.name AS resource_name
    FROM schedule_blocks b LEFT JOIN professionals p ON p.id = b.professional_id
    LEFT JOIN resources r ON r.id = b.resource_id
    WHERE ${scope} AND b.ends_at >= ? ORDER BY b.starts_at LIMIT 100
  `;
  const rows = profile.role === "professional"
    ? await db.prepare(query).bind(profile.professional_id, `${localToday()} 00:00`).all<Record<string, unknown>>()
    : await db.prepare(query).bind(`${localToday()} 00:00`).all<Record<string, unknown>>();
  return rows.results.map((row) => ({
    id: row.id, professionalId: row.professional_id, professionalName: row.professional_name,
    resourceId: row.resource_id, resourceName: row.resource_name, startsAt: row.starts_at,
    endsAt: row.ends_at, kind: row.kind, note: row.note,
  }));
}

async function metrics(db: Db, from: string, to: string) {
  if (!validDay(from) || !validDay(to) || from > to) fail(400, "Período de indicadores inválido.");
  const appointments = await db.prepare(`
    SELECT a.status, a.starts_at, a.ends_at, a.duration_minutes, s.name AS service_name, s.price_cents
    FROM appointments a JOIN services s ON s.id = a.service_id
    WHERE a.starts_at >= ? AND a.starts_at < ? ORDER BY a.starts_at
  `).bind(`${from} 00:00`, `${shiftDay(to, 1)} 00:00`).all<{
    status: string; starts_at: string; ends_at: string; duration_minutes: number; service_name: string; price_cents: number;
  }>();
  const availability = await db.prepare("SELECT professional_id, weekday, start_minute, end_minute FROM weekly_availability WHERE enabled = 1").all<{ professional_id: string; weekday: number; start_minute: number; end_minute: number }>();
  const blocks = await db.prepare("SELECT professional_id, starts_at, ends_at FROM schedule_blocks WHERE starts_at < ? AND ends_at > ?").bind(`${shiftDay(to, 1)} 00:00`, `${from} 00:00`).all<{ professional_id: string | null; starts_at: string; ends_at: string }>();
  const daily = new Map<string, { label: string; scheduled: number; cancelled: number }>();
  let capacityMinutes = 0;
  for (let day = from; day <= to; day = shiftDay(day, 1)) {
    const weekday = weekdayOf(day);
    const rules = availability.results.filter((rule) => rule.weekday === weekday);
    let capacity = rules.reduce((total, rule) => total + rule.end_minute - rule.start_minute, 0);
    for (const block of blocks.results.filter((item) => item.professional_id)) {
      if (block.starts_at.slice(0, 10) !== day) continue;
      const start = minuteStamp(block.starts_at) % 1440;
      const end = minuteStamp(block.ends_at) % 1440;
      capacity -= Math.max(0, end - start);
    }
    capacityMinutes += Math.max(0, capacity);
    const weekdayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");
    daily.set(day, { label: weekdayLabel.charAt(0).toUpperCase() + weekdayLabel.slice(1, 3), scheduled: 0, cancelled: 0 });
  }
  const byService = new Map<string, number>();
  let cancelled = 0;
  let noShow = 0;
  let active = 0;
  let minutes = 0;
  let projectedValue = 0;
  for (const appointment of appointments.results) {
    const day = appointment.starts_at.slice(0, 10);
    const item = daily.get(day);
    if (appointment.status === "cancelled") { cancelled++; if (item) item.cancelled++; continue; }
    if (appointment.status === "no_show") { noShow++; continue; }
    active++;
    minutes += appointment.duration_minutes;
    projectedValue += appointment.price_cents;
    byService.set(appointment.service_name, (byService.get(appointment.service_name) ?? 0) + 1);
    if (item) item.scheduled++;
  }
  const total = appointments.results.length;
  return {
    total, active, cancelled, noShow,
    cancellationRate: total ? Math.round((cancelled / total) * 100) : 0,
    noShowRate: total ? Math.round((noShow / total) * 100) : 0,
    occupancy: capacityMinutes ? Math.min(100, Math.round((minutes / capacityMinutes) * 100)) : 0,
    projectedValue, capacityMinutes, occupiedMinutes: minutes,
    trend: [...daily.entries()].map(([date, value]) => ({ date, ...value })),
    services: [...byService.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}

async function scheduleChange(db: Db, request: Request, profile: Profile, appointmentId: string, body: Record<string, unknown>) {
  const appointment = await db.prepare("SELECT * FROM appointments WHERE id = ?").bind(appointmentId).first<Record<string, unknown>>();
  if (!appointment) fail(404, "Agendamento não encontrado.");
  const owns = profile.role === "client" ? appointment.client_id === profile.client_id
    : profile.role === "professional" ? appointment.professional_id === profile.professional_id : profile.role === "admin";
  if (!owns) fail(403, "Este agendamento não pertence ao seu perfil.");
  const clientProfile = await db.prepare("SELECT id FROM demo_profiles WHERE client_id = ? AND role = 'client' LIMIT 1")
    .bind(String(appointment.client_id)).first<{ id: string }>();
  const clientProfileId = clientProfile?.id ?? String(appointment.created_by);
  const action = body.action;
  const oldState = { startsAt: appointment.starts_at, endsAt: appointment.ends_at, status: appointment.status, professionalId: appointment.professional_id, resourceId: appointment.resource_id };
  const clientOwner = profile.role === "client";
  if ((action === "cancel" || action === "reschedule") && clientOwner) {
    const now = minuteStamp(localNowWall());
    const starts = minuteStamp(String(appointment.starts_at));
    const service = await getService(db, String(appointment.service_id));
    const cutoff = service?.cancel_hours ?? 12;
    if (starts - now < cutoff * 60) fail(403, `Cancelamentos e reagendamentos podem ser feitos até ${cutoff} horas antes.`);
  }
  if (appointment.status === "cancelled" || appointment.status === "completed" || appointment.status === "no_show") fail(409, "Este atendimento já foi encerrado.");
  const admin = profile.role === "admin";
  const professional = profile.role === "professional";
  const ownerClient = clientOwner;
  const now = new Date().toISOString();

  if (action === "cancel") {
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 180) : "Cancelado no sistema";
    const newValue = { status: "cancelled", reason };
    await db.batch([
      db.prepare("UPDATE appointments SET status = 'cancelled', cancel_reason = ?, updated_at = ? WHERE id = ?").bind(reason, now, appointmentId),
      db.prepare("INSERT INTO appointment_events (id, appointment_id, actor_profile_id, action, old_value, new_value) VALUES (?, ?, ?, 'cancelled', ?, ?)")
        .bind(crypto.randomUUID(), appointmentId, profile.id, JSON.stringify(oldState), JSON.stringify(newValue)),
      db.prepare("INSERT INTO notifications (id, profile_id, appointment_id, kind, title, message, starts_at) VALUES (?, 'profile-admin', ?, 'appointment', 'Agendamento cancelado', ?, ?)")
        .bind(crypto.randomUUID(), appointmentId, `O atendimento foi cancelado por ${profile.name}.`, String(appointment.starts_at)),
      db.prepare("INSERT INTO notifications (id, profile_id, appointment_id, kind, title, message, starts_at) VALUES (?, ?, ?, 'appointment', 'Cancelamento registrado', ?, ?)")
        .bind(crypto.randomUUID(), clientProfileId, appointmentId, "O cancelamento deste horário foi registrado no sistema.", String(appointment.starts_at)),
    ]);
    await notifyWaitlistForDate(db, String(appointment.starts_at).slice(0, 10));
    return response({ ok: true, message: "Agendamento cancelado. A vaga foi atualizada na agenda." });
  }

  if (action === "reschedule") {
    if (!ownerClient && !admin) fail(403, "Somente o cliente ou a administração pode reagendar este atendimento.");
    if (appointment.status !== "scheduled" && appointment.status !== "confirmed") fail(409, "Este atendimento não pode mais ser reagendado.");
    const date = typeof body.date === "string" ? body.date : "";
    const startsAt = typeof body.startsAt === "string" ? body.startsAt : "";
    const professionalId = typeof body.professionalId === "string" ? body.professionalId : String(appointment.professional_id);
    const slots = await getSlots(db, String(appointment.service_id), date, professionalId);
    const slot = slots.find((candidate) => candidate.startsAt === startsAt);
    if (!slot) fail(409, "Esse horário acabou de ficar indisponível. Atualize a busca e escolha outro.");
    const newValue = { startsAt: slot.startsAt, endsAt: slot.endsAt, professionalId: slot.professionalId, resourceId: slot.resourceId, status: appointment.status };
    try {
      await db.batch([
        db.prepare("UPDATE appointments SET starts_at = ?, ends_at = ?, professional_id = ?, resource_id = ?, buffer_minutes = ?, updated_at = ? WHERE id = ?")
          .bind(slot.startsAt, slot.endsAt, slot.professionalId, slot.resourceId, slot.bufferMinutes, now, appointmentId),
        db.prepare("INSERT INTO appointment_events (id, appointment_id, actor_profile_id, action, old_value, new_value) VALUES (?, ?, ?, 'rescheduled', ?, ?)")
          .bind(crypto.randomUUID(), appointmentId, profile.id, JSON.stringify(oldState), JSON.stringify(newValue)),
        db.prepare("INSERT INTO notifications (id, profile_id, appointment_id, kind, title, message, starts_at) VALUES (?, ?, ?, 'appointment', 'Novo horário confirmado', ?, ?)")
          .bind(crypto.randomUUID(), clientProfileId, appointmentId, `Seu novo horário é ${slot.startsAt}.`, slot.startsAt),
      ]);
    } catch (error) {
      if (String(error).includes("SCHEDULE_CONFLICT")) fail(409, "Esse horário foi ocupado ao mesmo tempo por outro agendamento. Atualize a busca.");
      throw error;
    }
    await notifyWaitlistForDate(db, String(appointment.starts_at).slice(0, 10));
    return response({ ok: true, message: "Horário reagendado e histórico atualizado." });
  }

  if (action === "confirm" || action === "completed" || action === "no_show") {
    if (action !== "confirm" && !admin && !professional) fail(403, "Somente a equipe pode registrar a conclusão ou a falta.");
    if (professional && appointment.professional_id !== profile.professional_id) fail(403, "Você só pode atualizar os atendimentos da sua agenda.");
    const nextStatus = action === "confirm" ? "confirmed" : action;
    if (nextStatus === appointment.status) return response({ ok: true, message: "A situação já estava atualizada." });
    const newValue = { status: nextStatus };
    await db.batch([
      db.prepare("UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?").bind(nextStatus, now, appointmentId),
      db.prepare("INSERT INTO appointment_events (id, appointment_id, actor_profile_id, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), appointmentId, profile.id, nextStatus, JSON.stringify(oldState), JSON.stringify(newValue)),
      db.prepare("INSERT INTO notifications (id, profile_id, appointment_id, kind, title, message, starts_at) VALUES (?, ?, ?, 'appointment', ?, ?, ?)")
        .bind(crypto.randomUUID(), clientProfileId, appointmentId, nextStatus === "confirmed" ? "Presença confirmada" : nextStatus === "completed" ? "Atendimento concluído" : "Falta registrada", nextStatus === "confirmed" ? "Seu horário está confirmado." : nextStatus === "completed" ? "Seu atendimento foi marcado como concluído." : "A equipe registrou ausência neste horário.", String(appointment.starts_at)),
    ]);
    return response({ ok: true, message: nextStatus === "confirmed" ? "Atendimento confirmado." : nextStatus === "completed" ? "Atendimento concluído." : "Falta registrada." });
  }
  fail(400, "Ação de agendamento inválida.");
}

async function createAppointment(db: Db, request: Request, profile: Profile, body: Record<string, unknown>) {
  if (profile.role !== "client" || !profile.client_id) fail(403, "Entre com um perfil de cliente para reservar um horário.");
  const serviceId = typeof body.serviceId === "string" ? body.serviceId : "";
  const professionalId = typeof body.professionalId === "string" ? body.professionalId : "";
  const startsAt = typeof body.startsAt === "string" ? body.startsAt : "";
  const day = startsAt.slice(0, 10);
  const slot = (await getSlots(db, serviceId, day, professionalId)).find((item) => item.startsAt === startsAt);
  if (!slot) fail(409, "O horário não está mais livre. Atualize as opções antes de confirmar.");
  const service = await getService(db, serviceId);
  if (!service) fail(404, "Serviço não encontrado.");
  const appointmentId = crypto.randomUUID();
  const code = `VZ-${Math.floor(1000 + Math.random() * 9000)}`;
  try {
    await db.batch([
      db.prepare(`INSERT INTO appointments
        (id, code, client_id, service_id, professional_id, resource_id, starts_at, ends_at, duration_minutes, buffer_minutes, status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`)
        .bind(appointmentId, code, profile.client_id, serviceId, slot.professionalId, slot.resourceId, slot.startsAt, slot.endsAt, slot.durationMinutes, slot.bufferMinutes, profile.id),
      db.prepare("INSERT INTO appointment_events (id, appointment_id, actor_profile_id, action, old_value, new_value) VALUES (?, ?, ?, 'created', '{}', ?)")
        .bind(crypto.randomUUID(), appointmentId, profile.id, JSON.stringify({ status: "scheduled", startsAt: slot.startsAt, serviceId, professionalId: slot.professionalId })),
      db.prepare("INSERT INTO notifications (id, profile_id, appointment_id, kind, title, message, starts_at) VALUES (?, ?, ?, 'appointment', 'Pedido de horário recebido', ?, ?)")
        .bind(crypto.randomUUID(), profile.id, appointmentId, `${service.name} com ${slot.professionalName} em ${slot.startsAt}. Código ${code}.`, slot.startsAt),
      db.prepare("UPDATE waitlist SET status = 'fulfilled' WHERE profile_id = ? AND service_id = ? AND status IN ('open', 'notified') AND date_from <= ? AND date_to >= ?")
        .bind(profile.id, serviceId, day, day),
    ]);
  } catch (error) {
    if (String(error).includes("SCHEDULE_CONFLICT")) fail(409, "Outro atendimento ocupou esse profissional ou sala. Atualize as opções de horário.");
    throw error;
  }
  return response({ ok: true, appointmentId, code, startsAt: slot.startsAt, endsAt: slot.endsAt, professionalName: slot.professionalName, resourceName: slot.resourceName, message: "Seu horário foi solicitado e já aparece na agenda." }, 201);
}

async function createWaitlist(db: Db, profile: Profile, body: Record<string, unknown>) {
  if (profile.role !== "client") fail(403, "A lista de espera é acessada pelo perfil do cliente.");
  const serviceId = typeof body.serviceId === "string" ? body.serviceId : "";
  const dateFrom = body.dateFrom;
  const dateTo = body.dateTo;
  const preference = typeof body.preference === "string" ? body.preference : "any";
  const professionalId = typeof body.professionalId === "string" && body.professionalId ? body.professionalId : null;
  if (!(await getService(db, serviceId))) fail(404, "Escolha um serviço válido.");
  if (!validDay(dateFrom) || !validDay(dateTo) || dateFrom > dateTo || dateFrom < localToday() || dateTo > shiftDay(localToday(), 60)) fail(400, "Escolha um intervalo de datas de até 60 dias.");
  if ((new Date(`${dateTo}T00:00:00Z`).getTime() - new Date(`${dateFrom}T00:00:00Z`).getTime()) / 86400000 > 30) fail(400, "A lista de espera aceita períodos de até 30 dias.");
  if (!["any", "morning", "afternoon"].includes(preference)) fail(400, "Período de preferência inválido.");
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare("INSERT INTO waitlist (id, profile_id, service_id, professional_id, date_from, date_to, preference, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'open')")
      .bind(id, profile.id, serviceId, professionalId, dateFrom, dateTo, preference),
    db.prepare("INSERT INTO notifications (id, profile_id, waitlist_id, kind, title, message) VALUES (?, ?, ?, 'waitlist', 'Você entrou na lista de espera', ?)")
      .bind(crypto.randomUUID(), profile.id, id, "Avisaremos por aqui se surgir um horário que combine com sua preferência."),
  ]);
  return response({ ok: true, message: "Preferência registrada. Os avisos aparecerão dentro do Vezali." }, 201);
}

async function addBlock(db: Db, profile: Profile, body: Record<string, unknown>) {
  if (profile.role !== "admin" && profile.role !== "professional") fail(403, "Somente a equipe pode incluir indisponibilidades.");
  const professionalId = profile.role === "professional" ? profile.professional_id : (typeof body.professionalId === "string" ? body.professionalId : null);
  const resourceId = typeof body.resourceId === "string" ? body.resourceId : null;
  const day = typeof body.date === "string" ? body.date : "";
  const start = parseClock(body.startTime);
  const end = parseClock(body.endTime);
  if (!validDay(day) || day < localToday() || day > shiftDay(localToday(), 180) || start === null || end === null || end <= start) fail(400, "Confira a data e o intervalo de horário.");
  if (Boolean(professionalId) === Boolean(resourceId)) fail(400, "Selecione um único alvo: profissional ou recurso.");
  const startsAt = stamp(day, clockAt(start));
  const endsAt = stamp(day, clockAt(end));
  const conflicts = await db.prepare(`
    SELECT id FROM appointments WHERE status IN (${busyStates}) AND starts_at < ? AND ends_at > ?
      AND ((? IS NOT NULL AND professional_id = ?) OR (? IS NOT NULL AND resource_id = ?)) LIMIT 1
  `).bind(endsAt, startsAt, professionalId, professionalId, resourceId, resourceId).first();
  if (conflicts) fail(409, "Há um atendimento confirmado nesse período. Reorganize o atendimento antes de bloquear.");
  const kind = typeof body.kind === "string" && ["Intervalo", "Ausência", "Folga", "Manutenção"].includes(body.kind) ? body.kind : "Ausência";
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 180) : "";
  const id = crypto.randomUUID();
  await db.prepare("INSERT INTO schedule_blocks (id, professional_id, resource_id, starts_at, ends_at, kind, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, professionalId, resourceId, startsAt, endsAt, kind, note, profile.id).run();
  return response({ ok: true, id, message: "Indisponibilidade adicionada. Os horários desse período saíram da busca." }, 201);
}

async function removeBlock(db: Db, profile: Profile, id: string) {
  const block = await db.prepare("SELECT * FROM schedule_blocks WHERE id = ?").bind(id).first<{ id: string; professional_id: string | null; starts_at: string }>();
  if (!block) fail(404, "Indisponibilidade não encontrada.");
  if (profile.role !== "admin" && !(profile.role === "professional" && profile.professional_id === block.professional_id)) fail(403, "Você não pode alterar essa indisponibilidade.");
  await db.prepare("DELETE FROM schedule_blocks WHERE id = ?").bind(id).run();
  await notifyWaitlistForDate(db, block.starts_at.slice(0, 10));
  return response({ ok: true, message: "Indisponibilidade removida; a disponibilidade e a lista de espera foram atualizadas." });
}

async function updateAvailability(db: Db, profile: Profile, body: Record<string, unknown>) {
  if (profile.role !== "admin") fail(403, "Somente a administração pode alterar a grade semanal.");
  const professionalId = typeof body.professionalId === "string" ? body.professionalId : "";
  const weekday = Number(body.weekday);
  const enabled = body.enabled !== false;
  const start = parseClock(body.startTime);
  const end = parseClock(body.endTime);
  const breakStart = typeof body.breakStart === "string" && body.breakStart ? parseClock(body.breakStart) : null;
  const breakEnd = typeof body.breakEnd === "string" && body.breakEnd ? parseClock(body.breakEnd) : null;
  if (!professionalId || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) fail(400, "Escolha um profissional e um dia da semana.");
  const exists = await db.prepare("SELECT id FROM professionals WHERE id = ? AND active = 1").bind(professionalId).first();
  if (!exists) fail(404, "Profissional não encontrado.");
  const ranges: Array<[number, number]> = [];
  if (enabled) {
    if (start === null || end === null || end <= start) fail(400, "Confira o início e o fim do expediente.");
    if (breakStart !== null || breakEnd !== null) {
      if (breakStart === null || breakEnd === null || breakStart <= start || breakEnd <= breakStart || breakEnd >= end) fail(400, "O intervalo precisa ficar dentro do expediente.");
      ranges.push([start, breakStart], [breakEnd, end]);
    } else ranges.push([start, end]);
  }
  const appointments = await db.prepare(`SELECT starts_at, ends_at, buffer_minutes FROM appointments
    WHERE professional_id = ? AND status IN (${busyStates}) AND starts_at >= ? AND starts_at < ?`)
    .bind(professionalId, `${localToday()} 00:00`, `${shiftDay(localToday(), 61)} 00:00`).all<{ starts_at: string; ends_at: string; buffer_minutes: number }>();
  const conflict = appointments.results.some((appointment) => {
    const day = appointment.starts_at.slice(0, 10);
    if (weekdayOf(day) !== weekday) return false;
    const startMinute = Number(appointment.starts_at.slice(11, 13)) * 60 + Number(appointment.starts_at.slice(14, 16));
    const endMinute = Number(appointment.ends_at.slice(11, 13)) * 60 + Number(appointment.ends_at.slice(14, 16)) + appointment.buffer_minutes;
    return !ranges.some(([rangeStart, rangeEnd]) => startMinute >= rangeStart && endMinute <= rangeEnd);
  });
  if (conflict) fail(409, "Essa mudança deixaria um atendimento existente fora do horário de trabalho.");
  const statements: D1PreparedStatement[] = [db.prepare("DELETE FROM weekly_availability WHERE professional_id = ? AND weekday = ?").bind(professionalId, weekday)];
  for (const [rangeStart, rangeEnd] of ranges) {
    statements.push(db.prepare("INSERT INTO weekly_availability (professional_id, weekday, start_minute, end_minute, enabled) VALUES (?, ?, ?, ?, 1)").bind(professionalId, weekday, rangeStart, rangeEnd));
  }
  await db.batch(statements);
  for (let day = localToday(); day <= shiftDay(localToday(), 21); day = shiftDay(day, 1)) {
    if (weekdayOf(day) === weekday) await notifyWaitlistForDate(db, day);
  }
  return response({ ok: true, message: "Grade semanal atualizada. A busca e a lista de espera foram recalculadas." });
}

async function updateService(db: Db, serviceId: string, body: Record<string, unknown>) {
  const duration = Number(body.durationMinutes);
  const buffer = Number(body.bufferMinutes);
  const price = Number(body.priceCents);
  if (!Number.isInteger(duration) || duration < 15 || duration > 240) fail(400, "A duração deve ficar entre 15 e 240 minutos.");
  if (!Number.isInteger(buffer) || buffer < 0 || buffer > 60) fail(400, "O intervalo deve ficar entre 0 e 60 minutos.");
  if (!Number.isInteger(price) || price < 0 || price > 1000000) fail(400, "Informe um preço válido.");
  const result = await db.prepare("UPDATE services SET duration_minutes = ?, buffer_minutes = ?, price_cents = ? WHERE id = ? AND active = 1")
    .bind(duration, buffer, price, serviceId).run();
  if (!result.meta.changes) fail(404, "Serviço não encontrado.");
  return response({ ok: true, message: "Duração, intervalo e preço atualizados." });
}

async function route(request: Request, method: string) {
  try {
    const db = database();
    await ensureDemoSeeded(db);
    const url = new URL(request.url);
    const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
    const body = method === "POST" || method === "PATCH" ? await request.json().catch(() => ({})) as Record<string, unknown> : {};

    if (parts[0] === "health" && method === "GET") return response({ ok: true, database: "Cloudflare D1", demoData: "ready" });

    if (parts[0] === "bootstrap" && method === "GET") {
      const profile = await currentProfile(request, db);
      const [profiles, services, providers, resources, appointments, notifications, waitlistRowsResult] = await Promise.all([
        db.prepare("SELECT id, role, name, subtitle, accent FROM demo_profiles ORDER BY CASE role WHEN 'client' THEN 1 WHEN 'professional' THEN 2 ELSE 3 END, name").all<Record<string, unknown>>(),
        servicesForClient(db),
        db.prepare("SELECT p.id, p.name, p.title, p.bio, p.accent, GROUP_CONCAT(sp.service_id) AS service_ids FROM professionals p LEFT JOIN service_professionals sp ON sp.professional_id = p.id WHERE p.active = 1 GROUP BY p.id ORDER BY p.name").all<Record<string, unknown>>(),
        db.prepare("SELECT id, name, resource_type, description FROM resources WHERE active = 1 ORDER BY name").all<Record<string, unknown>>(),
        profile ? appointmentRows(db, profile) : Promise.resolve([]),
        profile ? notificationRows(db, profile) : Promise.resolve([]),
        profile ? waitlistRows(db, profile) : Promise.resolve([]),
      ]);
      const team = providers.results.map((provider) => ({
        id: provider.id, name: provider.name, title: provider.title, bio: provider.bio,
        accent: provider.accent, serviceIds: String(provider.service_ids ?? "").split(",").filter(Boolean),
      }));
      const staffProfile = profile && profile.role !== "client" ? profile : null;
      const [availability, blocks] = staffProfile ? await Promise.all([
        availabilityRows(db, staffProfile.role === "professional" ? staffProfile.professional_id : null),
        blockRows(db, staffProfile),
      ]) : [[], []];
      return response({
        profile: safeProfile(profile),
        profiles: profiles.results.map((item) => ({ id: item.id, role: item.role, name: item.name, subtitle: item.subtitle, accent: item.accent })),
        services, professionals: team, resources: profile?.role === "admin" ? resources.results : [],
        appointments, notifications, waitlist: waitlistRowsResult,
        availability, blocks, today: localToday(),
        rules: { minLeadMinutes: 120, maxAdvanceDays: 60, cancelHours: 12, slotStepMinutes: 30 },
      });
    }

    if (parts[0] === "profile" && method === "POST") {
      const viewer = viewerId();
      if (!viewer) fail(401, "Entre no Site para acessar a agenda.");
      const profileId = typeof body.profileId === "string" ? body.profileId : "";
      const profile = await db.prepare("SELECT id FROM demo_profiles WHERE id = ?").bind(profileId).first();
      if (!profile) fail(404, "Perfil não encontrado.");
      const sessionId = crypto.randomUUID();
      const old = cookieValue(request, "vezali_session");
      const writes: D1PreparedStatement[] = [];
      if (old) writes.push(db.prepare("DELETE FROM app_sessions WHERE id = ? AND viewer_id = ?").bind(old, viewer));
      writes.push(db.prepare("INSERT INTO app_sessions (id, profile_id, viewer_id, expires_at) VALUES (?, ?, ?, ?)").bind(sessionId, profileId, viewer, Date.now() + 8 * 60 * 60 * 1000));
      await db.batch(writes);
      return response({ ok: true }, 200, { "Set-Cookie": cookieHeader(request, sessionId, 8 * 60 * 60) });
    }

    if (parts[0] === "profile" && method === "DELETE") {
      const viewer = viewerId();
      const old = cookieValue(request, "vezali_session");
      if (viewer && old) await db.prepare("DELETE FROM app_sessions WHERE id = ? AND viewer_id = ?").bind(old, viewer).run();
      return response({ ok: true }, 200, { "Set-Cookie": cookieHeader(request, "", 0) });
    }

    if (parts[0] === "register" && method === "POST") {
      const viewer = viewerId();
      if (!viewer) fail(401, "Entre no Site para criar um perfil.");
      const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
      const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
      if (name.length < 2 || name.length > 80) fail(400, "Informe um nome entre 2 e 80 caracteres.");
      if (phone && !/^[+()\d\s.-]{8,30}$/.test(phone)) fail(400, "Confira o telefone informado.");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Confira o e-mail informado.");
      const clientId = `client-${crypto.randomUUID()}`;
      const profileId = `profile-${crypto.randomUUID()}`;
      const sessionId = crypto.randomUUID();
      await db.batch([
        db.prepare("INSERT INTO clients (id, name, phone, email) VALUES (?, ?, ?, ?)").bind(clientId, name, phone, email || null),
        db.prepare("INSERT INTO demo_profiles (id, role, name, subtitle, client_id, accent) VALUES (?, 'client', ?, 'Cliente', ?, 'blue')").bind(profileId, name, clientId),
        db.prepare("INSERT INTO app_sessions (id, profile_id, viewer_id, expires_at) VALUES (?, ?, ?, ?)").bind(sessionId, profileId, viewer, Date.now() + 8 * 60 * 60 * 1000),
      ]);
      return response({ ok: true, profileId }, 201, { "Set-Cookie": cookieHeader(request, sessionId, 8 * 60 * 60) });
    }

    if (parts[0] === "slots" && method === "GET") {
      const profile = await requireProfile(request, db);
      const serviceId = url.searchParams.get("serviceId") ?? "";
      const day = url.searchParams.get("date") ?? "";
      const professionalId = url.searchParams.get("professionalId") || null;
      if (profile.role === "professional" && professionalId && professionalId !== profile.professional_id) fail(403, "Seu perfil só pode consultar a própria agenda.");
      const slots = await getSlots(db, serviceId, day, professionalId);
      return response({ slots, date: day, updatedAt: new Date().toISOString() });
    }

    if (parts[0] === "appointments" && parts.length === 1 && method === "GET") {
      const profile = await requireProfile(request, db);
      const rows = await appointmentRows(db, profile, url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ? `${shiftDay(url.searchParams.get("to")!, 1)} 00:00` : undefined);
      return response({ appointments: rows });
    }
    if (parts[0] === "appointments" && parts.length === 1 && method === "POST") {
      const profile = await requireProfile(request, db);
      return createAppointment(db, request, profile, body);
    }
    if (parts[0] === "appointments" && parts[1] && parts[2] === "history" && method === "GET") {
      const profile = await requireProfile(request, db);
      const appointment = await db.prepare("SELECT client_id, professional_id FROM appointments WHERE id = ?").bind(parts[1]).first<{ client_id: string; professional_id: string }>();
      if (!appointment) fail(404, "Agendamento não encontrado.");
      const allowed = profile.role === "admin" || (profile.role === "client" && appointment.client_id === profile.client_id) || (profile.role === "professional" && appointment.professional_id === profile.professional_id);
      if (!allowed) fail(403, "Seu perfil não pode ver esse histórico.");
      const rows = await db.prepare("SELECT e.action, e.old_value, e.new_value, e.created_at, p.name AS actor_name FROM appointment_events e JOIN demo_profiles p ON p.id = e.actor_profile_id WHERE e.appointment_id = ? ORDER BY e.created_at DESC").bind(parts[1]).all<Record<string, unknown>>();
      return response({ events: rows.results.map((item) => ({ action: item.action, oldValue: JSON.parse(String(item.old_value)), newValue: JSON.parse(String(item.new_value)), createdAt: item.created_at, actorName: item.actor_name })) });
    }
    if (parts[0] === "appointments" && parts[1] && method === "PATCH") {
      const profile = await requireProfile(request, db);
      return scheduleChange(db, request, profile, parts[1], body);
    }

    if (parts[0] === "waitlist" && method === "GET") {
      const profile = await requireProfile(request, db);
      return response({ waitlist: await waitlistRows(db, profile) });
    }
    if (parts[0] === "waitlist" && method === "POST") {
      const profile = await requireProfile(request, db);
      return createWaitlist(db, profile, body);
    }
    if (parts[0] === "waitlist" && parts[1] && method === "DELETE") {
      const profile = await requireProfile(request, db);
      const item = await db.prepare("SELECT profile_id FROM waitlist WHERE id = ?").bind(parts[1]).first<{ profile_id: string }>();
      if (!item) fail(404, "Entrada da lista de espera não encontrada.");
      if (profile.role !== "admin" && item.profile_id !== profile.id) fail(403, "Você só pode remover a própria entrada.");
      await db.prepare("UPDATE waitlist SET status = 'cancelled' WHERE id = ?").bind(parts[1]).run();
      return response({ ok: true, message: "Entrada removida da lista de espera." });
    }

    if (parts[0] === "notifications" && method === "GET") {
      const profile = await requireProfile(request, db);
      return response({ notifications: await notificationRows(db, profile) });
    }
    if (parts[0] === "notifications" && parts[1] && method === "PATCH") {
      const profile = await requireProfile(request, db);
      const item = await db.prepare("SELECT profile_id FROM notifications WHERE id = ?").bind(parts[1]).first<{ profile_id: string }>();
      if (!item) fail(404, "Aviso não encontrado.");
      if (profile.role !== "admin" && item.profile_id !== profile.id) fail(403, "Seu perfil não pode alterar esse aviso.");
      await db.prepare("UPDATE notifications SET read_at = ? WHERE id = ?").bind(new Date().toISOString(), parts[1]).run();
      return response({ ok: true });
    }

    if (parts[0] === "admin" && parts[1] === "metrics" && method === "GET") {
      const profile = await requireProfile(request, db, ["admin"]);
      const from = url.searchParams.get("from") ?? shiftDay(localToday(), -1);
      const to = url.searchParams.get("to") ?? shiftDay(localToday(), 5);
      return response({ metrics: await metrics(db, from, to), profile: safeProfile(profile) });
    }
    if (parts[0] === "admin" && parts[1] === "agenda" && method === "GET") {
      const profile = await requireProfile(request, db, ["admin", "professional"]);
      const from = url.searchParams.get("from") ?? localToday();
      const to = url.searchParams.get("to") ?? shiftDay(from, 6);
      const professionalFilter = url.searchParams.get("professionalId");
      let rows = await appointmentRows(db, profile, `${from} 00:00`, `${shiftDay(to, 1)} 00:00`);
      if (professionalFilter) rows = rows.filter((item) => item.professionalId === professionalFilter);
      return response({ appointments: rows, from, to });
    }
    if (parts[0] === "admin" && parts[1] === "availability" && method === "GET") {
      const profile = await requireProfile(request, db, ["admin", "professional"]);
      const id = profile.role === "professional" ? profile.professional_id : url.searchParams.get("professionalId");
      return response({ availability: await availabilityRows(db, id) });
    }
    if (parts[0] === "admin" && parts[1] === "availability" && method === "PATCH") {
      const profile = await requireProfile(request, db, ["admin"]);
      return updateAvailability(db, profile, body);
    }
    if (parts[0] === "admin" && parts[1] === "blocks" && method === "GET") {
      const profile = await requireProfile(request, db, ["admin", "professional"]);
      return response({ blocks: await blockRows(db, profile) });
    }
    if (parts[0] === "admin" && parts[1] === "blocks" && parts.length === 2 && method === "POST") {
      const profile = await requireProfile(request, db, ["admin", "professional"]);
      return addBlock(db, profile, body);
    }
    if (parts[0] === "admin" && parts[1] === "blocks" && parts[2] && method === "DELETE") {
      const profile = await requireProfile(request, db, ["admin", "professional"]);
      return removeBlock(db, profile, parts[2]);
    }
    if (parts[0] === "admin" && parts[1] === "services" && parts[2] && method === "PATCH") {
      await requireProfile(request, db, ["admin"]);
      return updateService(db, parts[2], body);
    }

    if (parts[0] === "agenda" && method === "GET") {
      const profile = await requireProfile(request, db);
      const from = url.searchParams.get("from") ?? localToday();
      const to = url.searchParams.get("to") ?? shiftDay(from, 6);
      return response({ appointments: await appointmentRows(db, profile, `${from} 00:00`, `${shiftDay(to, 1)} 00:00`), from, to });
    }

    return response({ error: "Rota não encontrada." }, 404);
  } catch (error) {
    if (error instanceof ApiError) return response({ error: error.message }, error.status);
    if (String(error).includes("SCHEDULE_CONFLICT")) return response({ error: "Esse horário acabou de ficar indisponível. Atualize a busca." }, 409);
    return response({ error: "Não foi possível concluir esta ação agora. Tente novamente." }, 500);
  }
}

export const GET = (request: Request) => route(request, "GET");
export const POST = (request: Request) => route(request, "POST");
export const PATCH = (request: Request) => route(request, "PATCH");
export const DELETE = (request: Request) => route(request, "DELETE");
