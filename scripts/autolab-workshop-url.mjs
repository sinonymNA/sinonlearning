// Older suites exercise the full workstation and its chapter index directly.
// The separate game suite covers the public title screen and guided path.
export function workshopUrl(input) {
  const url = new URL(input)
  url.searchParams.set('play', 'workshop')
  return url.href
}
