DELETE FROM `weekly_availability`
WHERE `id` NOT IN (
  SELECT MIN(`id`) FROM `weekly_availability`
  GROUP BY `professional_id`, `weekday`, `start_minute`, `end_minute`
);
--> statement-breakpoint
CREATE UNIQUE INDEX `availability_schedule_slot_idx` ON `weekly_availability` (`professional_id`,`weekday`,`start_minute`,`end_minute`);
