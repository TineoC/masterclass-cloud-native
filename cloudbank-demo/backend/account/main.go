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
	ID        string  `json:"id"`
	UserID    string  `json:"user_id"`
	Type      string  `json:"type"` 
	Currency  string  `json:"currency"`
	Balance   float64 `json:"balance"`
	Active    bool    `json:"active"`
	Iban      string  `json:"iban"`
	OwnerName string  `json:"owner_name,omitempty"`
}

type Beneficiary struct {
	ID            string `json:"id"`
	UserID        string `json:"user_id"`
	Name          string `json:"name"`
	AccountNumber string `json:"account_number"`
	Currency      string `json:"currency"`
	Active        bool   `json:"active"`
}

type Transaction struct {
	ID          string  `json:"id"`
	AccountID   string  `json:"account_id"`
	Description string  `json:"description"`
	Amount      float64 `json:"amount"`
	Currency    string  `json:"currency"`
	Date        string  `json:"date"`
	Type        string  `json:"type"`   // credit, debit
	Status      string  `json:"status"` // completed, pending
}

type CreateAccountRequest struct {
	Type     string `json:"type"`
	Currency string `json:"currency"`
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
	queries := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			username TEXT UNIQUE,
			password TEXT
		);`,
		`CREATE TABLE IF NOT EXISTS accounts (
			id TEXT PRIMARY KEY,
			user_id TEXT,
			type TEXT,
			currency TEXT,
			balance DECIMAL,
			active BOOLEAN DEFAULT TRUE,
			iban TEXT
		);`,
		`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;`,
		`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS iban TEXT;`,
		`DO $$ BEGIN
			ALTER TABLE accounts ADD CONSTRAINT accounts_iban_key UNIQUE (iban);
		EXCEPTION
			WHEN duplicate_object THEN null;
		END $$;`,
		`CREATE TABLE IF NOT EXISTS beneficiaries (
			id TEXT PRIMARY KEY,
			user_id TEXT,
			name TEXT,
			account_number TEXT,
			currency TEXT,
			active BOOLEAN DEFAULT TRUE
		);`,
		`CREATE TABLE IF NOT EXISTS transactions (
			id TEXT PRIMARY KEY,
			account_id TEXT,
			description TEXT,
			amount DECIMAL,
			currency TEXT,
			date TEXT,
			type TEXT,
			status TEXT
		);`,
	}

	for _, query := range queries {
		_, err := db.Exec(query)
		if err != nil {
			log.Printf("Error executing query: %s\nError: %v", query, err)
		}
	}
}

func seedData() {
	// Seed Users
	_, err := db.Exec(`
		INSERT INTO users (id, username, password) VALUES 
		('user-123', 'demo-user', 'password'),
		('user-456', 'Alice Smith', 'password'),
		('user-789', 'Bob Jones', 'password')
		ON CONFLICT (id) DO NOTHING;
	`)
	if err != nil {
		log.Println("Error seeding users:", err)
	}

	// Seed Accounts for Demo User and others
	_, err = db.Exec(`
		INSERT INTO accounts (id, user_id, type, currency, balance, active, iban) VALUES 
		('acc-123', 'user-123', 'checking', 'USD', 1000.00, true, 'US28CLBK0001000100011234'),
		('acc-456', 'user-123', 'savings', 'USD', 5000.00, true, 'US28CLBK0001000100015678'),
		('acc-789', 'user-123', 'checking', 'EUR', 2000.00, true, 'EU28CLBK0001000100019012'),
		('acc-alice-usd', 'user-456', 'checking', 'USD', 1500.00, true, 'US28CLBK0001000100021234'),
		('acc-alice-eur', 'user-456', 'savings', 'EUR', 3000.00, true, 'EU28CLBK0001000100025678'),
		('acc-bob-usd', 'user-789', 'checking', 'USD', 2500.00, true, 'US28CLBK0001000100031234'),
		('acc-bob-eur', 'user-789', 'savings', 'EUR', 4100.00, true, 'EU28CLBK0000000100035678')
		ON CONFLICT (id) DO NOTHING;
	`)
	if err != nil {
		log.Println("Error seeding accounts:", err)
	}

	// Seed Beneficiaries for User 1
	// Add User 2 as a beneficiary for User 1 for easy testing
	db.Exec("INSERT INTO beneficiaries (id, user_id, name, account_number, currency, active) VALUES ($1, $2, $3, $4, $5, $6)", 
		"ben-202", "user-123", "Demo User 2 (Internal)", "US28CLBK0001000100031234", "USD", true)
}

func generateIBAN() string {
	// Simple mock IBAN generation: DO28CLBK + random digits
	// In real world, calculate check digits.
	// For demo: DO28CLBK + 16 random digits
	return fmt.Sprintf("DO28CLBK%d", time.Now().UnixNano())
}

func seedTx(db *sql.DB, accID, desc string, amt float64, curr, typ string) {
	id := uuid.New().String()
	date := time.Now().Format("2006-01-02")
	db.Exec("INSERT INTO transactions (id, account_id, description, amount, currency, date, type, status) VALUES ($1, $2, $3, $4, $5, $6, $7, 'completed')",
		id, accID, desc, amt, curr, date, typ)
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

	if r.Method == "GET" {
		// New Discovery Mode
		currency := r.URL.Query().Get("currency")
		excludeUserID := r.URL.Query().Get("exclude_user_id")

		if currency != "" && excludeUserID != "" {
			// Global Account Discovery
			query := `
				SELECT a.id, a.user_id, a.type, a.currency, a.balance, a.active, COALESCE(a.iban, ''), u.username
				FROM accounts a
				JOIN users u ON a.user_id = u.id
				WHERE a.currency = $1 AND a.user_id != $2 AND a.active = TRUE
			`
			rows, err := db.Query(query, currency, excludeUserID)
			if err != nil {
				http.Error(w, err.Error(), 500)
				return
			}
			defer rows.Close()

			var accounts []Account
			for rows.Next() {
				var a Account
				// Note: Scan must match the query columns
				if err := rows.Scan(&a.ID, &a.UserID, &a.Type, &a.Currency, &a.Balance, &a.Active, &a.Iban, &a.OwnerName); err != nil {
					continue
				}
				accounts = append(accounts, a)
			}
			json.NewEncoder(w).Encode(accounts)
			return
		}

		userID := r.URL.Query().Get("user_id")
		accountID := r.URL.Query().Get("id")
		if accountID != "" {
			var a Account
			err := db.QueryRow("SELECT id, user_id, type, currency, balance, active, COALESCE(iban, '') FROM accounts WHERE id=$1", accountID).
				Scan(&a.ID, &a.UserID, &a.Type, &a.Currency, &a.Balance, &a.Active, &a.Iban)
			if err != nil {
				http.Error(w, "Account not found", 404)
				return
			}
			json.NewEncoder(w).Encode(a)
			return
		}

		// Lookup by IBAN
		iban := r.URL.Query().Get("iban")
		if iban != "" {
			var a Account
			err := db.QueryRow("SELECT id, user_id, type, currency, balance, active, COALESCE(iban, '') FROM accounts WHERE iban=$1", iban).
				Scan(&a.ID, &a.UserID, &a.Type, &a.Currency, &a.Balance, &a.Active, &a.Iban)
			if err != nil {
				http.Error(w, "Account not found", 404)
				return
			}
			json.NewEncoder(w).Encode(a)
			return
		}

		// Fetch all for user
		if userID == "" {
			http.Error(w, "user_id required", 400)
			return
		}

		rows, err := db.Query("SELECT id, user_id, type, currency, balance, active, COALESCE(iban, '') FROM accounts WHERE user_id=$1", userID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()

		var accounts []Account
		for rows.Next() {
			var a Account
			if err := rows.Scan(&a.ID, &a.UserID, &a.Type, &a.Currency, &a.Balance, &a.Active, &a.Iban); err != nil {
				continue
			}
			accounts = append(accounts, a)
		}
		json.NewEncoder(w).Encode(accounts)

	} else if r.Method == "POST" {
		userID := r.URL.Query().Get("user_id")
		if userID == "" {
			http.Error(w, "user_id required", 400)
			return
		}

		var req CreateAccountRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON", 400)
			return
		}

		// Validation: Check allowed currencies
		allowed := false
		for _, c := range AllowedCurrencies {
			if c == req.Currency {
				allowed = true
				break
			}
		}
		if !allowed {
			http.Error(w, fmt.Sprintf("Invalid currency. Allowed: %v", AllowedCurrencies), 400)
			return
		}

		newID := uuid.New().String()
		newIBAN := generateIBAN()
		// Start with 0 balance
		_, err := db.Exec("INSERT INTO accounts (id, user_id, type, currency, balance, active, iban) VALUES ($1, $2, $3, $4, 0, true, $5)", newID, userID, req.Type, req.Currency, newIBAN)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		
		// Create opening zero balance transaction for history log
		seedTx(db, newID, "Account Opened", 0, req.Currency, "credit")

		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(map[string]string{"id": newID, "message": "Account created"})
	
	} else if r.Method == "PUT" {
		// Toggle status
		// Using struct with ID and Active for update
		type UpdateStatusRequest struct {
			ID     string `json:"id"`
			Active bool   `json:"active"`
		}
		var req UpdateStatusRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON", 400)
			return
		}
		
		_, err := db.Exec("UPDATE accounts SET active=$1 WHERE id=$2", req.Active, req.ID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{"message": "Status updated"})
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
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method == "GET" {
		userID := r.URL.Query().Get("user_id")
		if userID == "" {
			http.Error(w, "user_id required", 400)
			return
		}

		// Fetch all transactions for all user's accounts
		query := `
			SELECT t.id, t.account_id, t.description, t.amount, t.currency, t.date, t.type, t.status
			FROM transactions t
			JOIN accounts a ON t.account_id = a.id
			WHERE a.user_id = $1
			ORDER BY t.date DESC
		`
		rows, err := db.Query(query, userID)
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		defer rows.Close()

		var txs []Transaction
		for rows.Next() {
			var t Transaction
			if err := rows.Scan(&t.ID, &t.AccountID, &t.Description, &t.Amount, &t.Currency, &t.Date, &t.Type, &t.Status); err != nil {
				log.Println("Error scanning tx:", err)
				continue
			}
			txs = append(txs, t)
		}
		json.NewEncoder(w).Encode(txs)
	} else if r.Method == "POST" {
		type TransactionRequest struct {
			AccountID string  `json:"account_id"`
			Amount    float64 `json:"amount"`
		}
		var req TransactionRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid JSON", 400)
			return
		}

		// Resolve Account ID (Input could be ID or IBAN)
		var resolvedID string
		var currency string
		err := db.QueryRow("SELECT id, currency FROM accounts WHERE id=$1 OR iban=$2", req.AccountID, req.AccountID).Scan(&resolvedID, &currency)
		if err != nil {
			log.Printf("Account not found for tx update: %s. Error: %v", req.AccountID, err)
			http.Error(w, "Account not found", 404)
			return
		}

		// Update Balance
		_, err = db.Exec("UPDATE accounts SET balance = balance + $1 WHERE id = $2", req.Amount, resolvedID)
		if err != nil {
			log.Printf("Error updating balance: %v", err)
			http.Error(w, err.Error(), 500)
			return
		}

		desc := "Transfer Credit"
		typeStr := "credit"
		if req.Amount < 0 {
			desc = "Transfer Debit"
			typeStr = "debit"
		}
		seedTx(db, resolvedID, desc, req.Amount, currency, typeStr)

		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{"status": "success"})
	} else {
		http.Error(w, "Method not allowed", 405)
	}
}

func currenciesHandler(w http.ResponseWriter, r *http.Request) {
	enableCors(&w)
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}
	json.NewEncoder(w).Encode(AllowedCurrencies)
}

// --- Config ---
var AllowedCurrencies = []string{"DOP", "USD", "EUR"}

func main() {
	log.Println("HOT RELOAD WORKS! Account Service Restarted!")
	initDB()
	http.HandleFunc("/api/v1/auth/login", loginHandler)
	http.HandleFunc("/api/v1/accounts", accountsHandler)
	http.HandleFunc("/api/v1/beneficiaries", beneficiariesHandler)
	http.HandleFunc("/api/v1/transactions", transactionHandler)
	http.HandleFunc("/api/v1/system/currencies", currenciesHandler)
	
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	http.HandleFunc("/ready", func(w http.ResponseWriter, r *http.Request) {
		if db == nil {
			http.Error(w, "Database not initialized", http.StatusServiceUnavailable)
			return
		}
		if err := db.Ping(); err != nil {
			http.Error(w, "Database not reachable", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})
	
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}
	log.Printf("Account Service listening on port %s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
