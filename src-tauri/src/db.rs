use rusqlite::{Connection, Result as SqliteResult};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::AppHandle;
use uuid::Uuid;

const DB_NAME: &str = "cloudpos.db";
const SQLCIPHER_KEY_NAME: &str = "cloudpos_db_key";

#[derive(Debug, Serialize, Deserialize)]
pub struct Product {
    pub id: String,
    pub name: String,
    pub price: f64,
    pub stock: i32,
    pub category_id: String,
    pub image_url: String,
    pub production_date: String,
    pub expiration_date: String,
    pub created_at: String,
    pub updated_at: String,
    pub deleted_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Sale {
    pub id: String,
    pub total: f64,
    pub subtotal: f64,
    pub tax: f64,
    pub discount: f64,
    pub payment_method: String,
    pub customer_id: Option<String>,
    pub customer_name: Option<String>,
    pub notes: Option<String>,
    pub user_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub synced: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Category {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Customer {
    pub id: String,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub total_debt: f64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Debt {
    pub id: String,
    pub customer_id: String,
    pub sale_id: Option<String>,
    pub amount: f64,
    pub paid_amount: f64,
    pub status: String,
    pub due_date: Option<String>,
    pub notes: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub synced: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DebtPayment {
    pub id: String,
    pub debt_id: String,
    pub amount: f64,
    pub payment_method: String,
    pub notes: Option<String>,
    pub created_at: String,
    pub synced: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct InventoryMovement {
    pub id: String,
    pub product_id: String,
    pub quantity: i32,
    pub movement_type: String,
    pub reason: Option<String>,
    pub user_id: Option<String>,
    pub created_at: String,
    pub synced: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Setting {
    pub key: String,
    pub value: String,
    pub updated_at: String,
}

pub async fn init_database(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let db_path = get_db_path(app)?;
    let key = get_or_create_encryption_key()?;
    
    let conn = open_encrypted_connection(&db_path, &key)?;
    
    // Create tables
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            sku TEXT UNIQUE,
            price REAL NOT NULL,
            cost REAL DEFAULT 0,
            stock INTEGER NOT NULL DEFAULT 0,
            category_id TEXT,
            image_url TEXT,
            production_date TEXT,
            expiration_date TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS categories (
            id TEXT PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            description TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS customers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            address TEXT,
            total_debt REAL NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sales (
            id TEXT PRIMARY KEY,
            total REAL NOT NULL,
            subtotal REAL NOT NULL,
            tax REAL NOT NULL DEFAULT 0,
            discount REAL NOT NULL DEFAULT 0,
            payment_method TEXT NOT NULL,
            customer_id TEXT,
            customer_name TEXT,
            notes TEXT,
            user_id TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            synced INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (customer_id) REFERENCES customers(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS sale_items (
            id TEXT PRIMARY KEY,
            sale_id TEXT NOT NULL,
            product_id TEXT NOT NULL,
            product_name TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            price REAL NOT NULL,
            subtotal REAL NOT NULL,
            FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS debts (
            id TEXT PRIMARY KEY,
            customer_id TEXT NOT NULL,
            sale_id TEXT,
            amount REAL NOT NULL,
            paid_amount REAL NOT NULL DEFAULT 0,
            status TEXT NOT NULL CHECK(status IN ('pending', 'partial', 'paid')),
            due_date TEXT,
            notes TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            synced INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (customer_id) REFERENCES customers(id),
            FOREIGN KEY (sale_id) REFERENCES sales(id)
        );

        CREATE TABLE IF NOT EXISTS debt_payments (
            id TEXT PRIMARY KEY,
            debt_id TEXT NOT NULL,
            amount REAL NOT NULL,
            payment_method TEXT NOT NULL,
            notes TEXT,
            created_at TEXT NOT NULL,
            synced INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS inventory_movements (
            id TEXT PRIMARY KEY,
            product_id TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('in', 'out', 'adjustment')),
            reason TEXT,
            user_id TEXT,
            created_at TEXT NOT NULL,
            synced INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (product_id) REFERENCES products(id)
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS outbox (
            id TEXT PRIMARY KEY,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            operation TEXT NOT NULL CHECK(operation IN ('create', 'update', 'delete')),
            payload TEXT NOT NULL,
            created_at TEXT NOT NULL,
            retry_count INTEGER NOT NULL DEFAULT 0,
            last_error TEXT
        );

        CREATE TABLE IF NOT EXISTS sync_state (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_products_updated ON products(updated_at);
        CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
        CREATE INDEX IF NOT EXISTS idx_products_deleted ON products(deleted_at);
        CREATE INDEX IF NOT EXISTS idx_sales_updated ON sales(updated_at);
        CREATE INDEX IF NOT EXISTS idx_sales_synced ON sales(synced);
        CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
        CREATE INDEX IF NOT EXISTS idx_sales_user ON sales(user_id);
        CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
        CREATE INDEX IF NOT EXISTS idx_debts_customer ON debts(customer_id);
        CREATE INDEX IF NOT EXISTS idx_debts_status ON debts(status);
        CREATE INDEX IF NOT EXISTS idx_debts_synced ON debts(synced);
        CREATE INDEX IF NOT EXISTS idx_debt_payments_debt ON debt_payments(debt_id);
        CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_movements(product_id);
        CREATE INDEX IF NOT EXISTS idx_inventory_synced ON inventory_movements(synced);
        CREATE INDEX IF NOT EXISTS idx_outbox_created ON outbox(created_at);
        CREATE INDEX IF NOT EXISTS idx_outbox_entity ON outbox(entity_type, entity_id);
        "#,
    )?;

    println!("[v0] Database initialized successfully with all tables");
    Ok(())
}

fn get_db_path(app: &AppHandle) -> Result<PathBuf, Box<dyn std::error::Error>> {
    let app_data_dir = app.path_resolver()
        .app_data_dir()
        .ok_or("Failed to get app data directory")?;
    
    std::fs::create_dir_all(&app_data_dir)?;
    Ok(app_data_dir.join(DB_NAME))
}

fn get_or_create_encryption_key() -> Result<String, Box<dyn std::error::Error>> {
    let keyring = keyring::Entry::new("cloudpos", SQLCIPHER_KEY_NAME)?;
    
    match keyring.get_password() {
        Ok(key) => Ok(key),
        Err(_) => {
            // Generate new key
            let key = Uuid::new_v4().to_string();
            keyring.set_password(&key)?;
            Ok(key)
        }
    }
}

fn open_encrypted_connection(path: &PathBuf, key: &str) -> SqliteResult<Connection> {
    let conn = Connection::open(path)?;
    conn.execute(&format!("PRAGMA key = '{}';", key), [])?;
    conn.execute("PRAGMA cipher_page_size = 4096;", [])?;
    conn.execute("PRAGMA kdf_iter = 256000;", [])?;
    Ok(conn)
}

#[tauri::command]
pub async fn get_products(app: AppHandle) -> Result<Vec<Product>, String> {
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, name, price, stock, category_id, image_url, production_date, expiration_date, created_at, updated_at, deleted_at FROM products ORDER BY name")
        .map_err(|e| e.to_string())?;
    
    let products = stmt.query_map([], |row| {
        Ok(Product {
            id: row.get(0)?,
            name: row.get(1)?,
            price: row.get(2)?,
            stock: row.get(3)?,
            category_id: row.get(4)?,
            image_url: row.get(5)?,
            production_date: row.get(6)?,
            expiration_date: row.get(7)?,
            created_at: row.get(8)?,
            updated_at: row.get(9)?,
            deleted_at: row.get(10)?,
        })
    })
    .map_err(|e| e.to_string())?
    .collect::<Result<Vec<_>, _>>()
    .map_err(|e| e.to_string())?;
    
    Ok(products)
}

#[tauri::command]
pub async fn get_sales(app: AppHandle) -> Result<Vec<Sale>, String> {
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, total, subtotal, tax, discount, payment_method, customer_id, customer_name, notes, user_id, created_at, updated_at, synced FROM sales ORDER BY created_at DESC LIMIT 100")
        .map_err(|e| e.to_string())?;
    
    let sales = stmt.query_map([], |row| {
        Ok(Sale {
            id: row.get(0)?,
            total: row.get(1)?,
            subtotal: row.get(2)?,
            tax: row.get(3)?,
            discount: row.get(4)?,
            payment_method: row.get(5)?,
            customer_id: row.get(6)?,
            customer_name: row.get(7)?,
            notes: row.get(8)?,
            user_id: row.get(9)?,
            created_at: row.get(10)?,
            updated_at: row.get(11)?,
            synced: row.get::<_, i32>(12)? == 1,
        })
    })
    .map_err(|e| e.to_string())?
    .collect::<Result<Vec<_>, _>>()
    .map_err(|e| e.to_string())?;
    
    Ok(sales)
}

#[tauri::command]
pub async fn create_sale(
    app: AppHandle,
    total: f64,
    payment_method: String,
) -> Result<String, String> {
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    
    conn.execute(
        "INSERT INTO sales (id, total, subtotal, payment_method, created_at, updated_at, synced) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0)",
        [&id, &total.to_string(), &total.to_string(), &payment_method, &now, &now],
    ).map_err(|e| e.to_string())?;
    
    // Add to outbox for sync
    let outbox_id = Uuid::new_v4().to_string();
    let payload = serde_json::json!({
        "id": id,
        "total": total,
        "payment_method": payment_method,
        "created_at": now,
    }).to_string();
    
    conn.execute(
        "INSERT INTO outbox (id, entity_type, entity_id, operation, payload, created_at) VALUES (?1, 'sale', ?2, 'create', ?3, ?4)",
        [&outbox_id, &id, &payload, &now],
    ).map_err(|e| e.to_string())?;
    
    Ok(id)
}
