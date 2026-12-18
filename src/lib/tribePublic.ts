// Fields of a Tribe that any logged-in survivor may see.
// NEVER add `discordWebhookUrl` (lets anyone post into the tribe's Discord) or
// `colors` (also holds the tribe's private blacklist) to this list.
export const TRIBE_PUBLIC_SELECT = {
	id: true,
	name: true,
	mainMap: true,
	description: true,
	flagImage: true,
	motto: true,
	bannerUrl: true,
	sigilUrl: true,
	recruitmentOpen: true,
	lookingFor: true,
	ownerUserId: true,
	createdAt: true
} as const;
