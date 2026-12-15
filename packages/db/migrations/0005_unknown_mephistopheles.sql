CREATE TABLE `artifact` (
	`id` text PRIMARY KEY NOT NULL,
	`sha256` text NOT NULL,
	`kind` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`uploader_id` text NOT NULL,
	`claimed_origin` text DEFAULT 'unknown' NOT NULL,
	`ledger_seq` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`uploader_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `artifact_sha256_unique` ON `artifact` (`sha256`);--> statement-breakpoint
CREATE TABLE `artifact_verdict` (
	`id` text PRIMARY KEY NOT NULL,
	`artifact_id` text NOT NULL,
	`detector` text NOT NULL,
	`ai_score` real,
	`model_guess` text,
	`evidence` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`artifact_id`) REFERENCES `artifact`(`id`) ON UPDATE no action ON DELETE cascade
);
