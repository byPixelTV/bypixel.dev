export const localAuthHosts = ["localhost:3000", "127.0.0.1:3000"];

export function isLocalAuthHost(host: string | null) {
  return host !== null && localAuthHosts.includes(host.toLowerCase());
}
