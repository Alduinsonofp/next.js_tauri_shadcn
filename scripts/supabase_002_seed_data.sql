-- Insert sample categories
INSERT INTO categories (name, description) VALUES
  ('Electronics', 'Electronic devices and accessories'),
  ('Clothing', 'Apparel and fashion items'),
  ('Food & Beverage', 'Food and drink products'),
  ('Books', 'Books and publications'),
  ('Home & Garden', 'Home improvement and garden supplies')
ON CONFLICT (name) DO NOTHING;

-- Insert sample products
INSERT INTO products (name, description, price, cost, sku, category_id, stock_quantity, low_stock_threshold)
SELECT 
  'Wireless Mouse',
  'Ergonomic wireless mouse with USB receiver',
  29.99,
  15.00,
  'ELEC-001',
  c.id,
  50,
  10
FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (sku) DO NOTHING;

INSERT INTO products (name, description, price, cost, sku, category_id, stock_quantity, low_stock_threshold)
SELECT 
  'USB-C Cable',
  '6ft USB-C charging cable',
  12.99,
  5.00,
  'ELEC-002',
  c.id,
  100,
  20
FROM categories c WHERE c.name = 'Electronics'
ON CONFLICT (sku) DO NOTHING;

INSERT INTO products (name, description, price, cost, sku, category_id, stock_quantity, low_stock_threshold)
SELECT 
  'Cotton T-Shirt',
  'Comfortable cotton t-shirt',
  19.99,
  8.00,
  'CLTH-001',
  c.id,
  75,
  15
FROM categories c WHERE c.name = 'Clothing'
ON CONFLICT (sku) DO NOTHING;

INSERT INTO products (name, description, price, cost, sku, category_id, stock_quantity, low_stock_threshold)
SELECT 
  'Coffee Beans',
  'Premium arabica coffee beans - 1lb',
  14.99,
  7.00,
  'FOOD-001',
  c.id,
  30,
  10
FROM categories c WHERE c.name = 'Food & Beverage'
ON CONFLICT (sku) DO NOTHING;

INSERT INTO products (name, description, price, cost, sku, category_id, stock_quantity, low_stock_threshold)
SELECT 
  'Programming Book',
  'Learn modern web development',
  39.99,
  20.00,
  'BOOK-001',
  c.id,
  25,
  5
FROM categories c WHERE c.name = 'Books'
ON CONFLICT (sku) DO NOTHING;
