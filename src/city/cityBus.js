// Tiny shared state so the rail menu can hand a destination to the city.
export const cityState = { ready: false, visible: false }

export function requestDrive(id) {
  window.dispatchEvent(new CustomEvent('city:goto', { detail: id }))
}
