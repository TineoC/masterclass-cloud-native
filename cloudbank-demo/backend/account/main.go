package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/google/uuid"
	_ "github.com/lib/pq"
)

// --- Domain Models ---

type User struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Password string `json:"password"`
}

type Account struct {
	ID       string  `json:"id"`
	UserID   string  `json:"user_id"`
	Type     string  `json:"type"` 
	Currency string  `json:"currency"`
	Balance  float64 `json:"balance"`
}

type Beneficiary struct {
	ID            string `json:"id"`
	UserID        string `json:"user_id"`
	Name          string `json:"name"`
	AccountNumber string `json:"account_number"`
	Currency      string `json:"currency"`
	Active        bool   `json:"active"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type LoginResponse struct {
	Token  string `json:"token"`
	UserID string `json:"user_id"`
}

// --- DB ---

var db *sql.DB

func initDB() {
	var err error
	connStr := fmt.Sprintf("host=%s user=%s password=%s dbname=%s sslmode=disable",
		os.Getenv("DB_HOST"), os.Getenv("DB_USER"), os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))

	// Retries for DB connection
	for i := 0; i < 30; i++ {
		db, err = sql.Open("postgres", connStr)
		if err == nil {
			err = db.Ping()
			if err == nil {
				log.Println("Connected to Database")
				break
			}
		}
		log.Printf("Waiting for DB... (%v)", err)
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		log.Fatal("Could not connect to database")
	}

	createTables()
	seedData()
}

func createTables() {
	query := `
	CREATE TABLE IF NOT EXISTS users (
		id TEXT PRIMARY KEY,
		username TEXT UNIQUE,
		password TEXT
	);
	CREATE TABLE IF NOT EXISTS accounts (
		id TEXT PRIMARY KEY,
		user_id TEXT,
		type TEXT,
		currency TEXT,
		balance DECIMAL
	);
	CREATE TABLE IF NOT EXISTS beneficiaries (
		id TEXT PRIMARY KEY,
		user_id TEXT,
		name TEXT,
		account_number TEXT,
		currency TEXT,
		active BOOLEAN DEFAULT TRUE
	);
	`
	_, err := db.Exec(query)
	if err != nil {
		log.Printf("Error creating tables: %v", err)
	}
}

func seedData() {
	// Simple idempotency check
	var count int
	db.QueryRow("SELECT count(*) FROM users WHERE username='demo'").Scan(&count)
	if count > 0 {
		return
	}

	// Create a demo user
	db.Exec("INSERT INTO users (id, username, password) VALUES ($1, $2, $3)", "user-123", "demo", "password")
	
	// Seed Accounts
	db.Exec("INSERT INTO accounts (id, user_id, type, currency, balance) VALUES ($1, $2, $3, $4, $5)", "acc-101", "user-123", "checking", "USD", 5000.00)
	db.Exec("INSERT INTO accounts (id, user_id, type, currency, balance) VALUES ($1, $2, $3, $4, $5)", "acc-102", "user-123", "savings", "EUR", 1200.00)
	
	// Seed Beneficiaries
	db.Exec("INSERT INTO beneficiaries (id, user_id, name, account_number, currency, active) VALUES ($1, $2, $3, $4, $5, $6)", "ben-201", "user-123", "Alice Smith", "acc-456-alice", "USD", true)
}

// --- Handlers ---

func enableCors(w *http.ResponseWriter) {
	(*w).Header().Set("Access-Control-Allow-Origin", "*")
	(*w).Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
	(*w).Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
}

func loginHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid Request", 400)
		return
	}

	var user User
	err := db.QueryRow("SELECT id, username FROM users WHERE username=$1 AND password=$2", req.Username, req.Password).Scan(&user.ID, &user.Username)
	if err != nil {
		http.Error(w, "Invalid Credentials", 401)
		return
	}

	token := fmt.Sprintf("mock-token-%s-%d", user.ID, time.Now().Unix())
	json.NewEncoder(w).Encode(LoginResponse{Token: token, UserID: user.ID})
}

func accountsHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	userID := r.URL.Query().Get("user_id")
	if userID == "" {
		http.Error(w, "user_id required", 400)
		return
	}

	if r.Method == "GET" {
		rows, err := db.Query("SELECT id, user_id, type, currency, balance FROM accounts WHERE user_id=$1", userID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()

		var accounts []Account
		for rows.Next() {
			var a Account
			if err := rows.Scan(&a.ID, &a.UserID, &a.Type, &a.Currency, &a.Balance); err != nil {
				continue
			}
			accounts = append(accounts, a)
		}
		json.NewEncoder(w).Encode(accounts)
	}
}

func beneficiariesHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	userID := r.URL.Query().Get("user_id")
	if userID == "" {
		http.Error(w, "user_id required", 400)
		return
	}

	if r.Method == "GET" {
		rows, err := db.Query("SELECT id, user_id, name, account_number, currency, active FROM beneficiaries WHERE user_id=$1", userID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()

		var bens []Beneficiary
		for rows.Next() {
			var b Beneficiary
			if err := rows.Scan(&b.ID, &b.UserID, &b.Name, &b.AccountNumber, &b.Currency, &b.Active); err != nil {
				continue
			}
			bens = append(bens, b)
		}
		json.NewEncoder(w).Encode(bens)

	} else if r.Method == "POST" {
		var req Beneficiary
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON", 400)
			return
		}
		req.ID = uuid.New().String()
		req.UserID = userID
		req.Active = true
		
		_, err := db.Exec("INSERT INTO beneficiaries (id, user_id, name, account_number, currency, active) VALUES ($1, $2, $3, $4, $5, $6)",
			req.ID, req.UserID, req.Name, req.AccountNumber, req.Currency, req.Active)
		
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}

		json.NewEncoder(w).Encode(req)
	
	} else if r.Method == "PUT" {
		// Toggle status
		// Expecting ID in query or body? Let's use body for simpler ID for now, or just /id path?
		// For simplicity, let's assume body has ID and Active status
		var req Beneficiary
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON", 400)
			return
		}
		_, err := db.Exec("UPDATE beneficiaries SET active=$1 WHERE id=$2", req.Active, req.ID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		w.WriteHeader(http.StatusOK)
	}
}

// Transaction Endpoint (for Ingestion Service to call validation? No, this is for balance updates?)
// Actually, this handler was originally used to mock balance updates.
// For now, let's keep it simple.
func transactionHandler(w http.ResponseWriter, r *http.Request) {
    // ... Implementation skipped for brevity as we are focusing on Beneficiaries first ...
    w.WriteHeader(http.StatusOK)
}

func main() {
	initDB()
	http.HandleFunc("/api/v1/auth/login", loginHandler)
	http.HandleFunc("/api/v1/accounts", accountsHandler)
	http.HandleFunc("/api/v1/beneficiaries", beneficiariesHandler)
	
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}
	log.Printf("Account Service listening on port %s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
