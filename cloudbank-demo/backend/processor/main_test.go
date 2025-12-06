package main

import (
	"testing"
)

func TestProcessMessage_Success(t *testing.T) {
	jsonMsg := []byte(`{
		"from_account": "acc_1",
		"to_account": "acc_2",
		"amount": 50.00,
		"currency": "USD"
	}`)

	req, err := processMessage(jsonMsg)
	if err != nil {
		t.Fatalf("processMessage returned error: %v", err)
	}

	if req.FromAccount != "acc_1" {
		t.Errorf("expected FromAccount acc_1, got %s", req.FromAccount)
	}
	if req.Amount != 50.00 {
		t.Errorf("expected Amount 50.00, got %f", req.Amount)
	}
}

func TestProcessMessage_InvalidJSON(t *testing.T) {
	jsonMsg := []byte(`{invalid_json`)

	_, err := processMessage(jsonMsg)
	if err == nil {
		t.Fatal("expected error for invalid JSON, got nil")
	}
}
