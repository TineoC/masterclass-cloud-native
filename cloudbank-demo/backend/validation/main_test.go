package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestValidateHandler_SameCurrency(t *testing.T) {
	reqBody := ValidationRequest{
		FromCurrency: "USD",
		ToCurrency:   "USD",
		Amount:       100.0,
	}
	body, _ := json.Marshal(reqBody)

	req, _ := http.NewRequest("POST", "/validate", bytes.NewBuffer(body))
	rr := httptest.NewRecorder()

	validateHandler(rr, req)

	if status := rr.Code; status != http.StatusOK {
		t.Errorf("handler returned wrong status code: got %v want %v", status, http.StatusOK)
	}

	var resp ValidationResponse
	json.Unmarshal(rr.Body.Bytes(), &resp)
	if !resp.Valid {
		t.Errorf("expected valid=true, got %v", resp.Valid)
	}
}

func TestValidateHandler_DifferentCurrency(t *testing.T) {
	reqBody := ValidationRequest{
		FromCurrency: "USD",
		ToCurrency:   "EUR",
		Amount:       100.0,
	}
	body, _ := json.Marshal(reqBody)

	req, _ := http.NewRequest("POST", "/validate", bytes.NewBuffer(body))
	rr := httptest.NewRecorder()

	validateHandler(rr, req)

	if status := rr.Code; status != http.StatusBadRequest {
		t.Errorf("handler returned wrong status code: got %v want %v", status, http.StatusBadRequest)
	}
}
