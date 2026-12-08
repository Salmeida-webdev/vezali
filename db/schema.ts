import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const clients = sqliteTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  email: text("email"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const professionals = sqliteTable("professionals", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  title: text("title").notNull(),
  bio: text("bio").notNull().default(""),
  accent: text("accent").notNull().default("blue"),
  active: integer("active").notNull().default(1),
});

export const demoProfiles = sqliteTable("demo_profiles", {
  id: text("id").primaryKey(),
  role: text("role").notNull(),
  name: text("name").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  clientId: text("client_id").references(() => clients.id),
  professionalId: text("professional_id").references(() => professionals.id),
  accent: text("accent").notNull().default("blue"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const resources = sqliteTable("resources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  resourceType: text("resource_type").notNull(),
  description: text("description").notNull().default(""),
  active: integer("active").notNull().default(1),
});

export const services = sqliteTable("services", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  summary: text("summary").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  bufferMinutes: integer("buffer_minutes").notNull().default(10),
  priceCents: integer("price_cents").notNull(),
  resourceType: text("resource_type").notNull(),
  imagePath: text("image_path").notNull(),
  active: integer("active").notNull().default(1),
  cancelHours: integer("cancel_hours").notNull().default(12),
});

export const serviceProfessionals = sqliteTable("service_professionals", {
  serviceId: text("service_id").notNull().references(() => services.id),
  professionalId: text("professional_id").notNull().references(() => professionals.id),
}, (table) => [uniqueIndex("service_professionals_pair_idx").on(table.serviceId, table.professionalId)]);

export const weeklyAvailability = sqliteTable("weekly_availability", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  professionalId: text("professional_id").notNull().references(() => professionals.id),
  weekday: integer("weekday").notNull(),
  startMinute: integer("start_minute").notNull(),
  endMinute: integer("end_minute").notNull(),
  enabled: integer("enabled").notNull().default(1),
}, (table) => [
  index("availability_professional_day_idx").on(table.professionalId, table.weekday),
  uniqueIndex("availability_schedule_slot_idx").on(table.professionalId, table.weekday, table.startMinute, table.endMinute),
]);

export const scheduleBlocks = sqliteTable("schedule_blocks", {
  id: text("id").primaryKey(),
  professionalId: text("professional_id").references(() => professionals.id),
  resourceId: text("resource_id").references(() => resources.id),
  startsAt: text("starts_at").notNull(),
  endsAt: text("ends_at").notNull(),
  kind: text("kind").notNull(),
  note: text("note").notNull().default(""),
  createdBy: text("created_by").references(() => demoProfiles.id),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("schedule_blocks_range_idx").on(table.startsAt, table.endsAt)]);

export const appointments = sqliteTable("appointments", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  clientId: text("client_id").notNull().references(() => clients.id),
  serviceId: text("service_id").notNull().references(() => services.id),
  professionalId: text("professional_id").notNull().references(() => professionals.id),
  resourceId: text("resource_id").notNull().references(() => resources.id),
  startsAt: text("starts_at").notNull(),
  endsAt: text("ends_at").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  bufferMinutes: integer("buffer_minutes").notNull(),
  status: text("status").notNull().default("scheduled"),
  createdBy: text("created_by").notNull().references(() => demoProfiles.id),
  cancelReason: text("cancel_reason"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("appointments_starts_at_idx").on(table.startsAt),
  index("appointments_professional_range_idx").on(table.professionalId, table.startsAt, table.endsAt),
  index("appointments_resource_range_idx").on(table.resourceId, table.startsAt, table.endsAt),
  index("appointments_client_start_idx").on(table.clientId, table.startsAt),
  index("appointments_status_idx").on(table.status),
]);

export const waitlist = sqliteTable("waitlist", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull().references(() => demoProfiles.id),
  serviceId: text("service_id").notNull().references(() => services.id),
  professionalId: text("professional_id").references(() => professionals.id),
  dateFrom: text("date_from").notNull(),
  dateTo: text("date_to").notNull(),
  preference: text("preference").notNull().default("any"),
  status: text("status").notNull().default("open"),
  notifiedStartAt: text("notified_start_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("waitlist_service_dates_idx").on(table.serviceId, table.dateFrom, table.dateTo, table.status)]);

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull().references(() => demoProfiles.id),
  appointmentId: text("appointment_id").references(() => appointments.id),
  waitlistId: text("waitlist_id").references(() => waitlist.id),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  startsAt: text("starts_at"),
  readAt: text("read_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("notifications_profile_read_idx").on(table.profileId, table.readAt, table.createdAt)]);

export const appointmentEvents = sqliteTable("appointment_events", {
  id: text("id").primaryKey(),
  appointmentId: text("appointment_id").notNull().references(() => appointments.id),
  actorProfileId: text("actor_profile_id").notNull().references(() => demoProfiles.id),
  action: text("action").notNull(),
  oldValue: text("old_value").notNull().default("{}"),
  newValue: text("new_value").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("appointment_events_appointment_idx").on(table.appointmentId, table.createdAt)]);

export const appSessions = sqliteTable("app_sessions", {
  id: text("id").primaryKey(),
  profileId: text("profile_id").notNull().references(() => demoProfiles.id),
  viewerId: text("viewer_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("sessions_viewer_expiry_idx").on(table.viewerId, table.expiresAt)]);

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
