use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use uuid::Uuid;

use crate::db::{get_db_path, get_or_create_encryption_key, open_encrypted_connection};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: String,
    pub email: String,
    pub username: String,
    pub role: String,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LoginResponse {
    pub user: User,
    pub token: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct SupabaseAuthResponse {
    access_token: String,
    user: SupabaseUser,
}

#[derive(Debug, Serialize, Deserialize)]
struct SupabaseUser {
    id: String,
    email: String,
    user_metadata: serde_json::Value,
}

#[tauri::command]
pub async fn online_login(
    app: AppHandle,
    email: String,
    password: String,
) -> Result<LoginResponse, String> {
    println!("[v0] Attempting online login for: {}", email);
    
    let supabase_url = std::env::var("NEXT_PUBLIC_SUPABASE_URL")
        .unwrap_or_else(|_| "".to_string());
    let supabase_key = std::env::var("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        .unwrap_or_else(|_| "".to_string());
    
    if supabase_url.is_empty() || supabase_key.is_empty() {
        return Err("Supabase configuration missing".to_string());
    }
    
    let client = reqwest::Client::new();
    let auth_url = format!("{}/auth/v1/token?grant_type=password", supabase_url);
    
    let response = client
        .post(&auth_url)
        .header("apikey", &supabase_key)
        .header("Content-Type", "application/json")
        .json(&serde_json::json!({
            "email": email,
            "password": password,
        }))
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;
    
    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
        return Err(format!("Authentication failed: {}", error_text));
    }
    
    let auth_response: SupabaseAuthResponse = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse response: {}", e))?;
    
    let user_role = fetch_user_role(&supabase_url, &supabase_key, &auth_response.user.id)
        .await
        .unwrap_or_else(|_| "user".to_string());
    
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    // Generate Argon2id hash for offline login
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    let password_hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| format!("Failed to hash password: {}", e))?
        .to_string();
    
    let now = chrono::Utc::now().to_rfc3339();
    let username = auth_response.user.user_metadata
        .get("username")
        .and_then(|v| v.as_str())
        .unwrap_or(&email)
        .to_string();
    
    // Store or update user in local DB
    conn.execute(
        "INSERT OR REPLACE INTO users (id, email, username, password_hash, role, is_active, created_at, updated_at) 
         VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?7)",
        [&auth_response.user.id, &email, &username, &password_hash, &user_role, &now, &now],
    ).map_err(|e| e.to_string())?;
    
    println!("[v0] User cached locally for offline access");
    
    let user = User {
        id: auth_response.user.id,
        email: email.clone(),
        username,
        role: user_role,
        is_active: true,
    };
    
    Ok(LoginResponse {
        user,
        token: auth_response.access_token,
    })
}

async fn fetch_user_role(
    supabase_url: &str,
    supabase_key: &str,
    user_id: &str,
) -> Result<String, String> {
    let client = reqwest::Client::new();
    let query_url = format!("{}/rest/v1/users?id=eq.{}&select=role", supabase_url, user_id);
    
    let response = client
        .get(&query_url)
        .header("apikey", supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .send()
        .await
        .map_err(|e| format!("Failed to fetch user role: {}", e))?;
    
    if !response.status().is_success() {
        return Ok("user".to_string());
    }
    
    let users: Vec<serde_json::Value> = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse user data: {}", e))?;
    
    Ok(users
        .first()
        .and_then(|u| u.get("role"))
        .and_then(|r| r.as_str())
        .unwrap_or("user")
        .to_string())
}

#[tauri::command]
pub async fn offline_login(
    app: AppHandle,
    email: String,
    password: String,
) -> Result<LoginResponse, String> {
    println!("[v0] Attempting offline login for: {}", email);
    
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    // Fetch user from local DB
    let mut stmt = conn
        .prepare("SELECT id, email, username, password_hash, role, is_active FROM users WHERE email = ?1")
        .map_err(|e| e.to_string())?;
    
    let user_result = stmt.query_row([&email], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, String>(3)?,
            row.get::<_, String>(4)?,
            row.get::<_, i32>(5)? == 1,
        ))
    });
    
    let (id, email, username, password_hash, role, is_active) = user_result
        .map_err(|_| "User not found. Please login online first.".to_string())?;
    
    if !is_active {
        return Err("User account is disabled".to_string());
    }
    
    // Verify password against stored hash
    let parsed_hash = PasswordHash::new(&password_hash)
        .map_err(|e| format!("Invalid password hash: {}", e))?;
    
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .map_err(|_| "Invalid password".to_string())?;
    
    println!("[v0] Offline login successful");
    
    let user = User {
        id,
        email,
        username,
        role,
        is_active,
    };
    
    Ok(LoginResponse {
        user,
        token: "offline_session".to_string(),
    })
}

#[tauri::command]
pub async fn logout() -> Result<(), String> {
    println!("[v0] User logged out");
    Ok(())
}

#[tauri::command]
pub async fn get_current_user() -> Result<Option<User>, String> {
    // TODO: Implement session management with stored token
    Ok(None)
}

#[tauri::command]
pub async fn create_user(
    app: AppHandle,
    email: String,
    username: String,
    password: String,
    role: String,
) -> Result<User, String> {
    println!("[v0] Creating new user: {}", email);
    
    let supabase_url = std::env::var("NEXT_PUBLIC_SUPABASE_URL")
        .unwrap_or_else(|_| "".to_string());
    let supabase_key = std::env::var("SUPABASE_SERVICE_ROLE_KEY")
        .unwrap_or_else(|_| "".to_string());
    
    if supabase_url.is_empty() || supabase_key.is_empty() {
        return Err("Supabase configuration missing".to_string());
    }
    
    let client = reqwest::Client::new();
    let auth_url = format!("{}/auth/v1/admin/users", supabase_url);
    
    let response = client
        .post(&auth_url)
        .header("apikey", &supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .header("Content-Type", "application/json")
        .json(&serde_json::json!({
            "email": email,
            "password": password,
            "email_confirm": true,
            "user_metadata": {
                "username": username,
                "role": role,
            }
        }))
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;
    
    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
        return Err(format!("Failed to create user: {}", error_text));
    }
    
    let created_user: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse response: {}", e))?;
    
    let user_id = created_user
        .get("id")
        .and_then(|v| v.as_str())
        .ok_or("Failed to get user ID")?
        .to_string();
    
    Ok(User {
        id: user_id,
        email,
        username,
        role,
        is_active: true,
    })
}

#[tauri::command]
pub async fn list_users(app: AppHandle) -> Result<Vec<User>, String> {
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    let mut stmt = conn
        .prepare("SELECT id, email, username, role, is_active FROM users ORDER BY username")
        .map_err(|e| e.to_string())?;
    
    let users = stmt
        .query_map([], |row| {
            Ok(User {
                id: row.get(0)?,
                email: row.get(1)?,
                username: row.get(2)?,
                role: row.get(3)?,
                is_active: row.get::<_, i32>(4)? == 1,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    
    Ok(users)
}

#[tauri::command]
pub async fn disable_user(app: AppHandle, user_id: String) -> Result<(), String> {
    println!("[v0] Disabling user: {}", user_id);
    
    let supabase_url = std::env::var("NEXT_PUBLIC_SUPABASE_URL")
        .unwrap_or_else(|_| "".to_string());
    let supabase_key = std::env::var("SUPABASE_SERVICE_ROLE_KEY")
        .unwrap_or_else(|_| "".to_string());
    
    if supabase_url.is_empty() || supabase_key.is_empty() {
        return Err("Supabase configuration missing".to_string());
    }
    
    let client = reqwest::Client::new();
    let auth_url = format!("{}/auth/v1/admin/users/{}", supabase_url, user_id);
    
    let response = client
        .put(&auth_url)
        .header("apikey", &supabase_key)
        .header("Authorization", format!("Bearer {}", supabase_key))
        .header("Content-Type", "application/json")
        .json(&serde_json::json!({
            "ban_duration": "876000h" // 100 years
        }))
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;
    
    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
        return Err(format!("Failed to disable user: {}", error_text));
    }
    
    // Update local DB
    let db_path = get_db_path(&app).map_err(|e| e.to_string())?;
    let key = get_or_create_encryption_key().map_err(|e| e.to_string())?;
    let conn = open_encrypted_connection(&db_path, &key).map_err(|e| e.to_string())?;
    
    conn.execute(
        "UPDATE users SET is_active = 0 WHERE id = ?1",
        [&user_id],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}
