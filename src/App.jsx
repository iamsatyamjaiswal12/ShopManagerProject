import { useCallback, useEffect, useMemo, useState } from "react";
import { hasSupabaseConfig, supabase } from "./lib/supabase";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

const previewProducts = [
  { id: "demo-1", name: "Classic Cotton Shirt", category: "Shirts", sku: "SHT-001", stock: 18, price: 1299 },
  { id: "demo-2", name: "Slim Fit Jeans", category: "Jeans", sku: "JNS-014", stock: 7, price: 1899 },
  { id: "demo-3", name: "Summer Dress", category: "Dresses", sku: "DRS-023", stock: 12, price: 2299 },
  { id: "demo-4", name: "Leather Jacket", category: "Outerwear", sku: "JKT-008", stock: 4, price: 4499 },
  { id: "demo-5", name: "Running Sneakers", category: "Footwear", sku: "SHO-031", stock: 25, price: 2799 },
];

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const previewMode = new URLSearchParams(window.location.search).get("preview") === "1";

  useEffect(() => {
    if (previewMode) {
      setAuthLoading(false);
      return undefined;
    }
    if (!hasSupabaseConfig) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthError("");
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [previewMode]);

  if (previewMode) {
    return (
      <InventoryDashboard
        user={{ email: "Preview mode" }}
        previewMode
      />
    );
  }

  if (!hasSupabaseConfig) {
    return (
      <StatusScreen
        title="Supabase setup required"
        message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment, then restart the app."
      />
    );
  }

  if (authLoading) return <StatusScreen title="Loading Shop Manager…" />;

  if (!session) {
    return <LoginScreen onError={authError} />;
  }

  return (
    <InventoryDashboard
      key={session.user.id}
      user={session.user}
      onSignOut={async () => {
        const { error } = await supabase.auth.signOut();
        return error?.message ?? "";
      }}
    />
  );
}

function StatusScreen({ title, message }) {
  return (
    <main className="standalone-screen">
      <section className="standalone-card">
        <span className="brand-mark">SM</span>
        <h1>{title}</h1>
        {message && <p>{message}</p>}
      </section>
    </main>
  );
}

function LoginScreen({ onError }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(onError);
  const [submitting, setSubmitting] = useState(false);

  async function signIn(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInError) {
      setError(signInError.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="standalone-screen">
      <section className="login-card">
        <span className="brand-mark">SM</span>
        <p className="eyebrow">Shop Manager</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in with your shop account to continue.</p>
        <form onSubmit={signIn}>
          <label>
            Email
            <input
              autoComplete="username"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="primary-button full-width" type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}

function InventoryDashboard({ user, onSignOut, previewMode = false }) {
  const [role, setRole] = useState(previewMode ? "admin" : null);
  const [products, setProducts] = useState(previewMode ? previewProducts : []);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [loadingRole, setLoadingRole] = useState(!previewMode);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    category: "",
    sku: "",
    stock: "",
    price: "",
  });

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setLoadFailed(false);
    setError("");
    const { data, error: loadError } = await supabase
      .from("products")
      .select("id, name, category, sku, stock, price, created_at")
      .order("name", { ascending: true });

    if (loadError) {
      setError(`Could not load products: ${loadError.message}`);
      setLoadFailed(true);
    } else {
      setProducts(data ?? []);
    }
    setLoadingProducts(false);
  }, []);

  useEffect(() => {
    if (previewMode) return undefined;
    let active = true;
    async function loadRole() {
      const { data, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      if (roleError) {
        setError(`Could not verify your account role: ${roleError.message}`);
        setRole("unassigned");
      } else if (data?.role !== "admin" && data?.role !== "staff") {
        setRole("unassigned");
      } else {
        setRole(data.role);
      }
      setLoadingRole(false);
    }
    loadRole();
    return () => {
      active = false;
    };
  }, [user.id, previewMode]);

  useEffect(() => {
    if (!previewMode && (role === "admin" || role === "staff")) loadProducts();
  }, [role, loadProducts, previewMode]);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((product) => product.category))],
    [products],
  );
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
    (sum, product) => sum + product.stock * Number(product.price),
    0,
  );
  const lowStock = products.filter((product) => product.stock <= 7).length;

  async function addProduct(event) {
    event.preventDefault();
    setError("");
    const openingStock = Number(form.stock);
    const price = Number(form.price);
    if (!form.name.trim() || !form.category.trim() || !form.sku.trim()) {
      setError("Enter a product name, category, and SKU.");
      return;
    }
    if (!Number.isInteger(openingStock) || openingStock < 0 || !Number.isFinite(price) || price < 0) {
      setError("Stock must be a non-negative whole number and price must be non-negative.");
      return;
    }

    if (previewMode) {
      const demoProduct = {
        id: crypto.randomUUID(),
        name: form.name.trim(),
        category: form.category.trim(),
        sku: form.sku.trim().toUpperCase(),
        stock: openingStock,
        price,
      };
      setProducts((current) => [...current, demoProduct].sort((a, b) => a.name.localeCompare(b.name)));
      setForm({ name: "", category: "", sku: "", stock: "", price: "" });
      setShowForm(false);
      return;
    }

    setSavingProduct(true);
    const { data, error: insertError } = await supabase.rpc("create_product", {
      p_name: form.name.trim(),
      p_category: form.category.trim(),
      p_sku: form.sku.trim().toUpperCase(),
      p_price: price,
      p_opening_stock: openingStock,
    });

    if (insertError) {
      setError(`Could not add product: ${insertError.message}`);
      setSavingProduct(false);
      return;
    }
    setProducts((current) => [...current, data].sort((a, b) => a.name.localeCompare(b.name)));
    setForm({ name: "", category: "", sku: "", stock: "", price: "" });
    setShowForm(false);
    setSavingProduct(false);
  }

  async function adjustStock(product, change) {
    setError("");
    if (previewMode) {
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, stock: Math.max(0, item.stock + change) }
            : item,
        ),
      );
      return;
    }

    const { error: stockError } = await supabase.rpc("adjust_product_stock", {
      p_product_id: product.id,
      p_change: change,
      p_reason: change > 0 ? "Manual stock addition" : "Manual stock removal",
    });
    if (stockError) {
      setError(`Could not update stock: ${stockError.message}`);
      return;
    }
    await loadProducts();
  }

  async function handleSignOut() {
    setError("");
    const signOutError = await onSignOut();
    if (signOutError) setError(`Could not sign out: ${signOutError}`);
  }

  if (loadingRole) return <StatusScreen title="Checking your shop access…" />;

  if (role === "unassigned") {
    return (
      <main className="standalone-screen">
        <section className="standalone-card">
          <span className="brand-mark">SM</span>
          <h1>Shop access not assigned</h1>
          <p>{error || "Ask a shop administrator to assign your account the admin or staff role."}</p>
          <button className="secondary-button" type="button" onClick={handleSignOut}>Sign out</button>
        </section>
      </main>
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
          <a className="nav-item active" href="#inventory">
            <span className="nav-symbol" aria-hidden="true">I</span>
            <span className="nav-label">Inventory</span>
          </a>
        </nav>
        <div className="profile">
          <span className="avatar">{(user.email ?? "U").charAt(0).toUpperCase()}</span>
          <div className="profile-info">
            <strong>{user.email}</strong>
            <small>{role === "admin" ? "Administrator" : "Staff"}</small>
          </div>
          {!previewMode && (
            <button className="sign-out-button" type="button" onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">Overview</p>
            <h1>Inventory Dashboard</h1>
          </div>
          {previewMode && <span className="preview-badge">Frontend preview</span>}
          {role === "admin" && (
            <button className="primary-button" type="button" onClick={() => setShowForm(true)}>
              + Add product
            </button>
          )}
          {!previewMode && (
            <button className="mobile-sign-out" type="button" onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </header>

        {previewMode && (
          <div className="preview-notice" role="status">
            Demo only: sample data and edits are temporary and are not saved.
          </div>
        )}
        {error && <div className="error-banner" role="alert">{error}</div>}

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

        <section className="inventory-panel" id="inventory">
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
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {!loadingProducts && filteredProducts.map((product) => (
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
                    <td>{formatCurrency(Number(product.price))}</td>
                    <td>
                      <span className={`status ${product.stock <= 7 ? "low" : "healthy"}`}>
                        {product.stock <= 7 ? "Low stock" : "In stock"}
                      </span>
                    </td>
                    <td>
                      <div className="stock-actions">
                        <button
                          type="button"
                          disabled={product.stock <= 0}
                          onClick={() => adjustStock(product, -1)}
                          aria-label={`Remove one ${product.name}`}
                        >−</button>
                        <button
                          type="button"
                          onClick={() => adjustStock(product, 1)}
                          aria-label={`Add one ${product.name}`}
                        >+</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loadingProducts && <div className="empty-state">Loading products…</div>}
            {!loadingProducts && !loadFailed && filteredProducts.length === 0 && (
              <div className="empty-state">
                {products.length === 0
                  ? "No products yet. An administrator can add the first product."
                  : "No products match your filters."}
              </div>
            )}
            {loadFailed && (
              <div className="empty-state">
                Product data is unavailable.
                <button className="retry-button" type="button" onClick={loadProducts}>Retry</button>
              </div>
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
                <input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </label>
              <div className="form-row">
                <label>
                  Category
                  <input required maxLength={80} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
                </label>
                <label>
                  SKU
                  <input required maxLength={48} value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Opening stock
                  <input required type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
                </label>
                <label>
                  Price (INR)
                  <input required type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={savingProduct}>
                  {savingProduct ? "Adding…" : "Add product"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
