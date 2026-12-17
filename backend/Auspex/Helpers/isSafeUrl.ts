// Refuses page addresses that are not web addresses or that lead to the local machine or a private network.
import dns from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const unsafe = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  unsafe.addSubnet(network, prefix, "ipv4");
}
// Unspecified and loopback, translated IPv4 ranges, unique local, link-local, and multicast.
for (const [network, prefix] of [
  ["::", 96], ["64:ff9b::", 96], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) {
  unsafe.addSubnet(network, prefix, "ipv6");
}

// IPv4-mapped IPv6 addresses (::ffff:a.b.c.d) are checked against the IPv4 ranges by BlockList.
function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  return family !== 0 && !unsafe.check(address, family === 4 ? "ipv4" : "ipv6");
}

/** False when the address must not be requested. Rejects when the host name cannot be resolved. */
export async function isSafeUrl(url: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) return false;
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return isPublicAddress(host);
  const addresses = await dns.lookup(host, { all: true });
  return addresses.length > 0 && addresses.every(entry => isPublicAddress(entry.address));
}
