import os
import random
from datetime import datetime, timedelta
from flask import Flask, jsonify, request
from flask_cors import CORS
import pyodbc

# Load environment variables manually from .env
if os.path.exists('.env'):
    with open('.env') as f:
        for line in f:
            if line.strip() and not line.startswith('#'):
                key, val = line.strip().split('=', 1)
                os.environ[key] = val

app = Flask(__name__)
CORS(app)  # Allow Frontend to communicate with Backend

def get_db_connection():
    server = os.environ.get('DB_SERVER')
    database = os.environ.get('DB_NAME')
    username = os.environ.get('DB_USER')
    password = os.environ.get('DB_PASSWORD')
    
    # Dynamic Driver Detection
    drivers = pyodbc.drivers()
    driver = None
    for preferred in ["ODBC Driver 18 for SQL Server", "ODBC Driver 17 for SQL Server", "SQL Server"]:
        if preferred in drivers:
            driver = preferred
            break
    if not driver:
        driver = drivers[0] if drivers else "SQL Server"
        
    conn_str = f"DRIVER={{{driver}}};SERVER={server};DATABASE={database};UID={username};PWD={password};"
    
    # SSL/Encrypt setting for Azure SQL
    if "ODBC Driver 18" in driver or "ODBC Driver 17" in driver:
        conn_str += "Encrypt=yes;TrustServerCertificate=yes;"
        
    return pyodbc.connect(conn_str)

def init_db():
    print("Checking database tables...")
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Create table if not exists
    try:
        cursor.execute("SELECT TOP 1 * FROM Sales")
    except pyodbc.Error:
        print("Sales table does not exist. Creating...")
        cursor.execute("""
            CREATE TABLE Sales (
                id VARCHAR(50) PRIMARY KEY,
                productName NVARCHAR(100) NOT NULL,
                category NVARCHAR(50) NOT NULL,
                price DECIMAL(10, 2) NOT NULL,
                quantity INT NOT NULL,
                saleDate DATETIME2 NOT NULL
            )
        """)
        conn.commit()
        
    # 2. Seed dummy data if empty
    cursor.execute("SELECT COUNT(*) FROM Sales")
    count = cursor.fetchone()[0]
    if count == 0:
        print("Sales table is empty. Seeding dummy data...")
        dummy_products = [
            { "name": "Noutbuk Pro X", "cat": "Elektronika", "price": 1200 },
            { "name": "Smartfon Y", "cat": "Elektronika", "price": 800 },
            { "name": "Simsiz quloqchin", "cat": "Aksessuar", "price": 150 },
            { "name": "Aqlli soat", "cat": "Aksessuar", "price": 200 },
            { "name": "Ryukzak", "cat": "Kiyim", "price": 50 }
        ]
        
        start_date = datetime(2023, 1, 1)
        end_date = datetime(2023, 12, 31)
        delta = end_date - start_date
        
        sales_to_insert = []
        for i in range(1, 151):
            product = random.choice(dummy_products)
            qty = random.randint(1, 5)
            random_seconds = random.randint(0, int(delta.total_seconds()))
            sale_date = start_date + timedelta(seconds=random_seconds)
            sale_id = f"TRX-{1000 + i}"
            
            sales_to_insert.append((
                sale_id,
                product["name"],
                product["cat"],
                product["price"],
                qty,
                sale_date
            ))
            
        cursor.executemany("""
            INSERT INTO Sales (id, productName, category, price, quantity, saleDate)
            VALUES (?, ?, ?, ?, ?, ?)
        """, sales_to_insert)
        conn.commit()
        print(f"Successfully seeded {len(sales_to_insert)} sales in Azure SQL!")
        
    cursor.close()
    conn.close()

# API Endpoints
@app.route('/api/sales', methods=['GET'])
def get_sales():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id, productName, category, price, quantity, saleDate FROM Sales ORDER BY saleDate DESC")
        rows = cursor.fetchall()
        
        sales = []
        for r in rows:
            sales.append({
                "id": r[0],
                "productName": r[1],
                "category": r[2],
                "price": float(r[3]),
                "quantity": int(r[4]),
                "dateStr": r[5].isoformat()
            })
            
        cursor.close()
        conn.close()
        return jsonify(sales)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/sales', methods=['POST'])
def add_sale():
    try:
        data = request.json
        sale_id = data.get('id')
        product_name = data.get('productName')
        category = data.get('category')
        price = float(data.get('price'))
        quantity = int(data.get('quantity'))
        date_str = data.get('dateStr')
        
        if date_str.endswith('Z'):
            date_str = date_str[:-1]
            
        try:
            sale_date = datetime.fromisoformat(date_str)
        except ValueError:
            sale_date = datetime.strptime(date_str.split('.')[0], "%Y-%m-%dT%H:%M:%S")
            
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO Sales (id, productName, category, price, quantity, saleDate)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (sale_id, product_name, category, price, quantity, sale_date))
        conn.commit()
        
        cursor.close()
        conn.close()
        return jsonify({"status": "success", "message": "Sale added successfully!"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # Initialize DB (Create tables + seed)
    try:
        init_db()
    except Exception as e:
        print(f"Error initializing database: {e}")
        
    print("Starting Flask server on http://127.0.0.1:5000")
    app.run(debug=True, port=5000)
