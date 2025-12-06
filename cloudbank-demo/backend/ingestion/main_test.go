package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/confluentinc/confluent-kafka-go/kafka"
)

func TestTransferHandler_Success(t *testing.T) {
	// 1. Mock Validation Service
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"valid": true, "message": "OK"}`))
	}))
	defer ts.Close()
	os.Setenv("VALIDATION_SERVICE_URL", ts.URL)

	// 2. Mock Kafka Producer
	produceFunc = func(msg *kafka.Message) error {
		// Mock success
		return nil
	}

	// 3. Create Request
	reqBody := TransferRequest{
		FromAccount: "acc_1",
		ToAccount:   "acc_2",
		Amount:      100,
		Currency:    "USD",
	}
	body, _ := json.Marshal(reqBody)
	req, _ := http.NewRequest("POST", "/api/v1/transfers", bytes.NewBuffer(body))
	rr := httptest.NewRecorder()

	// 4. Run Handler
	transferHandler(rr, req)

	// 5. Assert
	if status := rr.Code; status != http.StatusAccepted {
		t.Errorf("handler returned wrong status code: got %v want %v", status, http.StatusAccepted)
	}
}

func TestTransferHandler_ValidationFailure(t *testing.T) {
	// 1. Mock Validation Service (Fail)
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadRequest) // Validation failed
		w.Write([]byte(`{"valid": false, "message": "Fail"}`))
	}))
	defer ts.Close()
	os.Setenv("VALIDATION_SERVICE_URL", ts.URL)

	// 2. Mock Kafka (Should not be called, but fail if it is)
	produceFunc = func(msg *kafka.Message) error {
		t.Error("Kafka produce should not be called on validation failure")
		return nil
	}

	// 3. Request
	reqBody := TransferRequest{
		FromAccount: "acc_1",
		ToAccount:   "acc_2",
		Amount:      100,
		Currency:    "USD",
	}
	body, _ := json.Marshal(reqBody)
	req, _ := http.NewRequest("POST", "/api/v1/transfers", bytes.NewBuffer(body))
	rr := httptest.NewRecorder()

	// 4. Run
	transferHandler(rr, req)

	// 5. Assert
	if status := rr.Code; status != http.StatusBadRequest {
		t.Errorf("handler returned wrong status code: got %v want %v", status, http.StatusBadRequest)
	}
}

func TestTransferHandler_KafkaFailure(t *testing.T) {
	// 1. Mock Validation (Success)
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer ts.Close()
	os.Setenv("VALIDATION_SERVICE_URL", ts.URL)

	// 2. Mock Kafka (Fail)
	produceFunc = func(msg *kafka.Message) error {
		return errors.New("kafka error")
	}

	reqBody := TransferRequest{
		FromAccount: "acc_1",
		ToAccount:   "acc_2",
		Amount:      100,
		Currency:    "USD",
	}
	body, _ := json.Marshal(reqBody)
	req, _ := http.NewRequest("POST", "/api/v1/transfers", bytes.NewBuffer(body))
	rr := httptest.NewRecorder()

	transferHandler(rr, req)

	if status := rr.Code; status != http.StatusInternalServerError {
		t.Errorf("handler returned wrong status code: got %v want %v", status, http.StatusInternalServerError)
	}
}
