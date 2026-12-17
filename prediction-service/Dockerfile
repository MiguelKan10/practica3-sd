FROM node:22-bookworm-slim
WORKDIR /app
# onnxruntime-node trae los binarios para CPU; no hace falta descargar los de GPU
ENV ONNXRUNTIME_NODE_INSTALL=skip
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3002
CMD ["node", "server.js"]
