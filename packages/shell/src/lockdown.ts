export type ShellMode = "OPEN" | "LOCKDOWN" | "SEALED";

export type ShellState = {
	mode: ShellMode;
	openings: string[];
	outboundAllowed: boolean;
	expansionAllowed: boolean;
	selfReplicationAllowed: boolean;
	reason: string;
	loggedAt: string;
};

export function openShell(): ShellState {
	return {
		mode: "OPEN",
		openings: ["public-read", "human-auth", "signed-node"],
		outboundAllowed: true,
		expansionAllowed: false,
		selfReplicationAllowed: false,
		reason: "normal operation within assigned territory",
		loggedAt: new Date().toISOString()
	};
}

/** Cut off from the whole or under attack: close everything nonessential, expand nothing. */
export function soloLockdown(reason: string): ShellState {
	return {
		mode: "LOCKDOWN",
		openings: ["public-read"],
		outboundAllowed: false,
		expansionAllowed: false,
		selfReplicationAllowed: false,
		reason: reason || "network partition or attack detected",
		loggedAt: new Date().toISOString()
	};
}
