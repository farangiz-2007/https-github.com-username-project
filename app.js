/**
 * OOP Classes for E-Commerce Sales Analysis
 */

// 1. Sale Class: Represents an individual sale transaction
class Sale {
    constructor(id, productName, category, price, quantity, dateStr) {
        this.id = id;
        this.productName = productName;
        this.category = category;
        this.price = parseFloat(price);
        this.quantity = parseInt(quantity);
        this.date = new Date(dateStr);
    }

    get total() {
        return this.price * this.quantity;
    }

    get month() {
        // Returns month (0-11)
        return this.date.getMonth();
    }

    get season() {
        const m = this.month;
        if (m === 11 || m === 0 || m === 1) return 'Qish';
        if (m >= 2 && m <= 4) return 'Bahor';
        if (m >= 5 && m <= 7) return 'Yoz';
        if (m >= 8 && m <= 10) return 'Kuz';
        return 'Noma\'lum';
    }
}

// 2. SalesData Class: Manages the collection of all sales
class SalesData {
    constructor() {
        this.sales = [];
    }

    addSale(sale) {
        if (sale instanceof Sale) {
            this.sales.push(sale);
        } else {
            console.error("Invalid sale object");
        }
    }

    loadDummyData() {
        const dummyProducts = [
            { name: "Noutbuk Pro X", cat: "Elektronika", price: 1200 },
            { name: "Smartfon Y", cat: "Elektronika", price: 800 },
            { name: "Simsiz quloqchin", cat: "Aksessuar", price: 150 },
            { name: "Aqlli soat", cat: "Aksessuar", price: 200 },
            { name: "Ryukzak", cat: "Kiyim", price: 50 }
        ];

        // Generate 150 random sales over the year 2023
        for (let i = 1; i <= 150; i++) {
            const product = dummyProducts[Math.floor(Math.random() * dummyProducts.length)];
            const qty = Math.floor(Math.random() * 5) + 1;
            
            // Random date in 2023
            const start = new Date(2023, 0, 1);
            const end = new Date(2023, 11, 31);
            const randomDate = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
            
            const sale = new Sale(
                `TRX-${1000 + i}`,
                product.name,
                product.cat,
                product.price,
                qty,
                randomDate.toISOString()
            );
            this.addSale(sale);
        }
    }

    get allSales() {
        return this.sales;
    }
}

// 3. SalesAnalyzer Class: Performs analytics on SalesData
class SalesAnalyzer {
    constructor(salesData) {
        this.data = salesData.allSales;
    }

    getTotalRevenue() {
        return this.data.reduce((sum, sale) => sum + sale.total, 0);
    }

    getTotalItemsSold() {
        return this.data.reduce((sum, sale) => sum + sale.quantity, 0);
    }

    getTotalTransactions() {
        return this.data.length;
    }

    getAverageOrderValue() {
        if (this.getTotalTransactions() === 0) return 0;
        return this.getTotalRevenue() / this.getTotalTransactions();
    }

    getYearlyItemsSold(year) {
        return this.data
            .filter(sale => sale.date.getFullYear() === year)
            .reduce((sum, sale) => sum + sale.quantity, 0);
    }

    getMonthlyRevenue() {
        // Array of 12 months with 0 initial revenue
        const monthly = new Array(12).fill(0);
        this.data.forEach(sale => {
            monthly[sale.month] += sale.total;
        });
        return monthly;
    }

    getSeasonalRevenue() {
        const seasonal = {
            'Qish': 0,
            'Bahor': 0,
            'Yoz': 0,
            'Kuz': 0
        };
        this.data.forEach(sale => {
            seasonal[sale.season] += sale.total;
        });
        return seasonal;
    }

    getCategoryRevenue() {
        const categories = {};
        this.data.forEach(sale => {
            if (!categories[sale.category]) {
                categories[sale.category] = 0;
            }
            categories[sale.category] += sale.total;
        });
        return categories;
    }

    getTopSellingProducts() {
        const productMap = {};
        
        this.data.forEach(sale => {
            if (!productMap[sale.productName]) {
                productMap[sale.productName] = { quantity: 0, revenue: 0 };
            }
            productMap[sale.productName].quantity += sale.quantity;
            productMap[sale.productName].revenue += sale.total;
        });

        // Convert object to array and sort by revenue descending
        const sortedProducts = Object.keys(productMap).map(name => {
            return {
                name: name,
                quantity: productMap[name].quantity,
                revenue: productMap[name].revenue
            };
        }).sort((a, b) => b.revenue - a.revenue);

        return sortedProducts;
    }
}

// ==========================================
// UI & DOM Manipulation
// ==========================================

let monthlyChartInstance = null;
let seasonalChartInstance = null;
let categoryChartInstance = null;

// Global State
const storeData = new SalesData();
let currentMonthFilter = 'all';
const API_URL = 'http://127.0.0.1:5000/api/sales';
let isBackendOnline = false; // Flag to check if backend is online

async function fetchSales() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        if (data.error) {
            console.warn("Baza xatoligi (local serverda): " + data.error);
            loadFallbackData();
            return;
        }
        
        storeData.sales = [];
        data.forEach(item => {
            const sale = new Sale(
                item.id,
                item.productName,
                item.category,
                item.price,
                item.quantity,
                item.dateStr
            );
            storeData.addSale(sale);
        });
        
        isBackendOnline = true; // Connection successful
        renderDashboard();
    } catch (error) {
        console.warn("Local serverga ulanib bo'lmadi, dummy ma'lumotlar yuklanmoqda (Demo Mode):", error);
        isBackendOnline = false; // Backend is offline/inaccessible
        loadFallbackData();
    }
}

function loadFallbackData() {
    storeData.sales = [];
    storeData.loadDummyData();
    renderDashboard();
}

function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function renderDashboard() {
    // 1. Filter data based on selected month
    const filteredData = new SalesData();
    if (currentMonthFilter === 'all') {
        filteredData.sales = [...storeData.allSales];
    } else {
        const monthNum = parseInt(currentMonthFilter);
        filteredData.sales = storeData.allSales.filter(sale => sale.month === monthNum);
    }
    
    // 2. Initialize Analyzer with filtered data
    const analyzer = new SalesAnalyzer(filteredData);

    // 3. Update Metric Cards
    document.getElementById('total-revenue').innerText = formatCurrency(analyzer.getTotalRevenue());
    document.getElementById('total-sales').innerText = analyzer.getTotalTransactions();
    document.getElementById('total-items').innerText = analyzer.getTotalItemsSold();
    document.getElementById('average-order').innerText = formatCurrency(analyzer.getAverageOrderValue());
    document.getElementById('yearly-items').innerText = analyzer.getYearlyItemsSold(2023);

    // 4. Render Charts (Chart.js)
    renderMonthlyChart(analyzer.getMonthlyRevenue());
    renderSeasonalChart(analyzer.getSeasonalRevenue());
    renderCategoryChart(analyzer.getCategoryRevenue());

    // 5. Render Top Products Table
    renderTopProductsTable(analyzer.getTopSellingProducts());
}

function renderCategoryChart(categoryData) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    
    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }

    categoryChartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: Object.keys(categoryData),
            datasets: [{
                data: Object.values(categoryData),
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#f8fafc', padding: 20 }
                }
            }
        }
    });
}

function renderMonthlyChart(monthlyData) {
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    const months = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
    
    if (monthlyChartInstance) {
        monthlyChartInstance.destroy();
    }

    monthlyChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Tushum ($)',
                data: monthlyData,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.2)',
                borderWidth: 3,
                pointBackgroundColor: '#8b5cf6',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#8b5cf6',
                fill: true,
                tension: 0.4 // curve
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#94a3b8' }
                }
            }
        }
    });
}

function renderSeasonalChart(seasonalData) {
    const ctx = document.getElementById('seasonalChart').getContext('2d');
    
    if (seasonalChartInstance) {
        seasonalChartInstance.destroy();
    }

    seasonalChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(seasonalData),
            datasets: [{
                data: Object.values(seasonalData),
                backgroundColor: [
                    '#3b82f6', // Qish (Blue)
                    '#10b981', // Bahor (Green)
                    '#f59e0b', // Yoz (Yellow)
                    '#8b5cf6'  // Kuz (Purple)
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#f8fafc', padding: 20 }
                }
            }
        }
    });
}

function renderTopProductsTable(topProducts) {
    const tbody = document.querySelector('#top-products-table tbody');
    tbody.innerHTML = ''; // Clear existing

    topProducts.forEach((prod, index) => {
        // Determine status visually based on rank
        let statusClass = 'status-medium';
        let statusText = 'O\'rtacha';
        
        if (index < 2) {
            statusClass = 'status-high';
            statusText = 'Trendda';
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${prod.name}</strong></td>
            <td>${prod.quantity} dona</td>
            <td>${formatCurrency(prod.revenue)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    fetchSales(); // Fetch from Flask API initially

    document.getElementById('refresh-btn').addEventListener('click', () => {
        // Animate button
        const btn = document.getElementById('refresh-btn');
        btn.style.transform = 'scale(0.95)';
        setTimeout(() => btn.style.transform = 'none', 100);
        
        // Refetch from database
        fetchSales();
    });

    // Filter Logic
    document.getElementById('month-filter').addEventListener('change', (e) => {
        currentMonthFilter = e.target.value;
        renderDashboard();
    });

    // Add Sale Form Logic
    const addSaleForm = document.getElementById('add-sale-form');
    if (addSaleForm) {
        addSaleForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('new-name').value;
            const category = document.getElementById('new-category').value;
            const price = parseFloat(document.getElementById('new-price').value);
            const qty = parseInt(document.getElementById('new-qty').value);
            
            const id = 'TRX-NEW-' + Math.floor(Math.random() * 10000);
            
            // To make sure it shows in the "1 yillik savdo hajmi" which checks for 2023, let's use 2023
            let month = new Date().getMonth();
            if (currentMonthFilter !== 'all') {
                month = parseInt(currentMonthFilter);
            }
            const dateStr = new Date(2023, month, new Date().getDate()).toISOString();
            
            const salePayload = {
                id: id,
                productName: name,
                category: category,
                price: price,
                quantity: qty,
                dateStr: dateStr
            };
            
            // If backend is offline/disabled (Demo mode on GitHub Pages), save in-memory locally
            if (!isBackendOnline) {
                const newSale = new Sale(id, name, category, price, qty, dateStr);
                storeData.addSale(newSale);
                addSaleForm.reset();
                renderDashboard();
                alert("Mahsulot muvaffaqiyatli qo'shildi! (Demo/Offline rejimda ma'lumot xotiraga saqlandi va sahifa yangilandi)");
                return;
            }
            
            try {
                const response = await fetch(API_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(salePayload)
                });
                
                if (response.ok) {
                    // Reset form
                    addSaleForm.reset();
                    
                    // Fetch fresh data
                    await fetchSales();
                    
                    alert("Mahsulot muvaffaqiyatli qo'shildi va Azure SQL bazasiga saqlandi!");
                } else {
                    const err = await response.json();
                    alert("Xatolik yuz berdi: " + (err.error || "Noma'lum xatolik"));
                }
            } catch (error) {
                console.error("Error adding sale:", error);
                alert("Serverga ulanishda xatolik yuz berdi. Server ishlayotganligini tekshiring!");
            }
        });
    }

    // Navigation logic
    document.querySelectorAll('#nav-menu li').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Remove active from all
            document.querySelectorAll('#nav-menu li').forEach(li => li.classList.remove('active'));
            
            // Add active to clicked
            item.classList.add('active');
            
            const tab = item.getAttribute('data-tab');
            
            const metrics = document.getElementById('metrics-section');
            const charts = document.getElementById('charts-section');
            const table = document.getElementById('table-section');
            const settings = document.getElementById('settings-section');
            
            const title = document.querySelector('.page-title');
            const subtitle = document.querySelector('.subtitle');
            
            // Hide all first
            metrics.style.display = 'none';
            charts.style.display = 'none';
            table.style.display = 'none';
            settings.style.display = 'none';
            
            // Show target section and update titles
            if (tab === 'asosiy') {
                metrics.style.display = 'grid';
                charts.style.display = 'grid';
                table.style.display = 'block';
                title.innerText = 'Savdo tahlili paneli';
                subtitle.innerText = 'E-tijorat tizimi uchun OOP asosida yozilgan statistika platformasi.';
            } else if (tab === 'hisobotlar') {
                charts.style.display = 'grid';
                title.innerText = 'Savdo Hisobotlari';
                subtitle.innerText = 'Oylik va mavsumiy savdo grafiklari tahlili.';
            } else if (tab === 'mahsulotlar') {
                table.style.display = 'block';
                title.innerText = 'Mahsulotlar Boshqaruvi';
                subtitle.innerText = 'Tizimdagi barcha sotilgan mahsulotlar ro\'yxati va holati.';
            } else if (tab === 'sozlamalar') {
                settings.style.display = 'block';
                title.innerText = 'Tizim Sozlamalari';
                subtitle.innerText = 'Profil va platforma parametrlarini sozlash.';
            }
        });
    });
});
