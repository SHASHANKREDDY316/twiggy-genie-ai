FROM node:22-slim

WORKDIR /app

RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/
COPY prisma ./prisma/

RUN npm ci --workspace=@twiggy/shared --workspace=@twiggy/server --include-workspace-root

COPY packages/shared/src ./packages/shared/src
COPY apps/server/src ./apps/server/src
COPY datasets ./datasets
COPY scripts ./scripts

RUN npm run db:generate
RUN npm --workspace=@twiggy/shared run build
RUN npm --workspace=@twiggy/server run build

ENV NODE_ENV=production
EXPOSE 4000

CMD ["sh", "-c", "npx prisma db push --skip-generate --schema=prisma/schema.prisma && npm --workspace=@twiggy/server run start"]
