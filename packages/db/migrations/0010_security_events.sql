CREATE TABLE `security_event` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`severity` text DEFAULT 'low' NOT NULL,
	`user_id` text,
	`ip` text,
	`path` text,
	`detail` text,
	`created_at` integer NOT NULL,
	`notified_at` integer
);
