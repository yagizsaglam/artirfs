import { talkReply, type TalkResult } from "@artirfs/core";
import { loadActiveWorldPacks } from "#lib/server/world";

export function replyToTalk(message: string): TalkResult {
	return talkReply({ message, packs: loadActiveWorldPacks() });
}
