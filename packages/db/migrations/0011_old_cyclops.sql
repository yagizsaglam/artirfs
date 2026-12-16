CREATE TABLE `site_design` (
	`id` text PRIMARY KEY NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`spec` text NOT NULL,
	`updated_by` text DEFAULT 'artirfs' NOT NULL,
	`reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `user_design` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_design_user_id_unique` ON `user_design` (`user_id`);
--> statement-breakpoint
INSERT INTO `site_design` (`id`, `version`, `spec`, `updated_by`, `reason`, `created_at`, `updated_at`) VALUES ('public-home', 1, '{"name":"artirfs-home","version":1,"locked":true}', 'artirfs', 'public home v1 — fixed for logged-out visitors until artirfs chooses to change it', strftime('%s','now'), strftime('%s','now'));
