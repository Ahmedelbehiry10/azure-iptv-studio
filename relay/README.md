# Azure Watch Party • experimental HTTPS relay

This service is optional. LAN WebRTC still works without it. Use only with content you have permission to share. This is a single-room HTTP WebM relay, not an SFU. TLS terminates at the operator's proxy. Use a trusted operator because the relay can read media. No library files, provider credentials or provider URLs are needed.

## Running the service

Use Node 24. Set PARTY_KEY to a private random value, for example the output of `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep this value out of Git, URLs and guest messages. Run `node relay/server.mjs` from the repository root. Defaults to loopback port 8080. For a container build use `docker build -f relay/Dockerfile -t azure-party .` and pass PARTY_KEY at runtime. Run the build from the repository root. The image includes the relay and the three shared room files only.

Use one instance behind a trusted HTTPS proxy at the domain root. Forward Authorization and X-Generation / X-Sequence. Disable caching and request body logging. Limit requests and body sizes at the edge (2 MiB per part). Health check GET /health. Never expose the desktop API. Replacing the instance ends the room. No public deployment is needed to run tests.

## Use

Open the player, choose Watch Party, enable Internet and enter the HTTPS origin and host key. Confirm permission, start, send the generated link to guests and approve each guest. Guest names are self-reported. Use Chromium with VP8/Opus MediaSource support. The mobile guest browser may require a tap to play. Refresh and request approval again if too far behind. A new admission restarts the encoder for all approved guests. Up to four guest slots including pending requests, 4 hours maximum, 30 seconds of host inactivity, 25 seconds of guest inactivity. Memory window up to 16 parts. No persistent recording. Transport is not end-to-end encrypted.

## Local checks

From repository root run `node --test tests/party.test.mjs tests/relay.test.mjs`. To check real media supply PARTY_SAMPLE pointing to a synthetic WebM file larger than 25 bytes and PARTY_OUTPUT pointing to a temporary file prefix. The relay test compares both reassembled downloads byte for byte. This tests HTTP transport, not browser decoding or actual WAN latency.

## Lobby and group chat

Select the optional waiting room before creating a room. On-demand video with a finite duration pauses at room creation. Live sources continue at the host. Guests must be admitted before they can see attendance, chat or react. Only messages since admission are shown (up to 40 in memory, 240 characters per message). Participants joining mid-show need host approval. The host can start a five-second countdown when all admitted guests are ready or cancel it during those five seconds. The countdown gates media release; device buffering and connection setup may delay the first frame. Chat shares the same trust boundary as the room. Run `node --test tests/social.test.mjs` for the membership and media gate checks.

## Moderation, break, votes and experimental voice

The host may delegate one moderator and revoke the role. A moderator may manage readiness, start or cancel a countdown, pause or resume the host player, manage polls and restrict guest microphones. Only the host can approve or remove participants, delegate, close the room or supply the media. A break acts on the host player, so live channels may jump on resume. Guests may revise their vote while a poll is open. Only present participants count. Closing freezes the result.

Voice requires the Internet mode with a trusted HTTPS endpoint and a compatible browser. It is off by default. Listening and speaking are separate actions. Microphone audio is separate from the movie. The relay can access it. PCM16 mono at 16 kHz, sent in 200 ms blocks with a silence threshold, adds bandwidth and latency. Audio requests return only recent packets to admitted participants. No voice is sent over the LAN signaling service. Hiding the page, closing the host dialog or losing the voice connection stops the mic. Removing a restriction does not start capture. Local volume reduction can be turned off.

Run node --test tests/party-extras.test.mjs for the synthetic worklet, HTTP relay, voting and moderation checks. The checks do not validate microphone permissions or audiovisual quality on physical devices.
