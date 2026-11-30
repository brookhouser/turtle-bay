export function isPortalHost(hostname = typeof window === 'undefined' ? '' : window.location.hostname): boolean {
  return hostname === 'brookhouser.web.app' || hostname.startsWith('brookhouser--') || hostname.startsWith('brookhouser.')
}
