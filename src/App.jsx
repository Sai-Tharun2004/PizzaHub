
import React, { useState, useEffect, useRef } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
  useSearchParams
} from "react-router-dom";
import { pizzas } from "./data";
import pizzaMaking from "./assets/pizza-making.gif";
import pizzaReady from "./assets/pizza-ready.webp";

const money = n => `₹${n}`;

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

const productReviewKey = (email, orderId, productId) => JSON.stringify([String(email || "").toLowerCase(), String(orderId), String(productId)]);

function App() {
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);

  // Editable menu products saved in localStorage
  const [products, setProductsState] = useState(() =>
    readStorage("pizzahub_products", pizzas).map(product => ({
      ...product,
      isAvailable: product.isAvailable !== false
    }))
  );

  const [orders, setOrdersState] = useState(() =>
    readStorage("pizzahub_orders", [])
  );

  // Customer reviews are stored locally and moderated by the admin.
  const [reviews, setReviewsState] = useState(() =>
    readStorage("pizzahub_reviews", [])
  );

  const setReviews = updater => {
    setReviewsState(old => {
      const updated = typeof updater === "function" ? updater(old) : updater;
      localStorage.setItem("pizzahub_reviews", JSON.stringify(updated));
      return updated;
    });
  };

  // One submission per customer, order and product, even after admin deletion.
  const [reviewedOrderKeys, setReviewedOrderKeysState] = useState(() => {
    const saved = readStorage("pizzahub_reviewed_products", []);
    const existing = readStorage("pizzahub_reviews", [])
      .filter(review => review.productId != null)
      .map(review => productReviewKey(review.customerEmail, review.orderId, review.productId));
    return [...new Set([...saved, ...existing])];
  });

  const markOrderReviewed = review => {
    const order = orders.find(o => String(o.id) === String(review.orderId) && o.customerEmail === user?.email);
    if (!order || order.status !== "Delivered" || review.customerEmail !== user?.email ||
        !(order.items || []).some(item => String(item.id) === String(review.productId))) return;
    const key = productReviewKey(review.customerEmail, review.orderId, review.productId);
    const savedKeys = [...new Set([...reviewedOrderKeys, ...readStorage("pizzahub_reviewed_products", [])])];
    if (savedKeys.includes(key)) return;
    const updatedKeys = [...savedKeys, key];
    localStorage.setItem("pizzahub_reviewed_products", JSON.stringify(updatedKeys));
    setReviewedOrderKeysState(updatedKeys);
    setReviews(old => old.some(r => r.productId != null && productReviewKey(r.customerEmail, r.orderId, r.productId) === key) ? old : [...old, review]);
  };

  const [addressBook, setAddressBook] = useState(() =>
    readStorage("pizzahub_addresses", {})
  );

  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const [user, setUser] = useState(() => {
    const savedUser = readStorage("pizzahub_user", null);

    return savedUser
      ? { ...savedUser, role: savedUser.role || "user" }
      : null;
  });

  const userAddresses = user
    ? addressBook[user.email] || []
    : [];

  // Save orders
  const setOrders = updater => {
    setOrdersState(old => {
      const updated =
        typeof updater === "function" ? updater(old) : updater;

      localStorage.setItem(
        "pizzahub_orders",
        JSON.stringify(updated)
      );

      return updated;
    });
  };

  // Save addresses separately for each account
  const updateAddresses = (email, updatedAddresses) => {
    setAddressBook(old => {
      const updated = {
        ...old,
        [email]: updatedAddresses
      };

      localStorage.setItem(
        "pizzahub_addresses",
        JSON.stringify(updated)
      );

      return updated;
    });
  };

  // Update menu price or availability from the Admin Dashboard
  const updateProduct = (id, changes) => {
    setProductsState(old => {
      const updated = old.map(product =>
        product.id === id
          ? { ...product, ...changes }
          : product
      );

      localStorage.setItem(
        "pizzahub_products",
        JSON.stringify(updated)
      );

      return updated;
    });

    // Keep cart and wishlist copies in sync with the latest product data
    setCart(old =>
      old.map(item =>
        item.id === id ? { ...item, ...changes } : item
      )
    );

    setWishlist(old =>
      old.map(item =>
        item.id === id ? { ...item, ...changes } : item
      )
    );
  };

  // Add a new menu product from the Admin Dashboard
  const addProduct = productDetails => {
    setProductsState(old => {
      const nextId = old.length
        ? Math.max(...old.map(product => Number(product.id) || 0)) + 1
        : 1;

      const newProduct = {
        ...productDetails,
        id: nextId,
        isAvailable: true,
        isNew: true
      };

      const updated = [...old, newProduct];
      localStorage.setItem("pizzahub_products", JSON.stringify(updated));
      return updated;
    });
  };

  // Delete a product and remove it from active customer lists
  const deleteProduct = id => {
    setProductsState(old => {
      const updated = old.filter(product => product.id !== id);
      localStorage.setItem("pizzahub_products", JSON.stringify(updated));
      return updated;
    });

    setCart(old => old.filter(item => item.id !== id));
    setWishlist(old => old.filter(item => item.id !== id));
  };

  const add = pizza => {
    if (pizza.isAvailable === false) return;

    setCart(old => {
      const found = old.find(x => x.id === pizza.id);

      return found
        ? old.map(x =>
            x.id === pizza.id
              ? { ...x, qty: x.qty + 1 }
              : x
          )
        : [...old, { ...pizza, qty: 1 }];
    });
  };

  const changeQty = (id, delta) => {
    setCart(old =>
      old
        .map(x =>
          x.id === id
            ? { ...x, qty: x.qty + delta }
            : x
        )
        .filter(x => x.qty > 0)
    );
  };

  const toggleWish = pizza => {
    setWishlist(old =>
      old.some(x => x.id === pizza.id)
        ? old.filter(x => x.id !== pizza.id)
        : [...old, pizza]
    );
  };

  // LOGIN
  const handleLogin = loggedInUser => {
    const updatedUser = {
      ...loggedInUser,
      role: loggedInUser.role || "user"
    };

    setUser(updatedUser);

    localStorage.setItem(
      "pizzahub_user",
      JSON.stringify(updatedUser)
    );
  };

  // LOGOUT
  const handleLogout = () => {
    setUser(null);
    setCart([]);
    setWishlist([]);
    setAppliedCoupon(null);

    localStorage.removeItem("pizzahub_user");
  };

  // UPDATE PROFILE
  const handleUpdateProfile = updatedUser => {
    setUser(updatedUser);

    localStorage.setItem(
      "pizzahub_user",
      JSON.stringify(updatedUser)
    );
  };

  const count = cart.reduce((s, x) => s + x.qty, 0);

  const shared = {
    cart,
    wishlist,
    orders,
    reviews,
    setReviews,
    add,
    changeQty,
    toggleWish,
    setCart,
    setOrders,
    appliedCoupon,
    setAppliedCoupon,
    products,
    addProduct,
    deleteProduct
  };

  return (
    <>
      <Header
        count={count}
        wishlistCount={wishlist.length}
        user={user}
        onLogout={handleLogout}
      />

      <Routes>

        {/* HOME */}
        <Route
          path="/"
          element={
            user?.role === "admin"
              ? <Navigate to="/admin" replace />
              : <Home {...shared} />
          }
        />

        {/* MENU */}
        <Route
          path="/menu"
          element={
            user?.role === "admin"
              ? <Navigate to="/admin" replace />
              : <Menu {...shared} />
          }
        />

        {/* LOGIN */}
        <Route
          path="/login"
          element={
            user ? (
              <Navigate
                to={user.role === "admin" ? "/admin" : "/"}
                replace
              />
            ) : (
              <Login onLogin={handleLogin} />
            )
          }
        />

        {/* PIZZA DETAILS */}
        <Route
          path="/pizza/:id"
          element={
            user?.role === "admin"
              ? <Navigate to="/admin" replace />
              : <Details {...shared} />
          }
        />

        {/* CUSTOMER CART */}
        <Route
          path="/cart"
          element={
            <RequireRole user={user} role="user">
              <Cart {...shared} />
            </RequireRole>
          }
        />

        {/* CUSTOMER WISHLIST */}
        <Route
          path="/wishlist"
          element={
            <RequireRole user={user} role="user">
              <Wishlist {...shared} />
            </RequireRole>
          }
        />

        {/* CUSTOMER PROFILE */}
        <Route
          path="/profile"
          element={
            <RequireRole user={user} role="user">
              <Profile
                user={user}
                onUpdateProfile={handleUpdateProfile}
                addresses={userAddresses}
                onUpdateAddresses={updated =>
                  updateAddresses(user.email, updated)
                }
              />
            </RequireRole>
          }
        />

        {/* CUSTOMER CHECKOUT */}
        <Route
          path="/checkout"
          element={
            <RequireRole user={user} role="user">
              <Checkout
                {...shared}
                user={user}
                addresses={userAddresses}
              />
            </RequireRole>
          }
        />

        {/* CUSTOMER ORDERS */}
<Route
  path="/orders"
  element={
    <RequireRole user={user} role="user">
      <Orders
        orders={orders.filter(
          order => user && order.customerEmail === user.email
        )}
        reviews={reviews}
        reviewedOrderKeys={reviewedOrderKeys}
        onSubmitReview={markOrderReviewed}
        user={user}
      />
    </RequireRole>
  }
/>

        {/* CUSTOMER REVIEWS */}
        <Route
          path="/reviews"
          element={
            user?.role === "admin"
              ? <Navigate to="/admin" replace />
              : <ReviewsPage reviews={reviews} />
          }
        />

        {/* ADMIN DASHBOARD */}
        <Route
          path="/admin"
          element={
            <RequireRole user={user} role="admin">
              <Admin
                cart={cart}
                orders={orders}
                wishlist={wishlist}
                setOrders={setOrders}
                products={products}
                updateProduct={updateProduct}
                addProduct={addProduct}
                deleteProduct={deleteProduct}
                reviews={reviews}
                setReviews={setReviews}
              />
            </RequireRole>
          }
        />

        {/* UNKNOWN ROUTES */}
        <Route
          path="*"
          element={
            <Navigate
              to={user?.role === "admin" ? "/admin" : "/"}
              replace
            />
          }
        />

      </Routes>

      {user?.role !== "admin" && <Footer />}
    </>
  );
}


// ROLE PROTECTION
function RequireRole({ user, role, children }) {
  const location = useLocation();

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  if (user.role !== role) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin" : "/"}
        replace
      />
    );
  }

  return children;
}


// HEADER
function Header({ count, wishlistCount, user, onLogout }) {
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = useNavigate();

  const logout = () => {
    onLogout();
    setAccountOpen(false);
    navigate("/login", { replace: true });
  };

  return (
    <header className="header">
      <div className="nav wrap">

        <Link
          className="logo"
          to={user?.role === "admin" ? "/admin" : "/"}
        >
          <span className="logo-mark">🍕</span>
          Pizza<span>Hub</span>
        </Link>

        {user?.role === "admin" ? (

          /* ADMIN NAVIGATION */
          <>
            <nav>
              <NavLink to="/admin">Dashboard</NavLink>
            </nav>

            <div className="nav-actions">
              <span className="admin-nav-label">
                🛡️ Admin
              </span>

              <button
                type="button"
                className="login-link"
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </>

        ) : (

          /* CUSTOMER NAVIGATION */
          <>
            <nav>
              <NavLink to="/">Home</NavLink>
              <NavLink to="/menu">Menu</NavLink>

              {user && (
                <NavLink to="/orders">My Orders</NavLink>
              )}
              {user && <NavLink to="/reviews">Reviews</NavLink>}
            </nav>

            <div className="nav-actions">

              <Link className="icon-link" to="/wishlist">
                ♡ <small>Wishlist</small>
                <b className="count-badge">{wishlistCount}</b>
              </Link>

              <Link className="cart-link" to="/cart">
                Cart <b>{count}</b>
              </Link>

              {user ? (
                <div className="account-wrapper">

                  <button
                    type="button"
                    className="account-link"
                    onClick={() => setAccountOpen(!accountOpen)}
                  >
                    <span className="account-icon">👤</span>
                    <span>My Account</span>
                  </button>

                  {accountOpen && (
                    <div className="account-dropdown">

                      <Link
                        to="/profile"
                        onClick={() => setAccountOpen(false)}
                      >
                        My Profile
                      </Link>

                      <Link
                        to="/orders"
                        onClick={() => setAccountOpen(false)}
                      >
                        My Orders
                      </Link>

                      <button type="button" onClick={logout}>
                        Logout
                      </button>

                    </div>
                  )}

                </div>
              ) : (
                <Link className="login-link" to="/login">
                  👤 Login
                </Link>
              )}

            </div>
          </>
        )}

      </div>
    </header>
  );
}


// FOOTER
function Footer() {
  return (
    <footer>
      <div className="wrap footer-inner">

        <div>
          <Link className="logo" to="/">
            🍕 Pizza<span>Hub</span>
          </Link>
          <p>Freshly baked happiness, delivered to your door.</p>
        </div>

        <div>
          <b>Explore</b>
          <Link to="/menu">Our menu</Link>
          <Link to="/orders">Track orders</Link>
        </div>

        <div>
          <b>Contact</b>
          <span>Customer support</span>
          <span>10 AM – 11 PM</span>
        </div>

      </div>

      <div className="copyright">
        © 2026 PizzaHub. All rights reserved.
      </div>
    </footer>
  );
}


// PIZZA CARD
function PizzaCard({
  pizza,
  add,
  changeQty,
  toggleWish,
  wishlist,
  cart = []
}) {
  const liked = wishlist?.some(x => x.id === pizza.id);
  const cartItem = cart.find(x => x.id === pizza.id);
  const qty = cartItem ? cartItem.qty : 0;

  return (
    <article className="pizza-card">

      <div className="pizza-photo">
        <img src={pizza.image} alt={pizza.name} />

        <span className="tag">{pizza.tag}</span>

        {pizza.isAvailable === false && (
          <span className="pizza-stock-badge">Out of Stock</span>
        )}

        <button
          type="button"
          className={`heart ${liked ? "liked" : ""}`}
          onClick={() => toggleWish(pizza)}
          aria-label="Add to wishlist"
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>

      <div className="pizza-info">

        <div className="name-row">
          <h3>{pizza.name}</h3>
          <span className="rating">★ {pizza.rating}</span>
        </div>

        <p>{pizza.desc}</p>

        <div className="card-bottom">
          <b>{money(pizza.price)}</b>

          <div>
            <Link
              className="view-btn"
              to={`/pizza/${pizza.id}`}
            >
              Details
            </Link>

            {pizza.isAvailable === false ? (
              <button type="button" className="add-btn" disabled>
                Out of Stock
              </button>
            ) : qty === 0 ? (
              <button
                type="button"
                className="add-btn"
                onClick={() => add(pizza)}
              >
                + Add
              </button>
            ) : (
              <div className="quantity card-quantity">
                <button
                  type="button"
                  onClick={() => changeQty(pizza.id, -1)}
                >
                  −
                </button>

                {qty}

                <button
                  type="button"
                  onClick={() => changeQty(pizza.id, 1)}
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}


// SECTION TITLE
function SectionTitle({ eyebrow, title, sub }) {
  return (
    <div className="section-title">
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}


// SCROLL REVEAL ANIMATION
function Reveal({ children, className = "", as = "div" }) {
  const revealRef = useRef(null);
  const Tag = as;

  useEffect(() => {
    const element = revealRef.current;

    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.classList.add("is-visible");
          observer.unobserve(element);
        }
      },
      {
        threshold: 0.15
      }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={revealRef} className={`reveal ${className}`}>
      {children}
    </Tag>
  );
}


// HOME
function Home(props) {
  const products = props.products || pizzas;

  const categories = [
    { name: "All items", value: "All", emoji: "🍕" },
    { name: "Veg Pizza", value: "Veg", emoji: "🥦" },
    { name: "Non-Veg", value: "Non-Veg", emoji: "🍗" },
    { name: "Cheese Burst", value: "Cheese Burst", emoji: "🧀" },
    { name: "Sides", value: "Sides", emoji: "🍟" },
    { name: "Beverages", value: "Beverages", emoji: "🥤" }
  ];

  return (
    <main>

      <section className="hero pizza-film-hero">
        <div className="wrap hero-grid">

          <div className="hero-copy">
            <span className="eyebrow">
              HOT • FRESH • DELICIOUS
            </span>

            <h1>
              Good times
              <br />
              are <em>pizza</em> times.
            </h1>

            <p>
              Hand-tossed, oven-fresh pizzas made with
              the ingredients you love.
            </p>

            <div className="hero-buttons">
              <Link className="primary-btn" to="/menu">
                Explore menu <span>→</span>
              </Link>

              <span className="delivery-note">
                ⚡ Fast delivery · Freshly baked
              </span>
            </div>
          </div>

          <div className="hero-image pizza-film">
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet={pizzaReady} />
              <img src={pizzaMaking} alt="Fresh pizza dough topped with sauce, mozzarella and vegetables, then baked in a wood-fired oven." />
            </picture>
            <div className="pizza-film-caption"><span>FROM DOUGH TO DELICIOUS</span><span>Fresh from the oven</span></div>
          </div>

        </div>
      </section>

      <Reveal as="section" className="wrap category-section">
        <SectionTitle
          eyebrow="WHAT ARE YOU CRAVING?"
          title="Explore our menu"
        />

        <div className="categories">
          {categories.map(c => (
            <Link
              to={`/menu?category=${encodeURIComponent(c.value)}`}
              className="category"
              key={c.value}
            >
              <span>{c.emoji}</span>
              <b>{c.name}</b>
            </Link>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" className="popular">
        <div className="wrap">

          <SectionTitle
            eyebrow="CUSTOMER FAVOURITES"
            title="Popular pizzas"
            sub="The crowd-pleasers you’ll keep coming back for."
          />

          <div className="pizza-grid">
            {products.slice(0, 3).map(p => (
              <PizzaCard
                key={p.id}
                pizza={p}
                {...props}
              />
            ))}
          </div>

          <div className="center">
            <Link className="outline-btn" to="/menu">
              View full menu →
            </Link>
          </div>

        </div>
      </Reveal>

      {products.some(product => product.isNew) && (
        <Reveal as="section" className="popular new-arrivals-section">
          <div className="wrap">
            <SectionTitle
              eyebrow="JUST ADDED"
              title="New arrivals"
              sub="Discover the latest additions to the PizzaHub menu."
            />
            <div className="pizza-grid">
              {products.filter(product => product.isNew).map(product => (
                <PizzaCard
                  key={product.id}
                  pizza={product}
                  {...props}
                />
              ))}
            </div>
          </div>
        </Reveal>
      )}

      <Reveal as="section" className="offer-strip wrap">
        <span>🍕</span>

        <div>
          <b>A little more joy in every slice.</b>
          <p>
            Order your favourites today and make it a pizza night.
          </p>
        </div>

        <Link className="primary-btn" to="/menu">
          Order now
        </Link>
      </Reveal>

    </main>
  );
}


// MENU
function Menu(props) {
  const products = props.products || pizzas;
  const [searchParams] = useSearchParams();

  const initialCategory = searchParams.get("category") || "All";

  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");

  const categories = [
    "All",
    "Veg",
    "Non-Veg",
    "Cheese Burst",
    "Sides",
    "Beverages"
  ];

  let list = products.filter(p =>
    (category === "All" || p.category === category) &&
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  if (sort === "low") {
    list = [...list].sort((a, b) => a.price - b.price);
  }

  if (sort === "high") {
    list = [...list].sort((a, b) => b.price - a.price);
  }

  if (sort === "rating") {
    list = [...list].sort((a, b) => b.rating - a.rating);
  }

  return (
    <main className="page wrap">

      <SectionTitle
        eyebrow="THE PIZZAHUB COLLECTION"
        title="Find your perfect slice"
        sub="Freshly prepared favourites, made just the way you like."
      />

      <div className="menu-tools">

        <div className="chips">
          {categories.map(c => (
            <button
              type="button"
              className={category === c ? "chip active" : "chip"}
              onClick={() => setCategory(c)}
              key={c}
            >
              {c === "All" ? "All items" : c}
            </button>
          ))}
        </div>

        <input
          className="search"
          placeholder="Search menu..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
        >
          <option value="featured">Sort: Featured</option>
          <option value="low">Price: Low to high</option>
          <option value="high">Price: High to low</option>
          <option value="rating">Rating: Highest to lowest</option>
        </select>

      </div>

      <div className="pizza-grid">
        {list.map(p => (
          <PizzaCard
            key={p.id}
            pizza={p}
            {...props}
          />
        ))}
      </div>

      {!list.length && (
        <p className="empty">
          No products found. Try another search.
        </p>
      )}

    </main>
  );
}


// LOGIN AND REGISTER
function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("user");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from
    ? location.state.from.pathname +
      (location.state.from.search || "") +
      (location.state.from.hash || "")
    : "/";

  const handleSubmit = e => {
    e.preventDefault();

    setMessage("");
    setError(false);

    const cleanEmail = email.trim().toLowerCase();
    const users = readStorage("pizzahub_users", []);

    // ADMIN LOGIN
    if (role === "admin") {
      if (
        cleanEmail === "admin@pizzahub.com" &&
        password.trim() === "Admin@123"
      ) {
        onLogin({
          name: "PizzaHub Admin",
          email: cleanEmail,
          role: "admin"
        });

        navigate("/admin", { replace: true });
        return;
      }

      setError(true);
      setMessage("Invalid admin email or password.");
      return;
    }

    // USER REGISTRATION
    if (mode === "register") {
      if (users.some(u => u.email === cleanEmail)) {
        setError(true);
        setMessage("This email is already registered. Please login.");
        return;
      }

      const newUser = {
        name: name.trim(),
        email: cleanEmail,
        password,
        phone: ""
      };

      localStorage.setItem(
        "pizzahub_users",
        JSON.stringify([...users, newUser])
      );

      onLogin({
        name: newUser.name,
        email: newUser.email,
        phone: "",
        role: "user"
      });

      navigate(
        redirectTo.startsWith("/admin") ? "/" : redirectTo,
        { replace: true }
      );

    } else {

      // USER LOGIN
      const existingUser = users.find(
        u =>
          u.email === cleanEmail &&
          u.password === password
      );

      if (!existingUser) {
        setError(true);
        setMessage("Invalid email or password. Please try again.");
        return;
      }

      onLogin({
        name: existingUser.name,
        email: existingUser.email,
        phone: existingUser.phone || "",
        role: "user"
      });

      navigate(
        redirectTo.startsWith("/admin") ? "/" : redirectTo,
        { replace: true }
      );
    }
  };

  const changeRole = selectedRole => {
    setRole(selectedRole);
    setMode("login");
    setMessage("");
    setError(false);
    setPassword("");
  };

  return (
    <main className="auth-page">

      <div className="auth-art">
        <span>🍕</span>

        <h2>
          Your next favourite
          <br />
          pizza is one click away.
        </h2>

        <p>
          Sign in to order faster and keep track of every cheesy moment.
        </p>
      </div>

      <form className="auth-card" onSubmit={handleSubmit}>

        {/* USER / ADMIN SELECTOR */}
        <div className="auth-role-selector">

          <button
            type="button"
            className={role === "user" ? "active" : ""}
            onClick={() => changeRole("user")}
          >
            👤 User
          </button>

          <button
            type="button"
            className={role === "admin" ? "active" : ""}
            onClick={() => changeRole("admin")}
          >
            🛡️ Admin
          </button>

        </div>

        {/* USER LOGIN / REGISTER TABS */}
        {role === "user" && (
          <div className="auth-tabs">

            <button
              type="button"
              className={mode === "login" ? "selected" : ""}
              onClick={() => {
                setMode("login");
                setMessage("");
                setError(false);
              }}
            >
              Login
            </button>

            <button
              type="button"
              className={mode === "register" ? "selected" : ""}
              onClick={() => {
                setMode("register");
                setMessage("");
                setError(false);
              }}
            >
              Create account
            </button>

          </div>
        )}

        <h2>
          {role === "admin"
            ? "Admin Login"
            : mode === "login"
            ? "Welcome back!"
            : "Create your account"}
        </h2>

        <p className="muted">
          {role === "admin"
            ? "Sign in to manage your PizzaHub store."
            : "Enter your details to continue."}
        </p>

        {role === "user" && mode === "register" && (
          <label>
            Full name
            <input
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name"
            />
          </label>
        )}

        <label>
          Email address
          <input
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>

        <label>
  Password

  <div className="password-input-wrapper">
    <input
      type={showPassword ? "text" : "password"}
      required
      minLength="6"
      value={password}
      onChange={e => setPassword(e.target.value)}
      placeholder="Enter your password"
    />

    <button
      type="button"
      className="password-toggle"
      onClick={() => setShowPassword(!showPassword)}
      aria-label={showPassword ? "Hide password" : "Show password"}
    >
      {showPassword ? "🙈" : "👁️"}
    </button>
  </div>
</label>

        {message && (
          <p className={error ? "auth-error" : "auth-success"}>
            {message}
          </p>
        )}

        <button type="submit" className="primary-btn full">
          {role === "admin"
            ? "Login as Admin"
            : mode === "login"
            ? "Login"
            : "Create account"}
        </button>



      </form>
    </main>
  );
}


// PROFILE
function Profile({
  user,
  onUpdateProfile,
  addresses,
  onUpdateAddresses
}) {
  const [name, setName] = useState(user.name || "");
  const [email] = useState(user.email || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [message, setMessage] = useState("");

  const [addressForm, setAddressForm] = useState({
    id: null,
    label: "Home",
    fullAddress: "",
    city: "",
    pincode: "",
    phone: user.phone || ""
  });

  const [editingAddress, setEditingAddress] = useState(false);

  const initials = (name || "User")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join("");

  const handleSubmit = e => {
    e.preventDefault();

    onUpdateProfile({
      ...user,
      name: name.trim(),
      email,
      phone: phone.trim()
    });

    setMessage("Profile updated successfully!");
    setTimeout(() => setMessage(""), 3000);
  };

  const saveAddress = e => {
    e.preventDefault();

    const updatedAddress = {
      ...addressForm,
      id: addressForm.id || Date.now(),
      isDefault: addresses.length === 0
        ? true
        : addressForm.isDefault || false
    };

    const updated = addressForm.id
      ? addresses.map(a =>
          a.id === addressForm.id ? updatedAddress : a
        )
      : [...addresses, updatedAddress];

    onUpdateAddresses(updated);

    setAddressForm({
      id: null,
      label: "Home",
      fullAddress: "",
      city: "",
      pincode: "",
      phone: user.phone || ""
    });

    setEditingAddress(false);
  };

  const editAddress = address => {
    setAddressForm({ ...address });
    setEditingAddress(true);
  };

  const deleteAddress = id => {
    const updated = addresses.filter(a => a.id !== id);

    if (updated.length && !updated.some(a => a.isDefault)) {
      updated[0] = { ...updated[0], isDefault: true };
    }

    onUpdateAddresses(updated);
  };

  const makeDefault = id => {
    onUpdateAddresses(
      addresses.map(a => ({
        ...a,
        isDefault: a.id === id
      }))
    );
  };

  return (
    <main className="page wrap profile-page">

      <div className="profile-page-heading">
        <div>
          <h1>My Profile</h1>
          <p>Manage your personal information and delivery addresses.</p>
        </div>
      </div>

      {/* PROFILE OVERVIEW */}
      <section className="profile-overview">
        <div className="profile-overview-left">
          <div className="profile-avatar">
            {initials}
          </div>

          <div className="profile-overview-info">
            <h2>{name || "Your Name"}</h2>
            <p>{email}</p>
            <span className="profile-member-badge">
              <span>✓</span> PizzaHub Member
            </span>
          </div>
        </div>

        <div className="profile-account-label">
          <span>ACCOUNT STATUS</span>
          <b><i></i> Active</b>
        </div>
      </section>

      {/* PERSONAL INFORMATION */}
      <form className="panel profile-form" onSubmit={handleSubmit}>

        <div className="profile-section-heading">
          <div>
            <span className="profile-mini-label">ACCOUNT DETAILS</span>
            <h2>Personal Information</h2>
            <p>Keep your contact information up to date.</p>
          </div>
          <span className="profile-section-icon">👤</span>
        </div>

        <div className="profile-fields">

          <label>
            Full Name
            <input
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your full name"
            />
          </label>

          <label>
            Email Address
            <input
              type="email"
              value={email}
              readOnly
            />
            <small>Email address cannot be changed.</small>
          </label>

          <label>
            Phone Number
            <input
              type="tel"
              pattern="[0-9]{10}"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Enter your 10-digit mobile number"
            />
          </label>

        </div>

        <div className="profile-save-row">
          {message && (
            <p className="profile-success">
              <span>✓</span> {message}
            </p>
          )}

          <button type="submit" className="primary-btn">
            Save Changes →
          </button>
        </div>

      </form>

      {/* SAVED ADDRESSES */}
      <section className="panel address-book">

        <div className="address-heading">
          <div>
            <span className="profile-mini-label">DELIVERY INFORMATION</span>
            <h2>Saved Addresses</h2>
            <p>Your favourite places for pizza delivery.</p>
          </div>

          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setAddressForm({
                id: null,
                label: "Home",
                fullAddress: "",
                city: "",
                pincode: "",
                phone: user.phone || ""
              });
              setEditingAddress(true);
            }}
          >
            + Add Address
          </button>
        </div>

        {editingAddress && (
          <form className="address-form" onSubmit={saveAddress}>
            <h3>{addressForm.id ? "Edit Address" : "Add New Address"}</h3>

            <label>
              Address Type
              <select
                value={addressForm.label}
                onChange={e =>
                  setAddressForm({
                    ...addressForm,
                    label: e.target.value
                  })
                }
              >
                <option>Home</option>
                <option>Work</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              House No. / Street / Area
              <textarea
                required
                value={addressForm.fullAddress}
                onChange={e =>
                  setAddressForm({
                    ...addressForm,
                    fullAddress: e.target.value
                  })
                }
                placeholder="Enter complete address"
              />
            </label>

            <label>
              City
              <input
                required
                value={addressForm.city}
                onChange={e =>
                  setAddressForm({
                    ...addressForm,
                    city: e.target.value
                  })
                }
                placeholder="Enter city"
              />
            </label>

            <label>
              Pincode
              <input
                required
                pattern="[0-9]{6}"
                value={addressForm.pincode}
                onChange={e =>
                  setAddressForm({
                    ...addressForm,
                    pincode: e.target.value
                  })
                }
                placeholder="6-digit pincode"
              />
            </label>

            <label>
              Phone Number
              <input
                required
                type="tel"
                pattern="[0-9]{10}"
                value={addressForm.phone}
                onChange={e =>
                  setAddressForm({
                    ...addressForm,
                    phone: e.target.value
                  })
                }
                placeholder="10-digit mobile number"
              />
            </label>

            <div className="address-form-actions">
              <button className="primary-btn" type="submit">
                Save Address
              </button>

              <button
                type="button"
                className="outline-btn"
                onClick={() => setEditingAddress(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {addresses.length ? (
          <div className="saved-address-grid">
            {addresses.map(address => (
              <div className="saved-address-card" key={address.id}>

                <div className="address-card-top">
                  <h3>
                    <span className="address-type-icon">
                      {address.label === "Home" ? "🏠" :
                       address.label === "Work" ? "🏢" : "📍"}
                    </span>
                    {address.label}
                  </h3>

                  {address.isDefault && (
                    <span className="status">Default</span>
                  )}
                </div>

                <p>{address.fullAddress}</p>
                <p>{address.city} - {address.pincode}</p>
                <p>Phone: {address.phone}</p>

                <div className="address-actions">
                  <button
                    type="button"
                    onClick={() => editAddress(address)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteAddress(address.id)}
                  >
                    Delete
                  </button>

                  {!address.isDefault && (
                    <button
                      type="button"
                      onClick={() => makeDefault(address.id)}
                    >
                      Set Default
                    </button>
                  )}
                </div>

              </div>
            ))}
          </div>
        ) : (
          <div className="empty-address">
            <span>🏠</span>
            <h3>No saved addresses yet</h3>
            <p>Add your delivery address to make checkout faster.</p>
          </div>
        )}

      </section>

      <Link className="back-link" to="/">
        ← Back to home
      </Link>

    </main>
  );
}


// PIZZA DETAILS
function Details({ add, toggleWish, wishlist, products = pizzas }) {
  const { id } = useParams();

  const p = products.find(x => x.id === Number(id)) || products[0] || pizzas[0];

  const [size, setSize] = useState("Regular");
  const [qty, setQty] = useState(1);

  const price =
    p.price +
    (size === "Medium" ? 60 : size === "Large" ? 120 : 0);

  return (
    <main className="wrap detail-page">

      <div className="detail-image">
        <img src={p.image} alt={p.name} />
      </div>

      <div className="detail-copy">

        <span className="eyebrow">PIZZAHUB SIGNATURE</span>

        <h1>{p.name}</h1>

        <div className="rating">
          ★ {p.rating}
          <span className="muted"> · Customer favourite</span>
        </div>

        <p>
          {p.desc} Prepared fresh with our signature sauce
          and premium toppings.
        </p>

        {p.isAvailable === false && (
          <p className="detail-stock-warning">
            This item is currently out of stock.
          </p>
        )}

        <h3>Choose your size</h3>

        <div className="size-options">
          {["Regular", "Medium", "Large"].map(s => (
            <button
              type="button"
              className={size === s ? "size selected" : "size"}
              onClick={() => setSize(s)}
              key={s}
            >
              {s}
              <small>
                {s === "Regular"
                  ? "₹0"
                  : s === "Medium"
                  ? "+₹60"
                  : "+₹120"}
              </small>
            </button>
          ))}
        </div>

        <div className="detail-price">{money(price)}</div>

        <div className="detail-actions">

          <div className="quantity">
            <button
              type="button"
              onClick={() => setQty(Math.max(1, qty - 1))}
            >
              −
            </button>

            {qty}

            <button
              type="button"
              onClick={() => setQty(qty + 1)}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="primary-btn"
            disabled={p.isAvailable === false}
            onClick={() => {
              if (p.isAvailable === false) return;

              for (let i = 0; i < qty; i++) {
                add({ ...p, price });
              }
              alert("Added to cart");
            }}
          >
            {p.isAvailable === false
              ? "Out of Stock"
              : `Add to cart · ${money(price * qty)}`}
          </button>

          <button
            type="button"
            className="heart large"
            onClick={() => toggleWish(p)}
          >
            {wishlist.some(x => x.id === p.id) ? "♥" : "♡"}
          </button>

        </div>
      </div>
    </main>
  );
}

// PIZZAHUB COUPON RULES
const couponRules = {
  PIZZA10: {
    minOrder: 0,
    type: "percentage",
    value: 10
  },
  FEAST15: {
    minOrder: 499,
    type: "percentage",
    value: 15
  },
  FLAT200: {
    minOrder: 799,
    type: "flat",
    value: 200
  }
};

function calculateCouponDiscount(code, subtotal) {
  const coupon = couponRules[code];

  if (!coupon || subtotal < coupon.minOrder) {
    return 0;
  }

  return coupon.type === "percentage"
    ? Math.round(subtotal * coupon.value / 100)
    : coupon.value;
}

// CART
function Cart({ cart, changeQty, appliedCoupon, setAppliedCoupon }) {
  const [couponInput, setCouponInput] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [couponError, setCouponError] = useState(false);

  const subtotal = cart.reduce(
    (s, x) => s + x.price * x.qty,
    0
  );

  const delivery = subtotal > 499 ? 0 : 40;

  // Calculate coupon discount
  const discount = appliedCoupon
    ? appliedCoupon.code === "PIZZA10"
      ? Math.round(subtotal * 0.10)
      : appliedCoupon.code === "FEAST15"
      ? Math.round(subtotal * 0.15)
      : appliedCoupon.code === "FLAT200"
      ? 200
      : 0
    : 0;

  const total = subtotal + delivery - discount;
  const totalItems = cart.reduce((s, x) => s + x.qty, 0);

  // Apply coupon
  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();

    if (code === "PIZZA10") {
      setAppliedCoupon({ code });
      setCouponMessage("10% discount applied successfully!");
      setCouponError(false);
    } else if (code === "FEAST15") {
      if (subtotal < 499) {
        setCouponMessage("Add products worth at least ₹499 to use this coupon.");
        setCouponError(true);
        return;
      }

      setAppliedCoupon({ code });
      setCouponMessage("15% discount applied successfully!");
      setCouponError(false);
    } else if (code === "FLAT200") {
      if (subtotal < 799) {
        setCouponMessage("Add products worth at least ₹799 to use this coupon.");
        setCouponError(true);
        return;
      }

      setAppliedCoupon({ code });
      setCouponMessage("₹200 discount applied successfully!");
      setCouponError(false);
    } else {
      setAppliedCoupon(null);
      setCouponMessage("Invalid coupon code.");
      setCouponError(true);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage("Coupon removed.");
    setCouponError(false);
  };

  return (
    <main className="page wrap premium-cart-page">

      <SectionTitle
        eyebrow="YOUR BAG"
        title="Shopping cart"
        sub="Almost there — your pizza night is getting closer."
      />

      {!cart.length ? (
        <div className="empty-state cart-empty">
          <div className="cart-empty-icon">🛒</div>
          <h2>Your cart is empty</h2>
          <p>Your favourite pizzas are waiting for you.</p>
          <Link className="primary-btn" to="/menu">
            Explore Menu
          </Link>
        </div>
      ) : (
        <>
          <div className="cart-top-info">
            <div>
              <h3>Your Items</h3>
              <p>{totalItems} items in your cart</p>
            </div>

            <Link className="cart-continue-link" to="/menu">
              + Add More Items
            </Link>
          </div>

          <div className="cart-layout premium-cart-layout">

            <div className="cart-list premium-cart-list">

              {cart.map(p => (
                <div className="cart-item premium-cart-item" key={p.id}>

                  <div className="cart-product-image">
                    <img src={p.image} alt={p.name} />
                  </div>

                  <div className="cart-item-info">
                    <span className="cart-category">{p.category}</span>
                    <h3>{p.name}</h3>
                    <b>{money(p.price)}</b>

                    {p.isAvailable === false && (
                      <small className="cart-out-of-stock">
                        Currently out of stock
                      </small>
                    )}
                  </div>

                  <div className="cart-item-right">
                    <div className="quantity premium-quantity">
                      <button
                        type="button"
                        aria-label={`Decrease ${p.name} quantity`}
                        onClick={() => changeQty(p.id, -1)}
                      >
                        −
                      </button>

                      <span>{p.qty}</span>

                      <button
                        type="button"
                        aria-label={`Increase ${p.name} quantity`}
                        disabled={p.isAvailable === false}
                        onClick={() => changeQty(p.id, 1)}
                      >
                        +
                      </button>
                    </div>

                    <strong className="cart-line-total">
                      {money(p.price * p.qty)}
                    </strong>
                  </div>

                </div>
              ))}

              <Link className="cart-bottom-link" to="/menu">
                ← Continue Shopping
              </Link>

            </div>

            <aside className="summary premium-cart-summary">

              <div className="cart-summary-heading">
                <h3>Order Summary</h3>
                <span>{totalItems} items</span>
              </div>

              <div className="cart-price-row">
                <span>Subtotal</span>
                <b>{money(subtotal)}</b>
              </div>

              <div className="cart-price-row">
                <span>Delivery Fee</span>
                <b className={delivery === 0 ? "free-delivery" : ""}>
                  {delivery === 0 ? "FREE" : money(delivery)}
                </b>
              </div>

              {delivery > 0 && (
                <div className="delivery-hint">
                  Add {money(500 - subtotal)} more to get free delivery.
                </div>
              )}

              <div className="coupon-box premium-coupon-box">
                <h4>🎟️ Have a coupon?</h4>

                {appliedCoupon ? (
                  <div className="applied-coupon">
                    <div>
                      <strong>✓ {appliedCoupon.code}</strong>
                      <span>Coupon successfully applied</span>
                    </div>

                    <button type="button" onClick={removeCoupon}>
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="coupon-input-row">
                    <input
                      type="text"
                      placeholder="Enter coupon code"
                      value={couponInput}
                      onChange={e => setCouponInput(e.target.value)}
                    />

                    <button type="button" onClick={applyCoupon}>
                      Apply
                    </button>
                  </div>
                )}

                {couponMessage && (
                  <p className={couponError ? "auth-error" : "auth-success"}>
                    {couponMessage}
                  </p>
                )}

                <div className="available-coupons">
                  <small>Available offers</small>
                  <p><strong>PIZZA10</strong> — Get 10% off, no minimum order.</p>
                  <p><strong>FEAST15</strong> — Get 15% off above ₹499.</p>
                  <p><strong>FLAT200</strong> — Get flat ₹200 off above ₹799.</p>
                </div>
              </div>

              {appliedCoupon && (
                <div className="cart-price-row discount-row">
                  <span>Coupon Discount</span>
                  <b>-{money(discount)}</b>
                </div>
              )}

              <div className="summary-total premium-summary-total">
                <span>Total Amount</span>
                <b>{money(total)}</b>
              </div>

              <Link className="primary-btn full cart-checkout-btn" to="/checkout">
                Proceed to Checkout →
              </Link>

              <div className="cart-secure-note">
                <span>🔒</span>
                <p>Safe and secure checkout experience</p>
              </div>

            </aside>

          </div>
        </>
      )}

    </main>
  );
}

// WISHLIST
function Wishlist({ wishlist, add, toggleWish, cart, changeQty, products = pizzas }) {
  const currentWishlist = wishlist.map(item =>
    products.find(product => product.id === item.id) || item
  );

  return (
    <main className="page wrap premium-wishlist-page">

      <SectionTitle
        eyebrow="SAVED FOR LATER"
        title="Your Wishlist"
        sub="All the products you've got your eye on."
      />

      {currentWishlist.length > 0 ? (
        <>
          <div className="wishlist-topbar">
            <div>
              <h3>Saved Items</h3>
              <p>
                {currentWishlist.length} {currentWishlist.length === 1 ? "product" : "products"} saved
              </p>
            </div>

            <Link to="/menu" className="wishlist-add-more">
              + Discover More
            </Link>
          </div>

          <div className="pizza-grid premium-wishlist-grid">
            {currentWishlist.map(p => (
              <PizzaCard
                key={p.id}
                pizza={p}
                add={add}
                changeQty={changeQty}
                toggleWish={toggleWish}
                wishlist={wishlist}
                cart={cart}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="empty-state premium-wishlist-empty">
          <div className="wishlist-empty-icon">♡</div>
          <h2>Your wishlist is waiting</h2>
          <p>
            You haven't saved any favourites yet.
            Explore our menu and tap the heart to save products you love.
          </p>

          <Link className="primary-btn" to="/menu">
            Discover Products
          </Link>
        </div>
      )}

    </main>
  );
}

// CHECKOUT
function Checkout({
  cart,
  setCart,
  setOrders,
  user,
  appliedCoupon,
  setAppliedCoupon,
  addresses
}) {
  const subtotal = cart.reduce(
    (s, x) => s + x.price * x.qty,
    0
  );

  const delivery = subtotal > 499 ? 0 : 40;

  // Calculate coupon discount using shared coupon rules
  const discount = calculateCouponDiscount(
    appliedCoupon?.code,
    subtotal
  );

  const total = subtotal + delivery - discount;

  const hasUnavailableItems = cart.some(
    item => item.isAvailable === false
  );

  const [payment, setPayment] = useState("UPI");

  const defaultAddress = addresses.find(a => a.isDefault) || addresses[0];

  const [selectedAddressId, setSelectedAddressId] = useState(
    defaultAddress ? String(defaultAddress.id) : "new"
  );

  const selectedAddress = addresses.find(
    a => String(a.id) === selectedAddressId
  );

  const [deliveryDetails, setDeliveryDetails] = useState({
    fullName: user.name || "",
    phone: selectedAddress?.phone || user.phone || "",
    address: selectedAddress?.fullAddress || "",
    city: selectedAddress?.city || "Hyderabad",
    pincode: selectedAddress?.pincode || ""
  });

  const chooseAddress = id => {
    setSelectedAddressId(id);

    const address = addresses.find(a => String(a.id) === id);

    if (address) {
      setDeliveryDetails({
        fullName: user.name || "",
        phone: address.phone || user.phone || "",
        address: address.fullAddress || "",
        city: address.city || "Hyderabad",
        pincode: address.pincode || ""
      });
    } else {
      setDeliveryDetails({
        fullName: user.name || "",
        phone: user.phone || "",
        address: "",
        city: "Hyderabad",
        pincode: ""
      });
    }
  };

  const updateField = (field, value) => {
    setDeliveryDetails(old => ({
      ...old,
      [field]: value
    }));
  };

  const placeOrder = e => {
    e.preventDefault();

    // Validate coupon before placing the order
    if (appliedCoupon && discount === 0) {
      setAppliedCoupon(null);
      alert(
        "Your coupon is no longer valid for this order. Please apply another coupon."
      );
      return;
    }

    if (hasUnavailableItems) {
      alert(
        "Please remove out-of-stock items from your cart before placing the order."
      );
      return;
    }

    const order = {
      id: Date.now(),
      date: new Date().toLocaleString(),
      customerEmail: user.email,
      customer: deliveryDetails.fullName,
      phone: deliveryDetails.phone,
      address: deliveryDetails.address,
      city: deliveryDetails.city,
      pincode: deliveryDetails.pincode,
      payment,
      items: cart.map(item => ({ ...item })),
      subtotal,
      delivery,
      discount,
      coupon: appliedCoupon?.code || "None",
      total,
      status: "Order Placed"
    };

    setOrders(old => [order, ...old]);
    setCart([]);
    setAppliedCoupon(null);

    alert("Order placed successfully!");
  };

  const paymentMethods = [
    {
      name: "UPI",
      icon: "📱",
      description: "Google Pay, PhonePe, Paytm"
    },
    {
      name: "Credit / Debit card",
      icon: "💳",
      description: "Visa, Mastercard and RuPay"
    },
    {
      name: "Cash on delivery",
      icon: "💵",
      description: "Pay when your order arrives"
    }
  ];

  return (
    <main className="page wrap premium-checkout-page">

      <SectionTitle
        eyebrow="ONE LAST STEP"
        title="Checkout"
        sub="Almost there! Complete your details to enjoy your meal."
      />

      {!cart.length ? (
        <div className="empty-state checkout-empty">
          <div className="checkout-empty-icon">🛒</div>
          <h2>Your cart is empty</h2>
          <p>Add something delicious before proceeding to checkout.</p>
          <Link className="primary-btn" to="/menu">
            Browse Menu
          </Link>
        </div>
      ) : (
        <form
          className="premium-checkout-layout"
          onSubmit={placeOrder}
        >

          {hasUnavailableItems && (
            <div className="checkout-stock-warning">
              Some items in your cart are currently out of stock. Please return to your cart and remove them.
            </div>
          )}

          <div className="checkout-main">

            <section className="checkout-card">
              <div className="checkout-card-heading">
                <div className="checkout-step">01</div>
                <div>
                  <h3>Delivery Address</h3>
                  <p>Where should we deliver your order?</p>
                </div>
              </div>

              {addresses.length > 0 && (
                <div className="checkout-saved-address">
                  <label htmlFor="savedAddress">
                    Choose a saved address
                  </label>

                  <select
                    id="savedAddress"
                    value={selectedAddressId}
                    onChange={e => chooseAddress(e.target.value)}
                  >
                    {addresses.map(a => (
                      <option key={a.id} value={String(a.id)}>
                        {a.label} - {a.city}
                        {a.isDefault ? " (Default)" : ""}
                      </option>
                    ))}

                    <option value="new">+ Enter a new address</option>
                  </select>
                </div>
              )}

              <div className="checkout-form-grid">

                <label className="checkout-field">
                  <span>Full Name</span>
                  <input
                    required
                    type="text"
                    value={deliveryDetails.fullName}
                    onChange={e => updateField("fullName", e.target.value)}
                    placeholder="Enter your full name"
                  />
                </label>

                <label className="checkout-field">
                  <span>Phone Number</span>
                  <input
                    required
                    type="tel"
                    pattern="[0-9]{10}"
                    maxLength="10"
                    value={deliveryDetails.phone}
                    onChange={e => updateField("phone", e.target.value)}
                    placeholder="10-digit mobile number"
                  />
                </label>

                <label className="checkout-field checkout-field-full">
                  <span>House / Street / Area</span>
                  <input
                    required
                    type="text"
                    value={deliveryDetails.address}
                    onChange={e => updateField("address", e.target.value)}
                    placeholder="House no., street, area"
                  />
                </label>

                <label className="checkout-field">
                  <span>City</span>
                  <input
                    required
                    type="text"
                    value={deliveryDetails.city}
                    onChange={e => updateField("city", e.target.value)}
                    placeholder="Enter city"
                  />
                </label>

                <label className="checkout-field">
                  <span>Pincode</span>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength="6"
                    value={deliveryDetails.pincode}
                    onChange={e => updateField("pincode", e.target.value)}
                    placeholder="6-digit pincode"
                  />
                </label>

              </div>

              <div className="checkout-address-footer">
                <span>📍</span>
                <p>
                  Need to update your saved addresses?{" "}
                  <Link to="/profile">Manage addresses</Link>
                </p>
              </div>
            </section>

            <section className="checkout-card">
              <div className="checkout-card-heading">
                <div className="checkout-step">02</div>
                <div>
                  <h3>Payment Method</h3>
                  <p>Choose how you'd like to pay.</p>
                </div>
              </div>

              <div className="checkout-payment-list">
                {paymentMethods.map(method => (
                  <label
                    key={method.name}
                    className={`checkout-payment-option ${
                      payment === method.name ? "selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={method.name}
                      checked={payment === method.name}
                      onChange={() => setPayment(method.name)}
                    />

                    <span className="payment-method-icon">
                      {method.icon}
                    </span>

                    <span className="payment-method-details">
                      <strong>{method.name}</strong>
                      <small>{method.description}</small>
                    </span>

                    <span className="payment-radio-indicator"></span>
                  </label>
                ))}
              </div>

              <div className="checkout-payment-note">
                <span>ⓘ</span>
                Online payments are currently unavailable. No payment will be collected here.
              </div>
            </section>

          </div>

          <aside className="checkout-order-card">

            <div className="checkout-order-heading">
              <div>
                <span>ORDER SUMMARY</span>
                <h3>Your Order</h3>
              </div>
              <span className="checkout-item-count">
                {cart.reduce((s, x) => s + x.qty, 0)} items
              </span>
            </div>

            <div className="checkout-order-items">
              {cart.map((x, index) => (
                <div
                  className="checkout-order-item"
                  key={`${x.id}-${index}`}
                >
                  <div className="checkout-item-image">
                    <img src={x.image} alt={x.name} />
                    <span>{x.qty}</span>
                  </div>

                  <div className="checkout-item-info">
                    <strong>{x.name}</strong>
                    <small>{money(x.price)} each</small>
                  </div>

                  <b>{money(x.price * x.qty)}</b>
                </div>
              ))}
            </div>

            <div className="checkout-price-details">
              <div>
                <span>Subtotal</span>
                <b>{money(subtotal)}</b>
              </div>

              <div>
                <span>Delivery Fee</span>
                <b className={delivery === 0 ? "checkout-free" : ""}>
                  {delivery === 0 ? "FREE" : money(delivery)}
                </b>
              </div>

              {appliedCoupon && (
                <div className="checkout-discount-row">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <b>-{money(discount)}</b>
                </div>
              )}
            </div>

            {delivery > 0 && (
              <div className="checkout-delivery-hint">
                Add {money(500 - subtotal)} more to get free delivery.
              </div>
            )}

            <div className="checkout-grand-total">
              <div>
                <strong>Total Amount</strong>
                <small>Inclusive of all charges</small>
              </div>
              <strong>{money(total)}</strong>
            </div>

            <button
              type="submit"
              className="checkout-place-order"
              disabled={hasUnavailableItems}
            >
              {hasUnavailableItems
                ? "Remove Out-of-Stock Items"
                : <>Place Order <span>→</span></>}
            </button>

            <div className="checkout-trust-note">
              <span>🔒</span>
              <p>Your order details are handled securely.</p>
            </div>

          </aside>

        </form>
      )}

    </main>
  );
}

// ORDERS
const orderStages = [
  "Order Placed",
  "Cooking",
  "Ready for Pickup",
  "Out for Delivery",
  "Delivered"
];

function OrderTracker({ status }) {
  const activeStage = Math.max(0, orderStages.indexOf(status));

  return (
    <div className="order-tracker">
      {orderStages.map((stage, index) => (
        <div
          className={`tracking-step ${
            index <= activeStage ? "completed" : ""
          }`}
          key={stage}
        >
          <div className="tracking-circle">
            {index < activeStage ? "✓" : index + 1}
          </div>
          <span>{stage}</span>
        </div>
      ))}
    </div>
  );
}


function OrderCard({ order, reviews = [], reviewedOrderKeys = [], onSubmitReview, user }) {
  const [showDetails, setShowDetails] = useState(false);
  const [showTracking, setShowTracking] = useState(false);

  const status = order.status || "Order Placed";
  const statusClass = status.toLowerCase().replace(/\s+/g, "-");
  const itemCount = (order.items || []).reduce(
    (total, item) => total + Number(item.qty || 0), 0
  );
  const products = [...new Map((order.items || []).map(item => [String(item.id), item])).values()];

  return (
    <div className="order-card">
      <div className="order-header">
        <div className="order-heading-info">
          <span className="order-label">ORDER ID</span>
          <h3>#{order.id}</h3>
          <p>{order.date}</p>
        </div>
        <span className={`order-status status-${statusClass}`}>
          <span className="status-dot"></span>
          {status}
        </span>
      </div>

      <div className="order-summary">
        <div className="order-summary-left">
          <div className="order-food-icon">🍕</div>
          <div>
            <h4>{itemCount} Items Ordered</h4>
            <p>{(order.items || []).map(item => item.name).join(", ")}</p>
          </div>
        </div>
        <div className="order-summary-price">
          <span>Order Total</span>
          <strong>₹{order.total}</strong>
        </div>
      </div>

      <div className="order-actions">
        <button type="button" className="order-action-btn details-btn" onClick={() => {
          setShowDetails(!showDetails);
          setShowTracking(false);
        }}>
          {showDetails ? "Hide Details ▲" : "View Details ↓"}
        </button>
        <button type="button" className="order-action-btn tracking-btn" onClick={() => {
          setShowTracking(!showTracking);
          setShowDetails(false);
        }}>
          {showTracking ? "Hide Tracking ▲" : "Track Order →"}
        </button>
      </div>

      {showDetails && (
        <div className="order-expanded-section">
          <div className="order-details">
            <h4>Ordered Items</h4>
            {(order.items || []).map((item, index) => (
              <div className="order-item" key={`${item.id}-${index}`}>
                <span>{item.name} <strong>× {item.qty}</strong></span>
                <span>₹{item.price * item.qty}</span>
              </div>
            ))}
          </div>
          <div className="order-details delivery-details">
            <h4>Delivery Information</h4>
            <p><strong>Name:</strong> {order.customer}</p>
            <p><strong>Phone:</strong> {order.phone}</p>
            <p><strong>Address:</strong> {order.address}, {order.city} - {order.pincode}</p>
            <p><strong>Payment:</strong> {order.payment}</p>
          </div>
          <div className="order-total">
            <span>Total Amount</span>
            <strong>₹{order.total}</strong>
          </div>
        </div>
      )}

      {status === "Delivered" && (
        <section className="order-review-section">
          <h4>Rate Your Products</h4>
          <p>Share your experience with each product in this order.</p>
          <div className="order-review-items">
            {products.map(item => {
              const key = productReviewKey(user?.email, order.id, item.id);
              const hasReviewed = reviewedOrderKeys.includes(key) || reviews.some(review =>
                review.productId != null && productReviewKey(review.customerEmail, review.orderId, review.productId) === key);
              return <ReviewForm key={key} order={order} item={item} user={user} hasReviewed={hasReviewed} onSubmitReview={onSubmitReview} />;
            })}
          </div>
        </section>
      )}

      {showTracking && (
        <div className="tracking-section">
          <div className="tracking-heading">
            <div>
              <h4>Track Your Order</h4>
              <p>Follow your order's progress.</p>
            </div>
            <span className={`order-status status-${statusClass}`}>{status}</span>
          </div>
          <OrderTracker status={status} />
        </div>
      )}
    </div>
  );
}

function Orders({ orders, reviews = [], reviewedOrderKeys = [], onSubmitReview, user }) {
  if (!orders || orders.length === 0) {
    return (
      <div className="page-container orders-page">
        <div className="orders-heading">
          <span>YOUR ORDERS</span>
          <h2>My Orders</h2>
          <p>Your delicious moments will appear here.</p>
        </div>
        <div className="empty-state orders-empty">
          <div className="empty-order-icon">🍕</div>
          <h3>No orders yet!</h3>
          <p>You haven't placed any orders. Explore our menu and find your favourite pizza.</p>
          <Link to="/menu" className="primary-btn">Explore Menu</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container orders-page">
      <div className="orders-heading">
        <span>YOUR ORDERS</span>
        <h2>My Orders</h2>
        <p>View your order history and track your deliveries.</p>
      </div>
      <div className="orders-list">
        {orders.map(order => (
          <OrderCard
            key={order.id}
            order={order}
            reviews={reviews}
            reviewedOrderKeys={reviewedOrderKeys}
            onSubmitReview={onSubmitReview}
            user={user}
          />
        ))}
      </div>
    </div>
  );
}

// One private acknowledgement per product per order.
function ReviewForm({ order, item, user, hasReviewed, onSubmitReview }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const isDelivered = order.status === "Delivered";

  const submit = event => {
    event.preventDefault();
    if (!isDelivered || hasReviewed) return;
    const cleanComment = comment.trim();
    if (!cleanComment) {
      setMessage("Please write your experience before submitting.");
      return;
    }

    onSubmitReview({
      id: `product-${Date.now()}-${order.id}-${item.id}`,
      orderId: order.id,
      productId: item.id,
      productName: item.name,
      customerEmail: user.email,
      customerName: user.name || order.customer || "Customer",
      rating,
      comment: cleanComment,
      status: "Pending",
      createdAt: new Date().toISOString(),
      dateLabel: new Date().toLocaleDateString()
    });
    setMessage("Thank you! Your feedback has been submitted successfully.");
    setComment("");
  };

  if (hasReviewed) {
    return (
      <div className="review-submitted-note">
        <span>✓</span>
        <strong>{item.name}: Review submitted. Thank you!</strong>
      </div>
    );
  }

  if (!isDelivered) {
    return (
      <div className="order-review-locked">
        <span>🔒 Review unavailable</span>
        <p>You can review this product only after its order is delivered.</p>
        <small>Current status: {order.status || "Order Placed"}</small>
      </div>
    );
  }

  return (
    <div className="order-review-item">
      <div className="order-review-product">
        <strong>{item.name}</strong>
        <span>Quantity: {item.qty}</span>
      </div>
      <form className="customer-review-form" onSubmit={submit}>
        <div className="review-rating-picker" role="radiogroup" aria-label="Choose a star rating">
          {[1, 2, 3, 4, 5].map(value => (
            <button key={value} type="button" className={value <= rating ? "selected" : ""} onClick={() => setRating(value)} aria-label={`${value} star${value > 1 ? "s" : ""}`}>★</button>
          ))}
          <span>{rating}/5</span>
        </div>
        <textarea value={comment} onChange={event => setComment(event.target.value)} placeholder="Share your experience with this product..." rows="3" maxLength="500" required />
        <button type="submit" className="review-submit-btn">Submit Review</button>
        {message && <small className="review-form-message">{message}</small>}
      </form>
    </div>
  );
}

// PUBLIC CUSTOMER REVIEWS
function ReviewsPage({ reviews = [] }) {
  const approved = reviews.filter(review => review.status === "Approved" && review.productId != null);
  const groups = new Map();
  [...approved].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).forEach(review => {
    const key = String(review.productId);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(review);
  });
  return (
    <main className="page wrap reviews-page">
      <SectionTitle eyebrow="REAL CUSTOMER EXPERIENCES" title="Product Reviews" sub="Discover what verified customers think about individual PizzaHub products." />
      {approved.length ? [...groups.entries()].map(([key, entries]) => (
        <section className="product-review-group" key={key}>
          <div className="product-review-heading">
            <h2>{entries[0].productName}</h2>
            <span className="review-stars">★ {(entries.reduce((sum, r) => sum + Number(r.rating), 0) / entries.length).toFixed(1)} / 5 · {entries.length} review{entries.length === 1 ? "" : "s"}</span>
          </div>
          <div className="public-review-list">
            {entries.map(review => (
              <article className="public-review-card" key={review.id}>
                <div className="public-review-top"><div><strong>{review.customerName || "Customer"}</strong><small>{review.dateLabel}</small></div><span className="verified-review">✓ Verified Purchase</span></div>
                <div className="review-stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div>
                <p>{review.comment}</p>
              </article>
            ))}
          </div>
        </section>
      )) : (
        <div className="reviews-empty"><div>⭐</div><h3>No approved product reviews yet</h3><p>Review individual products from your delivered orders.</p><Link to="/orders" className="primary-btn">Go to My Orders</Link></div>
      )}
    </main>
  );
}


// ADMIN PRODUCT MANAGEMENT ROW

function ProductManagementRow({ product, updateProduct, deleteProduct }) {
  const [isEditing, setIsEditing] = useState(false);

  const [form, setForm] = useState({
    name: product.name,
    desc: product.desc || "",
    price: String(product.price)
  });

  const [message, setMessage] = useState("");

  useEffect(() => {
    setForm({
      name: product.name,
      desc: product.desc || "",
      price: String(product.price)
    });
  }, [product]);

  const handleChange = (field, value) => {
    setForm(old => ({
      ...old,
      [field]: value
    }));
  };

  const saveChanges = () => {
    const name = form.name.trim();
    const desc = form.desc.trim();
    const price = Number(form.price);

    if (!name || !desc) {
      setMessage("Name and description are required.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setMessage("Enter a valid price.");
      return;
    }

    updateProduct(product.id, {
      name,
      desc,
      price
    });

    setMessage("Changes saved successfully!");
    setIsEditing(false);
  };

  const cancelEditing = () => {
    setForm({
      name: product.name,
      desc: product.desc || "",
      price: String(product.price)
    });
    setMessage("");
    setIsEditing(false);
  };

  const toggleAvailability = () => {
    updateProduct(product.id, {
      isAvailable: product.isAvailable === false
    });
  };

  return (
    <div className="admin-menu-item admin-manage-menu-item">

      <div className="admin-menu-product">
        <img src={product.image} alt={product.name} />

        <div>
          <strong>{product.name}</strong>
          <small>{product.category}</small>
          <small>{product.desc}</small>
        </div>
      </div>

      {isEditing ? (
        <div className="admin-product-edit-form">

          <label className="admin-form-field">
            <span>Product Name</span>
            <input
              type="text"
              value={form.name}
              maxLength={60}
              onChange={e =>
                handleChange("name", e.target.value)
              }
            />
          </label>

          <label className="admin-form-field">
            <span>Description</span>
            <textarea
              rows="3"
              maxLength={180}
              value={form.desc}
              onChange={e =>
                handleChange("desc", e.target.value)
              }
            />
          </label>

          <label className="admin-form-field">
            <span>Price (₹)</span>
            <input
              type="number"
              min="1"
              value={form.price}
              onChange={e =>
                handleChange("price", e.target.value)
              }
            />
          </label>

          <div className="admin-product-edit-actions">

            <button
              type="button"
              className="admin-save-price"
              onClick={saveChanges}
            >
              Save Changes
            </button>

            <button
              type="button"
              className="admin-stock-toggle"
              onClick={cancelEditing}
            >
              Cancel
            </button>

          </div>

          {message && <small>{message}</small>}

        </div>
      ) : (
        
  <div className="admin-price-editor">
    <span>Price (₹)</span>
    <strong>₹{product.price}</strong>
  </div>
)}

      <div className="admin-product-actions">

        <span className={
          product.isAvailable === false
            ? "admin-stock-status out"
            : "admin-stock-status in"
        }>
          <i></i>
          {product.isAvailable === false
            ? "Out of Stock"
            : "Available"}
        </span>

        {!isEditing && (
          <button
            type="button"
            className="admin-save-price"
            onClick={() => {
              setMessage("");
              setIsEditing(true);
            }}
          >
            Edit Item
          </button>
        )}

        <button
          type="button"
          className={
            product.isAvailable === false
              ? "admin-stock-toggle make-available"
              : "admin-stock-toggle make-unavailable"
          }
          onClick={toggleAvailability}
        >
          {product.isAvailable === false
            ? "Mark Available"
            : "Mark Out of Stock"}
        </button>

        <button
          type="button"
          className="admin-delete-product"
          onClick={() => {
            const confirmed = window.confirm(
              `Delete ${product.name} from the menu?`
            );

            if (confirmed) {
              deleteProduct(product.id);
            }
          }}
        >
          Delete
        </button>

      </div>

      {!isEditing && message && (
        <small>{message}</small>
      )}

    </div>
  );
}


// ADMIN DASHBOARD
function Admin({
  cart,
  orders,
  wishlist,
  setOrders,
  products = pizzas,
  updateProduct,
  addProduct,
  deleteProduct,
  reviews = [],
  setReviews
}) {
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "",
    category: "Veg",
    price: "",
    rating: "4.5",
    tag: "New",
    desc: "",
    image: ""
  });
  const [addProductMessage, setAddProductMessage] = useState("");

  const updateNewProductField = (field, value) => {
    setNewProduct(old => ({ ...old, [field]: value }));
  };

  const handleAddProduct = event => {
    event.preventDefault();

    const name = newProduct.name.trim();
    const price = Number(newProduct.price);
    const rating = Number(newProduct.rating);
    const desc = newProduct.desc.trim();
    const image = newProduct.image.trim();

    if (!name || !desc || !image || !Number.isFinite(price) || price <= 0) {
      setAddProductMessage("Please complete all fields and enter a valid price.");
      return;
    }

    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      setAddProductMessage("Rating must be between 0 and 5.");
      return;
    }

    if (products.some(product => product.name.toLowerCase() === name.toLowerCase())) {
      setAddProductMessage("A product with this name already exists.");
      return;
    }

    addProduct({
      name,
      category: newProduct.category,
      price,
      rating,
      tag: newProduct.tag.trim() || "New",
      desc,
      image
    });

    setNewProduct({
      name: "",
      category: "Veg",
      price: "",
      rating: "4.5",
      tag: "New",
      desc: "",
      image: ""
    });
    setAddProductMessage("Product added successfully.");
    setShowAddProduct(false);
  };

  const updateOrderStatus = (id, status) => {
    setOrders(old =>
      old.map(order =>
        order.id === id
          ? { ...order, status }
          : order
      )
    );
  };

  const revenue = orders.reduce(
    (sum, order) => sum + (Number(order.total) || 0),
    0
  );

  const activeOrders = orders.filter(
    order => order.status !== "Delivered"
  ).length;

  const deliveredOrders = orders.filter(
    order => order.status === "Delivered"
  ).length;

  const pendingOrders = orders.filter(
    order => order.status === "Order Placed"
  ).length;

  const cartCount = cart.reduce(
    (sum, item) => sum + item.qty,
    0
  );

  return (
    <main className="page wrap premium-admin-page">

      <SectionTitle
        eyebrow="PIZZAHUB CONTROL CENTRE"
        title="Admin Dashboard"
        sub="Manage your store, monitor orders and track performance."
      />

      <div className="admin-live-indicator">
        <span></span>
        Store Active
      </div>

      {/* STATISTICS */}
      <div className="admin-stats-grid">

        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <span>Total Orders</span>
            <div className="admin-stat-icon">📦</div>
          </div>
          <strong>{orders.length}</strong>
          <small>All orders received</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <span>Total Revenue</span>
            <div className="admin-stat-icon">💰</div>
          </div>
          <strong>{money(revenue)}</strong>
          <small>From recorded orders</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <span>Menu Items</span>
            <div className="admin-stat-icon">🍕</div>
          </div>
          <strong>{products.filter(p => p.isAvailable !== false).length}</strong>
          <small>Available products</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-top">
            <span>Active Orders</span>
            <div className="admin-stat-icon">🚚</div>
          </div>
          <strong>{activeOrders}</strong>
          <small>Orders not yet delivered</small>
        </div>

      </div>

      {/* ORDER OVERVIEW */}
      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span>ORDER ANALYTICS</span>
            <h2>Order Overview</h2>
          </div>
          <span className="admin-section-caption">
            Current order status
          </span>
        </div>

        <div className="admin-overview-grid">

          <div className="admin-overview-item">
            <div className="admin-overview-icon pending">🕒</div>
            <div>
              <strong>{pendingOrders}</strong>
              <span>Order Placed</span>
            </div>
          </div>

          <div className="admin-overview-item">
            <div className="admin-overview-icon cooking">👨‍🍳</div>
            <div>
              <strong>
                {orders.filter(o => o.status === "Cooking").length}
              </strong>
              <span>Cooking</span>
            </div>
          </div>

          <div className="admin-overview-item">
            <div className="admin-overview-icon delivery">🛵</div>
            <div>
              <strong>
                {orders.filter(o =>
                  ["Ready for Pickup", "Out for Delivery"].includes(o.status)
                ).length}
              </strong>
              <span>Ready / On the way</span>
            </div>
          </div>

          <div className="admin-overview-item">
            <div className="admin-overview-icon delivered">✓</div>
            <div>
              <strong>{deliveredOrders}</strong>
              <span>Delivered</span>
            </div>
          </div>

        </div>
      </section>

      {/* MENU MANAGEMENT */}
      <section className="admin-section">
        <div className="admin-section-heading admin-menu-management-heading">
          <div>
            <span>YOUR CATALOGUE</span>
            <h2>Menu Management</h2>
          </div>
          <button
            type="button"
            className="admin-add-product-trigger"
            onClick={() => {
              setShowAddProduct(value => !value);
              setAddProductMessage("");
            }}
          >
            {showAddProduct ? "− Close Form" : "+ Add New Item"}
          </button>
        </div>

        <div className="admin-menu-counts">
          <span>{products.length} total items</span>
          <span>{products.filter(p => p.isAvailable !== false).length} available</span>
          <span>{products.filter(p => p.isAvailable === false).length} out of stock</span>
        </div>

        <p className="admin-menu-help">
          Add products, update prices, manage availability or remove items from your menu.
        </p>

        {showAddProduct && (
          <form className="admin-add-product-form" onSubmit={handleAddProduct}>
            <div className="admin-add-product-form-heading">
              <div>
                <span>NEW CATALOGUE ITEM</span>
                <h3>Add a product</h3>
              </div>
              <span className="admin-form-icon">＋</span>
            </div>

            <div className="admin-add-product-grid">
              <label className="admin-form-field">
                <span>Product Name</span>
                <input
                  required
                  value={newProduct.name}
                  onChange={event => updateNewProductField("name", event.target.value)}
                  placeholder="e.g. BBQ Paneer Pizza"
                  maxLength={60}
                />
              </label>

              <label className="admin-form-field">
                <span>Category</span>
                <select
                  value={newProduct.category}
                  onChange={event => updateNewProductField("category", event.target.value)}
                >
                  <option value="Veg">Veg</option>
                  <option value="Non-Veg">Non-Veg</option>
                  <option value="Cheese Burst">Cheese Burst</option>
                  <option value="Sides">Sides</option>
                  <option value="Beverages">Beverages</option>
                </select>
              </label>

              <label className="admin-form-field">
                <span>Price (₹)</span>
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={newProduct.price}
                  onChange={event => updateNewProductField("price", event.target.value)}
                  placeholder="299"
                />
              </label>

              <label className="admin-form-field">
                <span>Rating (0–5)</span>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={newProduct.rating}
                  onChange={event => updateNewProductField("rating", event.target.value)}
                />
              </label>

              <label className="admin-form-field">
                <span>Product Tag</span>
                <input
                  value={newProduct.tag}
                  onChange={event => updateNewProductField("tag", event.target.value)}
                  placeholder="New, Bestseller, Popular"
                  maxLength={24}
                />
              </label>

              <label className="admin-form-field admin-form-field-wide">
                <span>Product Image URL</span>
                <input
                  required
                  type="url"
                  value={newProduct.image}
                  onChange={event => updateNewProductField("image", event.target.value)}
                  placeholder="https://example.com/product-image.jpg"
                />
              </label>

              <label className="admin-form-field admin-form-field-wide">
                <span>Description</span>
                <textarea
                  required
                  rows="3"
                  value={newProduct.desc}
                  onChange={event => updateNewProductField("desc", event.target.value)}
                  placeholder="Describe the ingredients and product..."
                  maxLength={180}
                />
              </label>
            </div>

            {addProductMessage && (
              <p className={addProductMessage.includes("successfully") ? "admin-add-success" : "admin-add-error"}>
                {addProductMessage}
              </p>
            )}

            <div className="admin-add-product-actions">
              <button type="button" className="admin-cancel-add" onClick={() => setShowAddProduct(false)}>
                Cancel
              </button>
              <button type="submit" className="admin-add-product-submit">
                + Add Product
              </button>
            </div>
          </form>
        )}

        <div className="admin-menu-list admin-manage-menu-list">
          {products.map(product => (
            <ProductManagementRow
              key={product.id}
              product={product}
              updateProduct={updateProduct}
              deleteProduct={deleteProduct}
            />
          ))}
        </div>
      </section>

      {/* ORDER MANAGEMENT */}
      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span>STORE OPERATIONS</span>
            <h2>Order Management</h2>
          </div>
          <span className="admin-section-caption">
            {orders.length} total orders
          </span>
        </div>

        {orders.length ? (
          <div className="admin-orders-list">

            {orders.map(o => (
              <div className="admin-order-card" key={o.id}>

                <div className="admin-order-card-top">
                  <div>
                    <span className="admin-order-label">ORDER ID</span>
                    <strong>#{String(o.id).slice(-6)}</strong>
                  </div>

                  <span className={`admin-order-status ${
                    o.status === "Delivered"
                      ? "status-delivered"
                      : o.status === "Out for Delivery"
                      ? "status-delivery"
                      : o.status === "Cooking"
                      ? "status-cooking"
                      : "status-pending"
                  }`}>
                    {o.status}
                  </span>
                </div>

                <div className="admin-order-details">

                  <div>
                    <span>Customer</span>
                    <strong>{o.customer || "Customer"}</strong>
                  </div>

                  <div>
                    <span>Items</span>
                    <strong>
                      {o.items?.reduce((sum, item) => sum + item.qty, 0) || 0} items
                    </strong>
                  </div>

                  <div>
                    <span>Payment</span>
                    <strong>{o.payment}</strong>
                  </div>

                  <div>
                    <span>Order Total</span>
                    <strong className="admin-order-total">
                      {money(o.total)}
                    </strong>
                  </div>

                </div>

                <div className="admin-order-footer">

                  <div className="admin-order-date">
                    <span>Order Date</span>
                    <strong>{o.date}</strong>
                  </div>

                  <label className="admin-status-control">
                    <span>Update Status</span>
                    <select
                      value={
                        orderStages.includes(o.status)
                          ? o.status
                          : "Order Placed"
                      }
                      onChange={e =>
                        updateOrderStatus(o.id, e.target.value)
                      }
                    >
                      {orderStages.map(stage => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </label>

                </div>

              </div>
            ))}

          </div>
        ) : (
          <div className="admin-no-orders">
            <div>📦</div>
            <h3>No orders yet</h3>
            <p>Customer orders will appear here after checkout.</p>
          </div>
        )}
      </section>

      {/* REVIEW MANAGEMENT */}
      <section className="admin-section admin-reviews-section">
        <div className="admin-section-heading">
          <div>
            <span>CUSTOMER FEEDBACK</span>
            <h2>Review Management</h2>
          </div>
          <span className="admin-section-caption">{reviews.length} total reviews</span>
        </div>

        <div className="admin-review-stats">
          <div><strong>{reviews.filter(r => r.status === "Pending").length}</strong><span>Pending</span></div>
          <div><strong>{reviews.filter(r => r.status === "Approved").length}</strong><span>Approved</span></div>
          <div><strong>{reviews.filter(r => r.status === "Hidden").length}</strong><span>Hidden</span></div>
        </div>

        {reviews.length ? (
          <div className="admin-review-list">
            {[...reviews].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(review => (
              <article className="admin-review-card" key={review.id}>
                <div className="admin-review-card-top">
                  <div>
                    <strong>{review.productName}</strong>
                    <span>{review.customerName} · {review.customerEmail}</span>
                  </div>
                  <span className={`review-status-badge ${String(review.status).toLowerCase()}`}>{review.status}</span>
                </div>
                <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div>
                <p>{review.comment}</p>
                <small>{review.dateLabel || "Review submitted"}</small>
                <div className="admin-review-actions">
                  {review.status !== "Approved" && (
                    <button type="button" className="review-approve-btn" onClick={() => setReviews(old => old.map(r => r.id === review.id ? { ...r, status: "Approved" } : r))}>Approve</button>
                  )}
                  {review.status !== "Hidden" && (
                    <button type="button" className="review-hide-btn" onClick={() => setReviews(old => old.map(r => r.id === review.id ? { ...r, status: "Hidden" } : r))}>Hide</button>
                  )}
                  <button type="button" className="review-delete-btn" onClick={() => { if (window.confirm("Delete this review permanently?")) setReviews(old => old.filter(r => r.id !== review.id)); }}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-no-reviews"><div>⭐</div><h3>No reviews yet</h3><p>Customer reviews will appear here after they submit feedback.</p></div>
        )}
      </section>



    </main>
  );
}

export default App;
