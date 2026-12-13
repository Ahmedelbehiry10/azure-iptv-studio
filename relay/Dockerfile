FROM node:24-alpine
WORKDIR /app
COPY server.mjs guest.html guest.js ./
USER node
ENV BIND=0.0.0.0
EXPOSE 8080
CMD ["node", "server.mjs"]
