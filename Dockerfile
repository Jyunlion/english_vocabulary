FROM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM golang:1.27-alpine AS backend
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -o /out/ ./cmd/...

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=backend /out/ /usr/local/bin/
COPY --from=frontend /src/dist /srv/web
ENV STATIC_DIR=/srv/web AUDIO_DIR=/srv/audio
EXPOSE 8080
CMD ["server"]
