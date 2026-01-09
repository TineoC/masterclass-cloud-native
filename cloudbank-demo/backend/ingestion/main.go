package main

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
)

type TransferRequest struct {
	FromAccount string  `json:"from_account"`
	ToAccount   string  `json:"to_account"`
	Amount      float64 `json:"amount"`
	Currency    string  `json:"currency"`
}

type ValidationRequest struct {
	FromCurrency string  `json:"from_currency"`
	ToCurrency   string  `json:"to_currency"`
	Amount       float64 `json:"amount"`
}

type ValidationResponse struct {
	Valid   bool   `json:"valid"`
	Message string `json:"message"`
}

type TransactionRequest struct {
	AccountID string  `json:"account_id"`
	Amount    float64 `json:"amount"`
}

func enableCors(w *http.ResponseWriter) {
	(*w).Header().Set("Access-Control-Allow-Origin", "*")
	(*w).Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	(*w).Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func validateTransaction(req TransferRequest) (bool, string) {
	validationURL := os.Getenv("VALIDATION_SERVICE_URL")
	if validationURL == "" {
		validationURL = "http://validation-service:8082/validate"
	}

	valReq := ValidationRequest{
		FromCurrency: req.Currency,
		ToCurrency:   req.Currency,
		Amount:       req.Amount,
	}

	valReqBody, _ := json.Marshal(valReq)
	resp, err := http.Post(validationURL, "application/json", bytes.NewBuffer(valReqBody))
	if err != nil {
		log.Printf("Validation service error: %v", err)
		return false, "Validation service unavailable"
	}
	defer resp.Body.Close()

	var valResp ValidationResponse
	if err := json.NewDecoder(resp.Body).Decode(&valResp); err != nil {
		log.Printf("Error decoding validation response: %v", err)
		return false, "Invalid validation response"
	}

	if !valResp.Valid {
		return false, valResp.Message
	}

	return true, ""
}

func checkAccountActive(accountID string) (bool, error) {
	accountServiceURL := os.Getenv("ACCOUNT_SERVICE_URL")
	if accountServiceURL == "" {
		accountServiceURL = "http://account-service:8081/api/v1"
	}

	isInternal := true
	lookupParam := "id=" + accountID

	if strings.Contains(accountID, "CLBK") {
		lookupParam = "iban=" + accountID
	} else if strings.HasPrefix(accountID, "DO") {
		return true, nil // External IBAN - assume active
	}

	resp, err := http.Get(accountServiceURL + "/accounts?" + lookupParam)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == 404 {
		return false, nil
	} else if resp.StatusCode != 200 {
		return false, nil
	}

	var acc struct {
		Active bool `json:"active"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&acc); err != nil {
		return false, err
	}

	return acc.Active, nil
}

func executeTransfer(req TransferRequest) error {
	accountServiceURL := os.Getenv("ACCOUNT_SERVICE_URL")
	if accountServiceURL == "" {
		accountServiceURL = "http://account-service:8081/api/v1"
	}

	// Debit from account (negative amount)
	debitReq := TransactionRequest{
		AccountID: req.FromAccount,
		Amount:    -req.Amount,
	}
	debitBody, _ := json.Marshal(debitReq)
	resp, err := http.Post(accountServiceURL+"/transactions", "application/json", bytes.NewBuffer(debitBody))
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Printf("Failed to debit from account: %d", resp.StatusCode)
		return err
	}

	// Credit to account (positive amount)
	creditReq := TransactionRequest{
		AccountID: req.ToAccount,
		Amount:    req.Amount,
	}
	creditBody, _ := json.Marshal(creditReq)
	resp, err = http.Post(accountServiceURL+"/transactions", "application/json", bytes.NewBuffer(creditBody))
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Printf("Failed to credit to account: %d", resp.StatusCode)
		return err
	}

	return nil
}

func transferHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != "POST" {
		http.Error(w, "Method not allowed", 405)
		return
	}

	var req TransferRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid JSON", 400)
		return
	}

	// Validate with Validation Service
	valid, msg := validateTransaction(req)
	if !valid {
		http.Error(w, "Validation Failed: "+msg, 400)
		return
	}

	// Check destination account is active
	active, err := checkAccountActive(req.ToAccount)
	if err != nil {
		log.Printf("Error checking account status: %v", err)
		http.Error(w, "System Error: Could not verify account status", 500)
		return
	}
	if !active {
		http.Error(w, "Destination account not found or is disabled", 400)
		return
	}

	// Execute transfer (debit from, credit to)
	if err := executeTransfer(req); err != nil {
		log.Printf("Transfer execution error: %v", err)
		http.Error(w, "Transfer failed", 500)
		return
	}

	log.Printf("Transfer completed from %s to %s", req.FromAccount, req.ToAccount)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "success",
		"message": "Transfer completed",
	})
}

func main() {
	http.HandleFunc("/api/v1/transfers", transferHandler)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})
	http.HandleFunc("/ready", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("Transfer Service listening on port %s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
