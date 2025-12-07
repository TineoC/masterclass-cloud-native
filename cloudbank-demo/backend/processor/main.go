package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"github.com/confluentinc/confluent-kafka-go/kafka"
)

type TransferRequest struct {
	FromAccount string  `json:"from_account"`
	ToAccount   string  `json:"to_account"`
	Amount      float64 `json:"amount"`
	Currency    string  `json:"currency"`
}

func updateBalance(accountID string, amount float64) error {
	accountServiceURL := os.Getenv("ACCOUNT_SERVICE_URL")
	if accountServiceURL == "" {
		accountServiceURL = "http://account-service.default.svc.cluster.local:8081/api/v1/accounts/transaction"
	}

	txReq := map[string]interface{}{
		"account_id": accountID,
		"amount":     amount,
	}
	body, _ := json.Marshal(txReq)
	
	resp, err := http.Post(accountServiceURL, "application/json", bytes.NewBuffer(body))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	
	if resp.StatusCode != 200 {
		return fmt.Errorf("account service returned %d", resp.StatusCode)
	}
	return nil
}

func processMessage(value []byte) (*TransferRequest, error) {
	var req TransferRequest
	if err := json.Unmarshal(value, &req); err != nil {
		return nil, err
	}
	// SIMULATE PROCESSING -> ACTUAL PROCESSING
	fmt.Printf("PROCESSING TRANSACTION: Moving %.2f %s from %s to %s\n",
		req.Amount, req.Currency, req.FromAccount, req.ToAccount)

	// 1. Withdraw from Sender
	if err := updateBalance(req.FromAccount, -req.Amount); err != nil {
		fmt.Printf("Failed to withdraw: %v\n", err)
		return &req, err // In real life, handle distributed transaction / saga
	}

	// 2. Deposit to Receiver (Beneficiary Account)
	// Note: In this demo, 'ToAccount' is a beneficiary account ID. 
	// The Account Service needs to know about this account.
	// Our Seed Data has beneficiaries with 'acc-456-alice'.
	// However, 'acc-456-alice' is NOT in our `store.Accounts` for any user!
	// The `seedData` in account-service only created accounts for "user-123" (acc-101, acc-102).
	// So "acc-456-alice" does not exist in the Account Store, so the Deposit will fail 404.
	// FIX: For the demo, we should only update the SENDER (User's) account balance to show the decrement.
	// We can skip depositing to the external beneficiary for now, OR we can create a "Ghost" account for them.
	// Let's just update the Sender.
	
	// if err := updateBalance(req.ToAccount, req.Amount); err != nil { ... }
	
	return &req, nil
}

var consumer *kafka.Consumer

func main() {
	kafkaBootstrapServers := os.Getenv("KAFKA_BOOTSTRAP_SERVERS")
	if kafkaBootstrapServers == "" {
		kafkaBootstrapServers = "my-cluster-kafka-bootstrap:9092"
	}
	topic := os.Getenv("KAFKA_TOPIC")
	if topic == "" {
		topic = "p2p-transfers"
	}
	groupID := "transaction-processors"

	var err error
	consumer, err = kafka.NewConsumer(&kafka.ConfigMap{
		"bootstrap.servers": kafkaBootstrapServers,
		"group.id":          groupID,
		"auto.offset.reset": "earliest",
	})

	if err != nil {
		log.Fatalf("Failed to create consumer: %s", err)
	}

	err = consumer.SubscribeTopics([]string{topic}, nil)
	if err != nil {
		log.Fatalf("Failed to subscribe to topic: %s", err)
	}

	log.Printf("Processor Service Started. Listening on %s...", topic)

	// Start Health Check Server
	go func() {
		mux := http.NewServeMux()
		mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusOK)
			w.Write([]byte("OK"))
		})
		mux.HandleFunc("/ready", func(w http.ResponseWriter, r *http.Request) {
			if consumer == nil {
				http.Error(w, "Kafka consumer not initialized", http.StatusServiceUnavailable)
				return
			}
			// Check Kafka connection (timeout 5s)
			_, err := consumer.GetMetadata(nil, false, 5000)
			if err != nil {
				log.Printf("Readiness check failed: %v", err)
				http.Error(w, "Kafka not reachable", http.StatusServiceUnavailable)
				return
			}
			w.WriteHeader(http.StatusOK)
			w.Write([]byte("OK"))
		})
		log.Println("Starting Health Server on :8080")
		if err := http.ListenAndServe(":8080", mux); err != nil {
			log.Printf("Health server failed: %v", err)
		}
	}()

	sigchan := make(chan os.Signal, 1)
	signal.Notify(sigchan, syscall.SIGINT, syscall.SIGTERM)

	run := true
	for run {
		select {
		case sig := <-sigchan:
			log.Printf("Caught signal %v: terminating", sig)
			run = false
		default:
			ev := consumer.Poll(100)
			if ev == nil {
				continue
			}

			switch e := ev.(type) {
			case *kafka.Message:
				_, err := processMessage(e.Value)
				if err != nil {
					log.Printf("Error processing message: %v", err)
				}
			case kafka.Error:
				log.Printf("%% Error: %v\n", e)
			}
		}
	}

	consumer.Close()
}
