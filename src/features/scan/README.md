# features/scan

Client side of scanning: URL entry and validation (`validate-url.js`), and the
`/scan` screen.

The crawler is not built yet. `/scan` says so plainly instead of simulating a
scan; nothing is sent anywhere. `validate-url.js` is input hygiene for the form
only — real SSRF protection (DNS resolution, IP checks on every address and
redirect) belongs to the server-side crawler.
