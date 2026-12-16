CREATE TABLE `chat_key` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`wrapped_key` text NOT NULL,
	`salt` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_key_user_id_unique` ON `chat_key` (`user_id`);--> statement-breakpoint
CREATE TABLE `chat_state` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`ciphertext` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_state_user_id_unique` ON `chat_state` (`user_id`);