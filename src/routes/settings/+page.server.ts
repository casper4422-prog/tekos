import type { PageServerLoad } from './$types';
import { db } from '$lib/db';
import { redactRconPassword } from '$lib/settingsRedact';
import { withLiveStatus } from '$lib/arkServers';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		return { profile: null, settings: {} };
	}
	const user = await db.user.findUnique({
		where: { id: locals.user.id },
		select: {
			id: true,
			email: true,
			nickname: true,
			bio: true,
			lookingFor: true,
			discordName: true,
			bannerImage: true,
			avatarImage: true,
			settings: true,
			createdAt: true
		}
	});
	const settings = redactRconPassword((user?.settings as Record<string, unknown> | null) ?? {});
	// Live online/players for saved servers (Wildcard's server lists, shared 2-min cache).
	const cluster = settings.cluster as Record<string, unknown> | undefined;
	if (cluster && Array.isArray(cluster.servers)) {
		settings.cluster = { ...cluster, servers: await withLiveStatus(cluster.servers as Record<string, unknown>[]) };
	}
	return {
		profile: user
			? {
					id: user.id,
					email: user.email,
					nickname: user.nickname,
					bio: user.bio,
					lookingFor: user.lookingFor,
					discordName: user.discordName,
					bannerImage: user.bannerImage,
					avatarImage: user.avatarImage,
					createdAt: user.createdAt
				}
			: null,
		settings
	};
};
