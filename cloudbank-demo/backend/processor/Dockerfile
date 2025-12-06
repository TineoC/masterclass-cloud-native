# Build Stage
FROM golang:1.21-alpine AS builder
WORKDIR /app
# Install build dependencies required for confluent-kafka-go (librdkafka)
RUN apk add --no-cache gcc musl-dev
COPY go.mod ./
RUN go get github.com/confluentinc/confluent-kafka-go/kafka
COPY . .
RUN go build -o processor-service .

# Run Stage
FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/processor-service .
CMD ["./processor-service"]
