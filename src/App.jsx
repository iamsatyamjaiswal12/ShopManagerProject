import { useMemo, useState } from "react";

const initialProducts = [
  { id: 1, name: "Classic Cotton Shirt", category: "Shirts", sku: "SHT-001", stock: 18, price: 1299 },
  { id: 2, name: "Slim Fit Jeans", category: "Jeans", sku: "JNS-014", stock: 7, price: 1899 },
  { id: 3, name: "Summer Dress", category: "Dresses", sku: "DRS-023", stock: 12, price: 2299 },
  { id: 4, name: "Leather Jacket", category: "Outerwear", sku: "JKT-008", stock: 4, price: 4499 },
  { id: 5, name: "Running Sneakers", category: "Footwear", sku: "SHO-031", stock: 25, price: 2799 },
];

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

function App() {
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Shirts",
    sku: "",
    stock: "",
    price: "",
  });

  const categories = ["All", ...new Set(products.map((product) => product.category))];
  const filteredProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          (category === "All" || product.category === category) &&
          `${product.name} ${product.sku}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [products, query, category],
  );

  const totalStock = products.reduce((sum, product) => sum + product.stock, 0);
  const inventoryValue = products.reduce(
    (sum, product) => sum + product.stock * product.price,
    0,
  );
  const lowStock = products.filter((product) => product.stock <= 7).length;

  function addProduct(event) {
    event.preventDefault();
    const stock = Number(form.stock);
    const price = Number(form.price);
    if (!form.name.trim() || !form.sku.trim() || stock < 0 || price < 0) return;

    setProducts((current) => [
      ...current,
      {
        id: Date.now(),
        name: form.name.trim(),
        category: form.category,
        sku: form.sku.trim().toUpperCase(),
        stock,
        price,
      },
    ]);
    setForm({ name: "", category: "Shirts", sku: "", stock: "", price: "" });
    setShowForm(false);
  }

  function adjustStock(id, amount) {
    setProducts((current) =>
      current.map((product) =>
        product.id === id
          ? { ...product, stock: Math.max(0, product.stock + amount) }
          : product,
      ),
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">SM</span>
          <span>Shop Manager</span>
        </div>
        <nav aria-label="Primary navigation">
          <button className="nav-item active" type="button">Dashboard</button>
          <button className="nav-item" type="button">Inventory</button>
          <button className="nav-item" type="button">Sales</button>
          <button className="nav-item" type="button">Customers</button>
          <button className="nav-item" type="button">Reports</button>
        </nav>
        <div className="profile">
          <span className="avatar">SJ</span>
          <div>
            <strong>Store Admin</strong>
            <small>Manager</small>
          </div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">Overview</p>
            <h1>Inventory Dashboard</h1>
          </div>
          <button className="primary-button" type="button" onClick={() => setShowForm(true)}>
            + Add product
          </button>
        </header>

        <section className="stats" aria-label="Inventory summary">
          <article className="stat-card">
            <p>Total products</p>
            <strong>{products.length}</strong>
            <span className="positive">Active inventory</span>
          </article>
          <article className="stat-card">
            <p>Units in stock</p>
            <strong>{totalStock}</strong>
            <span>Across all categories</span>
          </article>
          <article className="stat-card">
            <p>Inventory value</p>
            <strong>{formatCurrency(inventoryValue)}</strong>
            <span>Retail value</span>
          </article>
          <article className="stat-card alert">
            <p>Low stock items</p>
            <strong>{lowStock}</strong>
            <span>Need restocking</span>
          </article>
        </section>

        <section className="inventory-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Stock</p>
              <h2>Product inventory</h2>
            </div>
            <div className="filters">
              <input
                aria-label="Search products"
                type="search"
                placeholder="Search name or SKU"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th aria-label="Actions"></th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="product-name">
                        <span className="product-icon">{product.name.charAt(0)}</span>
                        <div>
                          <strong>{product.name}</strong>
                          <small>{product.sku}</small>
                        </div>
                      </div>
                    </td>
                    <td>{product.category}</td>
                    <td>{product.stock} units</td>
                    <td>{formatCurrency(product.price)}</td>
                    <td>
                      <span className={`status ${product.stock <= 7 ? "low" : "healthy"}`}>
                        {product.stock <= 7 ? "Low stock" : "In stock"}
                      </span>
                    </td>
                    <td>
                      <div className="stock-actions">
                        <button type="button" onClick={() => adjustStock(product.id, -1)} aria-label={`Remove one ${product.name}`}>−</button>
                        <button type="button" onClick={() => adjustStock(product.id, 1)} aria-label={`Add one ${product.name}`}>+</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredProducts.length === 0 && (
              <div className="empty-state">No products match your filters.</div>
            )}
          </div>
        </section>
      </main>

      {showForm && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowForm(false)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-product-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="add-product-title">Add product</h2>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={addProduct}>
              <label>
                Product name
                <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </label>
              <div className="form-row">
                <label>
                  Category
                  <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                    {categories.filter((item) => item !== "All").map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label>
                  SKU
                  <input required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Stock
                  <input required type="number" min="0" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
                </label>
                <label>
                  Price
                  <input required type="number" min="0" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary-button">Add product</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
