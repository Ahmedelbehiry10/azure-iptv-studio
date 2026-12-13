# Azure Watch Party • experimental HTTPS relay

This service is optional. LAN WebRTC still works without it. Use only with content you have permission to share. This is a single-room HTTP WebM relay, not an SFU. TLS terminates at the operator's proxy. Use a trusted operator because the relay can read media. No library files, provider credentials or provider URLs are needed.

## Running the service

Use Node 24. Set PARTY_KEY to a private random value, for example the output of `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep this value out of Git, URLs and guest messages. Run `node relay/server.mjs` from the repository root. Defaults to loopback port 8080. For a container build use `docker build -t azure-party relay` and pass PARTY_KEY at runtime. Only the relay directory belongs on the server.

Use one instance behind a trusted HTTPS proxy at the domain root. Forward Authorization and X-Generation / X-Sequence. Disable caching and request body logging. Limit requests and body sizes at the edge (2 MiB per part). Health check GET /health. Never expose the desktop API. Replacing the instance ends the room. No public deployment is needed to run tests.

## Use

Open the player, choose Watch Party, enable Internet and enter the HTTPS origin and host key. Confirm permission, start, send the generated link to guests and approve each guest. Guest names are self-reported. Use Chromium with VP8/Opus MediaSource support. The mobile guest browser may require a tap to play. Refresh and request approval again if too far behind. A new admission restarts the encoder for all approved guests. Up to four guest slots including pending requests, 4 hours maximum, 30 seconds of host inactivity, 25 seconds of guest inactivity. Memory window up to 16 parts. No persistent recording. Transport is not end-to-end encrypted.

## Local checks

From repository root run `node --test tests/party.test.mjs tests/relay.test.mjs`. To check real media supply PARTY_SAMPLE pointing to a synthetic WebM file larger than 25 bytes and PARTY_OUTPUT pointing to a temporary file prefix. The relay test compares both reassembled downloads byte for byte. This tests HTTP transport, not browser decoding or actual WAN latency.
