package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"

	"github.com/confluentinc/confluent-kafka-go/kafka"
)

type TransferRequest struct {
	FromAccount string  `json:"from_account"`
	ToAccount   string  `json:"to_account"`
	Amount      float64 `json:"amount"`
	Currency    string  `json:"currency"`
}

var (
	producer *kafka.Producer
	topic    string
)

func initKafka() {
	var err error
	kafkaBootstrapServers := os.Getenv("KAFKA_BOOTSTRAP_SERVERS")
	if kafkaBootstrapServers == "" {
		kafkaBootstrapServers = "my-cluster-kafka-bootstrap:9092"
	}
	topic = os.Getenv("KAFKA_TOPIC")
	if topic == "" {
		topic = "p2p-transfers"
	}

	producer, err = kafka.NewProducer(&kafka.ConfigMap{
		"bootstrap.servers": kafkaBootstrapServers,
	})
	if err != nil {
		log.Fatalf("Failed to create Kafka producer: %s", err)
	}
	log.Printf("Connected to Kafka at %s", kafkaBootstrapServers)
}

func enableCors(w *http.ResponseWriter) {
	(*w).Header().Set("Access-Control-Allow-Origin", "*")
	(*w).Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	(*w).Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func transferHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	var req TransferRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid JSON", 400)
		return
	}

	msgBytes, _ := json.Marshal(req)

	err := producer.Produce(&kafka.Message{
		TopicPartition: kafka.TopicPartition{Topic: &topic, Partition: kafka.PartitionAny},
		Value:          msgBytes,
		Key:            []byte(req.FromAccount),
	}, nil)

	if err != nil {
		log.Printf("Failed to produce message: %v", err)
		http.Error(w, "System Busy", 500)
		return
	}

	log.Printf("Queued transfer from %s to %s", req.FromAccount, req.ToAccount)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusAccepted)
	w.Write([]byte(`{"status": "pending", "message": "Transfer queued"}`))
}

func main() {
	initKafka()
	defer producer.Close()

	http.HandleFunc("/api/v1/transfers", transferHandler)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("Ingestion Service listening on port %s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
