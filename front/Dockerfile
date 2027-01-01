# Solo para desarrollo: en producción el front lo publica Vercel, sin Docker
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Sin privilegios; los volúmenes de compose heredan el dueño de estas carpetas
RUN mkdir -p .next && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npm", "run", "dev"]
