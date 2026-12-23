/**
 * Minimal Source RCON client for ARK: Survival Ascended servers (read-only use).
 *
 * The address is typed in by users, so it is resolved first and refused unless it is a
 * public internet address; the socket then connects to that exact IP. Without this, the
 * form could be used to poke at machines on TekOS's own network.
 */
import net from 'node:net';
import { lookup } from 'node:dns/promises';

export class RconError extends Error {
	constructor(public code: 'address' | 'connect' | 'auth' | 'timeout', message: string) { super(message); }
}

const blocked = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]] as const) blocked.addSubnet(a, p, 'ipv4');

export const isPublicIPv4 = (ip: string) => net.isIPv4(ip) && !blocked.check(ip, 'ipv4');

/** Resolve a hostname to one public IPv4 address, or throw. */
export async function resolvePublic(host: string): Promise<string> {
	let ip: string;
	try { ip = (await lookup(host, { family: 4 })).address; }
	catch { throw new RconError('address', `Couldn't find a server at "${host}".`); }
	if (!isPublicIPv4(ip)) throw new RconError('address', 'That is a private address. Use the public address of your server.');
	return ip;
}

const AUTH = 3, AUTH_RESPONSE = 2, EXEC = 2;

export function encode(id: number, type: number, body: string): Buffer {
	const b = Buffer.from(body, 'utf8');
	const out = Buffer.alloc(14 + b.length);
	out.writeInt32LE(10 + b.length, 0);
	out.writeInt32LE(id, 4);
	out.writeInt32LE(type, 8);
	b.copy(out, 12);
	return out;
}

const MAX_BYTES = 1024 * 1024;

/** Log in, run one command, hang up. */
export function rconCommand(ip: string, port: number, password: string, command: string, timeoutMs = 8000): Promise<string> {
	return new Promise((resolve, reject) => {
		const sock = net.connect({ host: ip, port });
		let buf = Buffer.alloc(0), total = 0, authed = false, done = false;
		const chunks: Buffer[] = [];
		let quiet: ReturnType<typeof setTimeout> | undefined;
		const finish = (err: Error | null) => {
			if (done) return;
			done = true;
			clearTimeout(hard); clearTimeout(quiet);
			sock.destroy();
			if (err) reject(err); else resolve(Buffer.concat(chunks).toString('utf8'));
		};
		const hard = setTimeout(() => {
			if (chunks.length) finish(null);
			else finish(new RconError('timeout', authed ? 'Logged in, but the server did not answer.' : 'The server did not answer. Check the RCON port and that RCON is turned on.'));
		}, timeoutMs);

		sock.on('connect', () => sock.write(encode(1, AUTH, password)));
		sock.on('error', () => finish(new RconError('connect', "Couldn't connect. Check the address, the RCON port and that RCON is turned on.")));
		sock.on('close', () => {
			if (chunks.length) finish(null);
			else finish(authed ? new RconError('connect', 'The server closed the connection.') : new RconError('auth', 'The server closed the connection. The password may be wrong.'));
		});
		sock.on('data', (d: Buffer) => {
			total += d.length;
			if (total > MAX_BYTES) return finish(null);
			buf = Buffer.concat([buf, d]);
			while (buf.length >= 4) {
				const size = buf.readInt32LE(0);
				if (size < 10 || size > MAX_BYTES) return finish(new RconError('connect', "That port isn't an RCON port."));
				if (buf.length < size + 4) break;
				const id = buf.readInt32LE(4), type = buf.readInt32LE(8);
				const body = buf.subarray(12, size + 2);
				buf = buf.subarray(size + 4);
				if (!authed) {
					if (type !== AUTH_RESPONSE) continue; // some servers send an empty packet first
					if (id === -1) return finish(new RconError('auth', 'Wrong password.'));
					authed = true;
					sock.write(encode(2, EXEC, command));
				} else if (body.toString('utf8').trim() !== 'Keep Alive') {
					chunks.push(Buffer.from(body));
					// Long answers arrive in several packets with no end marker: stop after a short silence.
					clearTimeout(quiet);
					quiet = setTimeout(() => finish(null), 600);
				}
			}
		});
	});
}
