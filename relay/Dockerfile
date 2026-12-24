FROM node:24-alpine
WORKDIR /app/relay
COPY relay/server.mjs relay/guest.html relay/guest.js ./
COPY public/party/social.js public/party/lounge.js public/party/lounge.css public/party/voice.js public/party/mic.js public/party/gate.js /app/public/party/
USER node
ENV BIND=0.0.0.0
EXPOSE 8080
CMD ["node", "server.mjs"]
