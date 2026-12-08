CREATE TABLE `app_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `app_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`viewer_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_viewer_expiry_idx` ON `app_sessions` (`viewer_id`,`expires_at`);--> statement-breakpoint
CREATE TABLE `appointment_events` (
	`id` text PRIMARY KEY NOT NULL,
	`appointment_id` text NOT NULL,
	`actor_profile_id` text NOT NULL,
	`action` text NOT NULL,
	`old_value` text DEFAULT '{}' NOT NULL,
	`new_value` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_profile_id`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `appointment_events_appointment_idx` ON `appointment_events` (`appointment_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`client_id` text NOT NULL,
	`service_id` text NOT NULL,
	`professional_id` text NOT NULL,
	`resource_id` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`buffer_minutes` integer NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`created_by` text NOT NULL,
	`cancel_reason` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `appointments_starts_at_idx` ON `appointments` (`starts_at`);--> statement-breakpoint
CREATE INDEX `appointments_professional_range_idx` ON `appointments` (`professional_id`,`starts_at`,`ends_at`);--> statement-breakpoint
CREATE INDEX `appointments_resource_range_idx` ON `appointments` (`resource_id`,`starts_at`,`ends_at`);--> statement-breakpoint
CREATE INDEX `appointments_client_start_idx` ON `appointments` (`client_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `appointments_status_idx` ON `appointments` (`status`);--> statement-breakpoint
CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `demo_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`name` text NOT NULL,
	`subtitle` text DEFAULT '' NOT NULL,
	`client_id` text,
	`professional_id` text,
	`accent` text DEFAULT 'blue' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`appointment_id` text,
	`waitlist_id` text,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`starts_at` text,
	`read_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`waitlist_id`) REFERENCES `waitlist`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `notifications_profile_read_idx` ON `notifications` (`profile_id`,`read_at`,`created_at`);--> statement-breakpoint
CREATE TABLE `professionals` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`title` text NOT NULL,
	`bio` text DEFAULT '' NOT NULL,
	`accent` text DEFAULT 'blue' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`resource_type` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `schedule_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`professional_id` text,
	`resource_id` text,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`kind` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_by` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `schedule_blocks_range_idx` ON `schedule_blocks` (`starts_at`,`ends_at`);--> statement-breakpoint
CREATE TABLE `service_professionals` (
	`service_id` text NOT NULL,
	`professional_id` text NOT NULL,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_professionals_pair_idx` ON `service_professionals` (`service_id`,`professional_id`);--> statement-breakpoint
CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`summary` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`buffer_minutes` integer DEFAULT 10 NOT NULL,
	`price_cents` integer NOT NULL,
	`resource_type` text NOT NULL,
	`image_path` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`cancel_hours` integer DEFAULT 12 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `waitlist` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`service_id` text NOT NULL,
	`professional_id` text,
	`date_from` text NOT NULL,
	`date_to` text NOT NULL,
	`preference` text DEFAULT 'any' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`notified_start_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `demo_profiles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `waitlist_service_dates_idx` ON `waitlist` (`service_id`,`date_from`,`date_to`,`status`);--> statement-breakpoint
CREATE TABLE `weekly_availability` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`professional_id` text NOT NULL,
	`weekday` integer NOT NULL,
	`start_minute` integer NOT NULL,
	`end_minute` integer NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`professional_id`) REFERENCES `professionals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `availability_professional_day_idx` ON `weekly_availability` (`professional_id`,`weekday`);--> statement-breakpoint
CREATE TRIGGER `appointments_no_overlap_insert`
BEFORE INSERT ON `appointments`
WHEN NEW.`status` IN ('scheduled', 'confirmed')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM `appointments` a
    WHERE a.`id` <> NEW.`id`
      AND a.`status` IN ('scheduled', 'confirmed')
      AND (a.`professional_id` = NEW.`professional_id` OR a.`resource_id` = NEW.`resource_id`)
      AND julianday(NEW.`starts_at`) < julianday(a.`ends_at`, '+' || a.`buffer_minutes` || ' minutes')
      AND julianday(a.`starts_at`) < julianday(NEW.`ends_at`, '+' || NEW.`buffer_minutes` || ' minutes')
  ) THEN RAISE(ABORT, 'SCHEDULE_CONFLICT') END;
  SELECT CASE WHEN julianday(NEW.`ends_at`) <= julianday(NEW.`starts_at`) OR NEW.`duration_minutes` <= 0 OR NEW.`buffer_minutes` < 0
    THEN RAISE(ABORT, 'INVALID_APPOINTMENT_RANGE') END;
END;--> statement-breakpoint
CREATE TRIGGER `appointments_no_overlap_update`
BEFORE UPDATE OF `starts_at`, `ends_at`, `professional_id`, `resource_id`, `duration_minutes`, `buffer_minutes`, `status` ON `appointments`
WHEN NEW.`status` IN ('scheduled', 'confirmed')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM `appointments` a
    WHERE a.`id` <> NEW.`id`
      AND a.`status` IN ('scheduled', 'confirmed')
      AND (a.`professional_id` = NEW.`professional_id` OR a.`resource_id` = NEW.`resource_id`)
      AND julianday(NEW.`starts_at`) < julianday(a.`ends_at`, '+' || a.`buffer_minutes` || ' minutes')
      AND julianday(a.`starts_at`) < julianday(NEW.`ends_at`, '+' || NEW.`buffer_minutes` || ' minutes')
  ) THEN RAISE(ABORT, 'SCHEDULE_CONFLICT') END;
  SELECT CASE WHEN julianday(NEW.`ends_at`) <= julianday(NEW.`starts_at`) OR NEW.`duration_minutes` <= 0 OR NEW.`buffer_minutes` < 0
    THEN RAISE(ABORT, 'INVALID_APPOINTMENT_RANGE') END;
END;
