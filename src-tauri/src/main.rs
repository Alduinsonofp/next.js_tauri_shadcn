#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod auth;
mod db;
mod sync;

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // Initialize local database on app startup
            let app_handle = app.handle();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = db::init_database(&app_handle).await {
                    eprintln!("[v0] Failed to initialize database: {}", e);
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            auth::online_login,
            auth::offline_login,
            auth::logout,
            auth::get_current_user,
            auth::create_user,
            auth::list_users,
            auth::disable_user,
            sync::trigger_sync,
            sync::get_sync_status,
            db::get_products,
            db::get_sales,
            db::create_sale,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
