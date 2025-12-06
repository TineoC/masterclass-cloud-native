# Build Stage
FROM golang:1.21-alpine AS builder
WORKDIR /app
# Install build dependencies required for confluent-kafka-go (librdkafka)
RUN apk add --no-cache gcc musl-dev
COPY go.mod ./
# Note: In a real scenario we'd copy go.sum too, but we are creating simplified demo
RUN go get github.com/confluentinc/confluent-kafka-go/kafka
COPY . .
RUN go build -o ingestion-service .

# Run Stage
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/ingestion-service .
EXPOSE 8080
CMD ["./ingestion-service"]
