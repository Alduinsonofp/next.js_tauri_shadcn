use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use uuid::Uuid;

use crate::db::{get_db_path, get_or_create_encryption_key, open_encrypted_connection};

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncStatus {
    pub last_sync: Option<String>,
    pub is_syncing: bool,
    pub pending_operations: i32,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct OutboxItem {
    id: String,
    entity_type: String,
    entity_id: String,
    operation: String,
    payload: String,
    created_at: String,
    retry_count: i32,
}

#[tauri::command]
pub async fn trigger_sync(app: AppHandle) -> Result<(), String> {
    println!("[v0] Starting sync cycle...");
    
    // Update sync state to indicate syncing
    update_sync_state(&app, "is_syncing", "true").await?;
    
    // Step 1: Pull latest data from Supabase
    match pull_from_cloud(&app).await {
        Ok(_) => println!("[v0] Pull phase completed successfully"),
        Err(e) => {
            println!("[v0] Pull phase failed: {}", e);
            update_sync_state(&app, "is_syncing", "false").await?;
            update_sync_state(&app, "last_error", &e).await?;
            return Err(e);
        }
    }
    
    // Step 2: Push outbox items to Supabase
    match push_to_cloud(&app).await {
        Ok(_) => println!("[v0] Push phase completed successfully"),
        Err(e) => {
            println!("[v0] Push phase failed: {}", e);
            update_sync_state(&app, "is_syncing", "false").await?;
            update_sync_state(&app, "last_error", &e).await?;
            return Err(e);
        }
    }
    
    // Update sync state
    let now = chrono::Utc::now().to_rfc3339();
    update_sync_state(&app, "last_sync", &now).await?;
    update_sync_state(&app, "is_syncing", "false").await?;
    update_sync_state(&app, "last_error", "").await?;
    
    println!("[v0] Sync cycle completed successfully");
    Ok(())
}

async fn pull_from_cloud(app: &AppHandle) -> Result<(), String> {
    let supabase_url = std::env::var("NEXT_PUBLIC_SUPABASE_URL")
        .unwrap_or_else(|_| "".to_string());
    let supabase_key = std::env::var("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        .unwrap_or_else(|_| "".to_string());
    
    if supabase_url.is_empty() || supabase_key.is_empty() {
        return Err("Supabase configuration missing".to_string());
    }
    
    let db_path = get_db_path(app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    // Get last sync timestamp
    let last_sync = get_sync_state_value(&conn, "last_sync")
        .unwrap_or_else(|_| "1970-01-01T00:00:00Z".to_string());
    
    println!("[v0] Pulling data since: {}", last_sync);
    
    // Pull products
    pull_products(&supabase_url, &supabase_key, &conn, &last_sync).await?;
    
    // Pull categories
    pull_categories(&supabase_url, &supabase_key, &conn, &last_sync).await?;
    
    // Pull customers
    pull_customers(&supabase_url, &supabase_key, &conn, &last_sync).await?;
    
    // Pull settings
    pull_settings(&supabase_url, &supabase_key, &conn).await?;
    
    Ok(())
}

async fn pull_products(
    supabase_url: &str,
    supabase_key: &str,
    conn: &Connection,
    last_sync: &str,
) -> Result<(), String> {
    let client = reqwest::Client::new();
    let query_url = format!(
        "{}/rest/v1/products?updated_at=gte.{}&order=updated_at.asc",
        supabase_url, last_sync
    );
    
    let response = client
        .get(&query_url)
        .header("apikey", supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch products: {}", e))?;
    
    if !response.status().is_success() {
        return Err(format!("Failed to fetch products: {}", response.status()));
    }
    
    let products: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse products: {}", e))?;
    
    println!("[v0] Pulled {} products", products.len());
    
    for product in products {
        let id = product.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let name = product.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let price = product.get("price").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let stock = product.get("stock").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
        let category_id = product.get("category_id").and_then(|v| v.as_str()).unwrap_or("");
        let image_url = product.get("image_url").and_then(|v| v.as_str()).unwrap_or("");
        let production_date = product.get("production_date").and_then(|v| v.as_str()).unwrap_or("");
        let expiration_date = product.get("expiration_date").and_then(|v| v.as_str()).unwrap_or("");
        let created_at = product.get("created_at").and_then(|v| v.as_str()).unwrap_or("");
        let updated_at = product.get("updated_at").and_then(|v| v.as_str()).unwrap_or("");
        
        conn.execute(
            "INSERT OR REPLACE INTO products (id, name, price, stock, category_id, image_url, production_date, expiration_date, created_at, updated_at) 
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            [id, name, &price.to_string(), &stock.to_string(), category_id, image_url, production_date, expiration_date, created_at, updated_at],
        ).map_err(|e| format!("Failed to insert product: {}", e))?;
    }
    
    Ok(())
}

async fn pull_categories(
    supabase_url: &str,
    supabase_key: &str,
    conn: &Connection,
    last_sync: &str,
) -> Result<(), String> {
    let client = reqwest::Client::new();
    let query_url = format!(
        "{}/rest/v1/categories?updated_at=gte.{}&order=updated_at.asc",
        supabase_url, last_sync
    );
    
    let response = client
        .get(&query_url)
        .header("apikey", supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch categories: {}", e))?;
    
    if !response.status().is_success() {
        return Err(format!("Failed to fetch categories: {}", response.status()));
    }
    
    let categories: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse categories: {}", e))?;
    
    println!("[v0] Pulled {} categories", categories.len());
    
    for category in categories {
        let id = category.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let name = category.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let description = category.get("description").and_then(|v| v.as_str()).unwrap_or("");
        let created_at = category.get("created_at").and_then(|v| v.as_str()).unwrap_or("");
        let updated_at = category.get("updated_at").and_then(|v| v.as_str()).unwrap_or("");
        
        conn.execute(
            "INSERT OR REPLACE INTO categories (id, name, description, created_at, updated_at) 
             VALUES (?1, ?2, ?3, ?4, ?5)",
            [id, name, description, created_at, updated_at],
        ).map_err(|e| format!("Failed to insert category: {}", e))?;
    }
    
    Ok(())
}

async fn pull_customers(
    supabase_url: &str,
    supabase_key: &str,
    conn: &Connection,
    last_sync: &str,
) -> Result<(), String> {
    let client = reqwest::Client::new();
    let query_url = format!(
        "{}/rest/v1/customers?updated_at=gte.{}&order=updated_at.asc",
        supabase_url, last_sync
    );
    
    let response = client
        .get(&query_url)
        .header("apikey", supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch customers: {}", e))?;
    
    if !response.status().is_success() {
        return Err(format!("Failed to fetch customers: {}", response.status()));
    }
    
    let customers: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse customers: {}", e))?;
    
    println!("[v0] Pulled {} customers", customers.len());
    
    for customer in customers {
        let id = customer.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let name = customer.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let email = customer.get("email").and_then(|v| v.as_str()).unwrap_or("");
        let phone = customer.get("phone").and_then(|v| v.as_str()).unwrap_or("");
        let address = customer.get("address").and_then(|v| v.as_str()).unwrap_or("");
        let total_debt = customer.get("total_debt").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let created_at = customer.get("created_at").and_then(|v| v.as_str()).unwrap_or("");
        let updated_at = customer.get("updated_at").and_then(|v| v.as_str()).unwrap_or("");
        
        conn.execute(
            "INSERT OR REPLACE INTO customers (id, name, email, phone, address, total_debt, created_at, updated_at) 
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            [id, name, email, phone, address, &total_debt.to_string(), created_at, updated_at],
        ).map_err(|e| format!("Failed to insert customer: {}", e))?;
    }
    
    Ok(())
}

async fn pull_settings(
    supabase_url: &str,
    supabase_key: &str,
    conn: &Connection,
) -> Result<(), String> {
    let client = reqwest::Client::new();
    let query_url = format!("{}/rest/v1/settings", supabase_url);
    
    let response = client
        .get(&query_url)
        .header("apikey", supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch settings: {}", e))?;
    
    if !response.status().is_success() {
        return Ok(()); // Settings table might not exist
    }
    
    let settings: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse settings: {}", e))?;
    
    println!("[v0] Pulled {} settings", settings.len());
    
    for setting in settings {
        let key = setting.get("key").and_then(|v| v.as_str()).unwrap_or("");
        let value = setting.get("value").and_then(|v| v.as_str()).unwrap_or("");
        let updated_at = setting.get("updated_at").and_then(|v| v.as_str()).unwrap_or("");
        
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)",
            [key, value, updated_at],
        ).map_err(|e| format!("Failed to insert setting: {}", e))?;
    }
    
    Ok(())
}

async fn push_to_cloud(app: &AppHandle) -> Result<(), String> {
    let supabase_url = std::env::var("NEXT_PUBLIC_SUPABASE_URL")
        .unwrap_or_else(|_| "".to_string());
    let supabase_key = std::env::var("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        .unwrap_or_else(|_| "".to_string());
    
    if supabase_url.is_empty() || supabase_key.is_empty() {
        return Err("Supabase configuration missing".to_string());
    }
    
    let db_path = get_db_path(app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    // Get all outbox items
    let mut stmt = conn
        .prepare("SELECT id, entity_type, entity_id, operation, payload, created_at, retry_count FROM outbox ORDER BY created_at ASC")
        .map_err(|e| e.to_string())?;
    
    let outbox_items: Vec<OutboxItem> = stmt
        .query_map([], |row| {
            Ok(OutboxItem {
                id: row.get(0)?,
                entity_type: row.get(1)?,
                entity_id: row.get(2)?,
                operation: row.get(3)?,
                payload: row.get(4)?,
                created_at: row.get(5)?,
                retry_count: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    
    println!("[v0] Pushing {} outbox items", outbox_items.len());
    
    for item in outbox_items {
        match push_outbox_item(&supabase_url, &supabase_key, &item).await {
            Ok(_) => {
                // Remove from outbox on success
                conn.execute("DELETE FROM outbox WHERE id = ?1", [&item.id])
                    .map_err(|e| e.to_string())?;
                
                // Mark entity as synced
                mark_entity_synced(&conn, &item.entity_type, &item.entity_id)?;
                
                println!("[v0] Successfully pushed {} {}", item.operation, item.entity_type);
            }
            Err(e) => {
                println!("[v0] Failed to push outbox item: {}", e);
                
                // Increment retry count
                conn.execute(
                    "UPDATE outbox SET retry_count = retry_count + 1, last_error = ?1 WHERE id = ?2",
                    [&e, &item.id],
                ).map_err(|e| e.to_string())?;
                
                // If retry count exceeds threshold, log error but continue
                if item.retry_count >= 5 {
                    println!("[v0] Outbox item {} exceeded retry limit", item.id);
                }
            }
        }
    }
    
    Ok(())
}

async fn push_outbox_item(
    supabase_url: &str,
    supabase_key: &str,
    item: &OutboxItem,
) -> Result<(), String> {
    let client = reqwest::Client::new();
    let table_url = format!("{}/rest/v1/{}", supabase_url, item.entity_type);
    
    let payload: serde_json::Value = serde_json::from_str(&item.payload)
        .map_err(|e| format!("Invalid payload JSON: {}", e))?;
    
    match item.operation.as_str() {
        "create" | "update" => {
            let response = client
                .post(&table_url)
                .header("apikey", supabase_key)
                .header("Authorization", format!("Bearer {}", supabase_key))
                .header("Content-Type", "application/json")
                .header("Prefer", "resolution=merge-duplicates")
                .json(&payload)
                .send()
                .await
                .map_err(|e| format!("Network error: {}", e))?;
            
            if !response.status().is_success() {
                let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
                return Err(format!("Failed to push {}: {}", item.entity_type, error_text));
            }
        }
        "delete" => {
            let delete_url = format!("{}?id=eq.{}", table_url, item.entity_id);
            let response = client
                .delete(&delete_url)
                .header("apikey", supabase_key)
                .header("Authorization", format!("Bearer {}", supabase_key))
                .send()
                .await
                .map_err(|e| format!("Network error: {}", e))?;
            
            if !response.status().is_success() {
                let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
                return Err(format!("Failed to delete {}: {}", item.entity_type, error_text));
            }
        }
        _ => return Err(format!("Unknown operation: {}", item.operation)),
    }
    
    Ok(())
}

fn mark_entity_synced(conn: &Connection, entity_type: &str, entity_id: &str) -> Result<(), String> {
    match entity_type {
        "sales" => {
            conn.execute("UPDATE sales SET synced = 1 WHERE id = ?1", [entity_id])
                .map_err(|e| e.to_string())?;
        }
        "debts" => {
            conn.execute("UPDATE debts SET synced = 1 WHERE id = ?1", [entity_id])
                .map_err(|e| e.to_string())?;
        }
        "debt_payments" => {
            conn.execute("UPDATE debt_payments SET synced = 1 WHERE id = ?1", [entity_id])
                .map_err(|e| e.to_string())?;
        }
        "inventory_movements" => {
            conn.execute("UPDATE inventory_movements SET synced = 1 WHERE id = ?1", [entity_id])
                .map_err(|e| e.to_string())?;
        }
        _ => {}
    }
    Ok(())
}

async fn update_sync_state(app: &AppHandle, key: &str, value: &str) -> Result<(), String> {
    let db_path = get_db_path(app).map_err(|e| e.to_string())?;
    let db_key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &db_key).map_err(|e| e.to_string())?;
    
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "INSERT OR REPLACE INTO sync_state (key, value, updated_at) VALUES (?1, ?2, ?3)",
        [key, value, &now],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

fn get_sync_state_value(conn: &Connection, key: &str) -> Result<String, String> {
    let mut stmt = conn
        .prepare("SELECT value FROM sync_state WHERE key = ?1")
        .map_err(|e| e.to_string())?;
    
    let value = stmt
        .query_row([key], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    
    Ok(value)
}

#[tauri::command]
pub async fn get_sync_status(app: AppHandle) -> Result<SyncStatus, String> {
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    let last_sync = get_sync_state_value(&conn, "last_sync").ok();
    let is_syncing = get_sync_state_value(&conn, "is_syncing")
        .unwrap_or_else(|_| "false".to_string()) == "true";
    let error = get_sync_state_value(&conn, "last_error").ok();
    
    // Count pending operations in outbox
    let mut stmt = conn
        .prepare("SELECT COUNT(*) FROM outbox")
        .map_err(|e| e.to_string())?;
    
    let pending_operations: i32 = stmt
        .query_row([], |row| row.get(0))
        .unwrap_or(0);
    
    Ok(SyncStatus {
        last_sync,
        is_syncing,
        pending_operations,
        error,
    })
}
