FROM node:22-bookworm
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && npx playwright install --with-deps chromium
COPY . .
ENV PORT=8765
EXPOSE 8765
CMD ["npm","start"]
