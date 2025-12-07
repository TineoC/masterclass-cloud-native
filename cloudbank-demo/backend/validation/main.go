package main

import (
	"encoding/json"
	"log"
	"net/http"
)

type ValidationRequest struct {
	FromCurrency string `json:"from_currency"`
	ToCurrency   string `json:"to_currency"`
	Amount       float64 `json:"amount"`
}

type ValidationResponse struct {
	Valid   bool   `json:"valid"`
	Message string `json:"message"`
}

func validateHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		http.Error(w, "Method not allowed", 405)
		return
	}

	var req ValidationRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid JSON", 400)
		return
	}

	// Business Rule: Currencies must match
	if req.FromCurrency != req.ToCurrency {
		w.WriteHeader(http.StatusBadRequest) // Or 200 with Valid=false, but 400 is semantically clear for a bad request
		json.NewEncoder(w).Encode(ValidationResponse{
			Valid:   false,
			Message: "Source and Destination currencies must match.",
		})
		return
	}

	if req.Amount <= 0 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(ValidationResponse{
			Valid:   false,
			Message: "Amount must be greater than zero.",
		})
		return
	}

	// If all good
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(ValidationResponse{
		Valid:   true,
		Message: "Validation successful",
	})
}

func main() {
	http.HandleFunc("/validate", validateHandler)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})
	http.HandleFunc("/ready", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})
	
	port := "8082"
	log.Printf("Validation Service listening on port %s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
