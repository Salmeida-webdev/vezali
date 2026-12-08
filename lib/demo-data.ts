type Db = D1Database;

const demoClients = [
  { id: "client-marina", name: "Cliente Demonstração 01", phone: "Não informado", email: "cliente01@example.com" },
  { id: "client-daniel", name: "Cliente Demonstração 02", phone: "Não informado", email: "cliente02@example.com" },
  { id: "client-heloisa", name: "Cliente Demonstração 03", phone: "Não informado", email: "cliente03@example.com" },
];

const professionals = [
  { id: "pro-camila", name: "Profissional Demonstração 01", title: "Fisioterapeuta", bio: "Movimento, mobilidade e retorno gradual às atividades.", accent: "blue" },
  { id: "pro-livia", name: "Profissional Demonstração 02", title: "Nutricionista", bio: "Nutrição prática, acolhedora e possível no dia a dia.", accent: "amber" },
  { id: "pro-rafael", name: "Profissional Demonstração 03", title: "Psicólogo", bio: "Escuta individual com foco em bem-estar e rotina.", accent: "rose" },
  { id: "pro-joana", name: "Profissional Demonstração 04", title: "Fisioterapeuta", bio: "Exercício terapêutico, equilíbrio e movimento consciente.", accent: "ice" },
];

const clientsProfiles = [
  { id: "profile-marina", role: "client", name: "Cliente Demonstração 01", subtitle: "Cliente · agenda pessoal", clientId: "client-marina", professionalId: null, accent: "blue" },
  { id: "profile-daniel", role: "client", name: "Cliente Demonstração 02", subtitle: "Cliente · agenda pessoal", clientId: "client-daniel", professionalId: null, accent: "amber" },
  { id: "profile-camila", role: "professional", name: "Profissional Demonstração 01", subtitle: "Profissional · fisioterapia", clientId: null, professionalId: "pro-camila", accent: "ice" },
  { id: "profile-admin", role: "admin", name: "Administração Vezali", subtitle: "Administração · coordenação", clientId: null, professionalId: null, accent: "rose" },
];

const resources = [
  { id: "resource-consult-1", name: "Sala Horizonte", resourceType: "consultation", description: "Consultas individuais" },
  { id: "resource-consult-2", name: "Sala Maré", resourceType: "consultation", description: "Consultas individuais" },
  { id: "resource-move-1", name: "Sala Movimento", resourceType: "treatment", description: "Atendimentos e avaliações" },
  { id: "resource-move-2", name: "Sala Brisa", resourceType: "treatment", description: "Atendimentos e avaliações" },
  { id: "resource-studio", name: "Estúdio Azul", resourceType: "studio", description: "Atividades em grupo" },
];

const services = [
  { id: "service-physio", name: "Fisioterapia individual", category: "Movimento", summary: "Um encontro individual para cuidar da mobilidade e voltar ao que faz bem.", duration: 50, buffer: 10, price: 16000, resourceType: "treatment", image: "/assets/physiotherapy-session.webp", cancelHours: 12, professionals: ["pro-camila", "pro-joana"] },
  { id: "service-nutrition", name: "Consulta nutricional", category: "Nutrição", summary: "Orientação prática e personalizada para a sua rotina alimentar.", duration: 45, buffer: 10, price: 14000, resourceType: "consultation", image: "/assets/nutrition-consultation.webp", cancelHours: 12, professionals: ["pro-livia"] },
  { id: "service-therapy", name: "Escuta individual", category: "Bem-estar", summary: "Um espaço reservado para conversar com acolhimento e atenção.", duration: 50, buffer: 10, price: 18000, resourceType: "consultation", image: "/assets/counseling-session.webp", cancelHours: 12, professionals: ["pro-rafael"] },
  { id: "service-mobility", name: "Movimento em grupo", category: "Movimento", summary: "Prática guiada de equilíbrio e alongamento em turma pequena.", duration: 60, buffer: 15, price: 12000, resourceType: "studio", image: "/assets/movement-class.webp", cancelHours: 12, professionals: ["pro-camila", "pro-joana"] },
  { id: "service-posture", name: "Avaliação postural", category: "Avaliação", summary: "Uma avaliação individual para entender hábitos e possibilidades de movimento.", duration: 30, buffer: 10, price: 9500, resourceType: "treatment", image: "/assets/posture-assessment.webp", cancelHours: 12, professionals: ["pro-camila"] },
];

function localToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function shiftDay(day: string, offset: number) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + offset));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

function stamp(day: string, time: string) {
  return `${day} ${time}`;
}

function addMinutes(value: string, minutes: number) {
  const [day, time] = value.split(" ");
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date, hour, minute + minutes));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")} ${String(next.getUTCHours()).padStart(2, "0")}:${String(next.getUTCMinutes()).padStart(2, "0")}`;
}

export async function ensureDemoSeeded(db: Db) {
  const flag = await db.prepare("SELECT value FROM app_meta WHERE key = ?").bind("demo_seed_v1").first<{ value: string }>();
  if (flag) return;

  await db.batch([
    ...demoClients.map((client) => db.prepare("INSERT OR IGNORE INTO clients (id, name, phone, email) VALUES (?, ?, ?, ?)").bind(client.id, client.name, client.phone, client.email)),
    ...professionals.map((person) => db.prepare("INSERT OR IGNORE INTO professionals (id, name, title, bio, accent, active) VALUES (?, ?, ?, ?, ?, 1)").bind(person.id, person.name, person.title, person.bio, person.accent)),
    ...resources.map((resource) => db.prepare("INSERT OR IGNORE INTO resources (id, name, resource_type, description, active) VALUES (?, ?, ?, ?, 1)").bind(resource.id, resource.name, resource.resourceType, resource.description)),
    ...clientsProfiles.map((profile) => db.prepare("INSERT OR IGNORE INTO demo_profiles (id, role, name, subtitle, client_id, professional_id, accent) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(profile.id, profile.role, profile.name, profile.subtitle, profile.clientId, profile.professionalId, profile.accent)),
  ]);

  await db.batch([
    ...services.map((service) => db.prepare("INSERT OR IGNORE INTO services (id, name, category, summary, duration_minutes, buffer_minutes, price_cents, resource_type, image_path, active, cancel_hours) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)").bind(service.id, service.name, service.category, service.summary, service.duration, service.buffer, service.price, service.resourceType, service.image, service.cancelHours)),
    ...services.flatMap((service) => service.professionals.map((professionalId) => db.prepare("INSERT OR IGNORE INTO service_professionals (service_id, professional_id) VALUES (?, ?)").bind(service.id, professionalId))),
  ]);

  const schedules = professionals.flatMap((person, personIndex) => {
    const rows: Array<{ professionalId: string; weekday: number; start: number; end: number }> = [];
    for (const weekday of [1, 2, 3, 4, 5]) {
      const start = personIndex === 1 ? 540 : personIndex === 2 ? 540 : 480;
      const end = personIndex === 2 ? 1020 : 1080;
      rows.push({ professionalId: person.id, weekday, start, end: 720 });
      rows.push({ professionalId: person.id, weekday, start: 780, end });
    }
    if (person.id === "pro-camila" || person.id === "pro-joana") {
      rows.push({ professionalId: person.id, weekday: 6, start: 540, end: 780 });
    }
    return rows;
  });
  await db.batch(schedules.map((schedule) => db.prepare("INSERT OR IGNORE INTO weekly_availability (professional_id, weekday, start_minute, end_minute, enabled) VALUES (?, ?, ?, ?, 1)").bind(schedule.professionalId, schedule.weekday, schedule.start, schedule.end)));

  const today = localToday();
  const seededAppointments = [
    { id: "appointment-past-done", code: "VZ-2841", clientId: "client-marina", serviceId: "service-physio", professionalId: "pro-camila", resourceId: "resource-move-1", day: shiftDay(today, -1), time: "09:00", status: "completed", actor: "profile-camila" },
    { id: "appointment-past-noshow", code: "VZ-1975", clientId: "client-daniel", serviceId: "service-therapy", professionalId: "pro-rafael", resourceId: "resource-consult-2", day: shiftDay(today, -1), time: "11:00", status: "no_show", actor: "profile-admin" },
    { id: "appointment-past-cancelled", code: "VZ-6302", clientId: "client-marina", serviceId: "service-nutrition", professionalId: "pro-livia", resourceId: "resource-consult-1", day: shiftDay(today, -2), time: "15:00", status: "cancelled", actor: "profile-marina" },
    { id: "appointment-next-1", code: "VZ-4186", clientId: "client-marina", serviceId: "service-physio", professionalId: "pro-camila", resourceId: "resource-move-1", day: shiftDay(today, 1), time: "09:00", status: "confirmed", actor: "profile-admin" },
    { id: "appointment-next-2", code: "VZ-5240", clientId: "client-daniel", serviceId: "service-therapy", professionalId: "pro-rafael", resourceId: "resource-consult-2", day: shiftDay(today, 1), time: "10:30", status: "scheduled", actor: "profile-admin" },
    { id: "appointment-next-3", code: "VZ-3158", clientId: "client-marina", serviceId: "service-nutrition", professionalId: "pro-livia", resourceId: "resource-consult-1", day: shiftDay(today, 1), time: "14:00", status: "confirmed", actor: "profile-admin" },
    { id: "appointment-next-4", code: "VZ-7429", clientId: "client-daniel", serviceId: "service-mobility", professionalId: "pro-joana", resourceId: "resource-studio", day: shiftDay(today, 1), time: "15:00", status: "scheduled", actor: "profile-admin" },
    { id: "appointment-next-5", code: "VZ-8063", clientId: "client-marina", serviceId: "service-posture", professionalId: "pro-camila", resourceId: "resource-move-2", day: shiftDay(today, 2), time: "16:00", status: "scheduled", actor: "profile-admin" },
  ];

  const appointmentStatements = seededAppointments.flatMap((appointment) => {
    const service = services.find((item) => item.id === appointment.serviceId)!;
    const startsAt = stamp(appointment.day, appointment.time);
    const endsAt = addMinutes(startsAt, service.duration);
    return [
      db.prepare("INSERT OR IGNORE INTO appointments (id, code, client_id, service_id, professional_id, resource_id, starts_at, ends_at, duration_minutes, buffer_minutes, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(appointment.id, appointment.code, appointment.clientId, appointment.serviceId, appointment.professionalId, appointment.resourceId, startsAt, endsAt, service.duration, service.buffer, appointment.status, appointment.actor),
      db.prepare("INSERT OR IGNORE INTO appointment_events (id, appointment_id, actor_profile_id, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)").bind(`event-${appointment.id}`, appointment.id, appointment.actor, appointment.status === "cancelled" ? "cancelled" : "created", "{}", JSON.stringify({ status: appointment.status, startsAt })),
    ];
  });

  const blocks = [
    { id: "block-joana-meeting", professionalId: "pro-joana", resourceId: null, day: shiftDay(today, 2), from: "09:00", to: "10:00", kind: "Ausência", note: "Reunião da equipe" },
    { id: "block-room-maintenance", professionalId: null, resourceId: "resource-move-2", day: shiftDay(today, 3), from: "13:00", to: "14:30", kind: "Manutenção", note: "Revisão do espaço" },
  ];
  const blockStatements = blocks.map((block) => db.prepare("INSERT OR IGNORE INTO schedule_blocks (id, professional_id, resource_id, starts_at, ends_at, kind, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(block.id, block.professionalId, block.resourceId, stamp(block.day, block.from), stamp(block.day, block.to), block.kind, block.note, "profile-admin"));

  const waitEntries = [
    { id: "waitlist-marina", profileId: "profile-marina", serviceId: "service-physio", professionalId: "pro-camila", from: shiftDay(today, 1), to: shiftDay(today, 8), preference: "morning" },
    { id: "waitlist-daniel", profileId: "profile-daniel", serviceId: "service-therapy", professionalId: null, from: shiftDay(today, 1), to: shiftDay(today, 6), preference: "any" },
  ];
  const waitStatements = waitEntries.map((entry) => db.prepare("INSERT OR IGNORE INTO waitlist (id, profile_id, service_id, professional_id, date_from, date_to, preference, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'open')").bind(entry.id, entry.profileId, entry.serviceId, entry.professionalId, entry.from, entry.to, entry.preference));

  const noticeValues = [
    ["notification-marina-confirmed", "profile-marina", "appointment-next-1", null, "appointment", "Horário confirmado", "Seu atendimento de fisioterapia está confirmado para amanhã.", stamp(shiftDay(today, 1), "09:00")],
    ["notification-marina-waitlist", "profile-marina", null, "waitlist-marina", "waitlist", "Preferência registrada", "Você está na lista para uma vaga de fisioterapia.", null],
    ["notification-admin-waitlist", "profile-admin", null, "waitlist-daniel", "waitlist", "Lista de espera atualizada", "Há clientes aguardando um novo horário para escuta individual.", null],
  ];
  const notificationStatements = noticeValues.map((values) => db.prepare("INSERT OR IGNORE INTO notifications (id, profile_id, appointment_id, waitlist_id, kind, title, message, starts_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(...values));

  await db.batch([...appointmentStatements, ...blockStatements, ...waitStatements, ...notificationStatements]);
  await db.prepare("INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)").bind("demo_seed_v1", "ready").run();
}

export { demoClients, professionals, clientsProfiles, resources, services, localToday, shiftDay, stamp, addMinutes };
