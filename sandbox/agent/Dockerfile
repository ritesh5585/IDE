FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

RUN mkdir -p /workspace

EXPOSE 3000

CMD ["node", "--import", "tsx", "src/server.ts"]
