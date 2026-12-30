# mongodump comes from the official mongo image (multi-stage), Node runs backup.js
FROM mongo:7 AS tools

FROM node:22-slim
# shared library that mongodump needs and node:22-slim does not ship
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgssapi-krb5-2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY backup.js ./
COPY --from=tools /usr/bin/mongodump /usr/local/bin/mongodump
USER node
CMD ["node", "backup.js"]
