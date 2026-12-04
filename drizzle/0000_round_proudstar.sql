CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated` integer NOT NULL,
	`data` text NOT NULL
);
