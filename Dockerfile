FROM node:22-alpine
WORKDIR /app
COPY . .
ENV DATA_DIR=/data TRUST_PROXY=1 PORT=3000
RUN mkdir -p /data && chown node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
