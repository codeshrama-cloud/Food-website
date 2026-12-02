document.querySelectorAll("img").forEach(img => {
  img.addEventListener("error", () => {
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    img.src = "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#26352b"/><stop offset="1" stop-color="#10171c"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><text x="400" y="245" fill="#ffffff" font-family="Arial,sans-serif" font-size="52" font-weight="bold" text-anchor="middle">Feastify</text><text x="400" y="300" fill="#00c604" font-family="Arial,sans-serif" font-size="25" text-anchor="middle">Fresh • Tasty • Delicious</text></svg>'
    );
  }, { once: true });
});
const nav = document.querySelector(".navigation-wrap");
window.addEventListener("scroll", () => {
  if (nav) nav.classList.toggle("scroll-on", document.documentElement.scrollTop > 20);
});

document.querySelectorAll(".nav-link, .nav-contact-btn").forEach(link => {
  link.addEventListener("click", () => document.querySelector(".navbar-collapse.collapse")?.classList.remove("show"));
});

const cart = new Map();
const menuList = document.getElementById("menu-list");
const cartItemsContainer = document.getElementById("cart-items");
const cartCountElement = document.getElementById("cart-count");
const cartTotalElement = document.getElementById("cart-total");
const checkoutButton = document.getElementById("checkout-btn");

function money(value) {
  return "₹" + Number(value).toLocaleString("en-IN");
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[c]);
}
function showMessage(message) {
  let toast = document.getElementById("feastify-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "feastify-toast";
    Object.assign(toast.style, {
      position: "fixed", bottom: "25px", right: "25px", background: "#00c604",
      color: "#fff", padding: "15px 25px", borderRadius: "8px",
      zIndex: "2000", display: "none"
    });
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.display = "block";
  clearTimeout(window.feastifyToastTimer);
  window.feastifyToastTimer = setTimeout(() => toast.style.display = "none", 2500);
}

let menuProducts = [];

function renderMenu(items) {
  menuProducts = items;
  renderMenuCards();
}

function renderMenuCards() {
  if (!menuList) return;

  if (!menuProducts.length) {
    menuList.innerHTML = `
      <div class="col-12 text-center">
        <p>No food items are available right now.</p>
      </div>`;
    return;
  }

  menuList.innerHTML = menuProducts.map(item => {
    const cartItem = cart.get(item.id);
    const quantity = cartItem ? cartItem.quantity : 0;

    return `
      <div class="col-lg-4 col-md-6 mb-5">
        <div class="card">
          <img src="${safe(item.image_url || "https://via.placeholder.com/800x500?text=Feastify")}"
               class="img-fluid" alt="${safe(item.name)}">

          <div class="p-4">
            <h4>${safe(item.name)}</h4>
            <p>${safe(item.description || "Freshly prepared at Feastify")}</p>
            <span>${money(item.price)}</span>

            ${
              quantity > 0
              ? `
                <div class="menu-quantity">
                  <button type="button"
                    class="menu-qty-btn"
                    data-menu-action="decrease"
                    data-id="${item.id}"
                    aria-label="Decrease quantity">−</button>

                  <span class="menu-qty-value">${quantity}</span>

                  <button type="button"
                    class="menu-qty-btn"
                    data-menu-action="increase"
                    data-id="${item.id}"
                    aria-label="Increase quantity">+</button>
                </div>
              `
              : `
                <button class="mt-4 main-btn add-to-cart-btn"
                  type="button"
                  data-menu-action="add"
                  data-id="${item.id}">
                  <i class="fas fa-shopping-basket me-2"></i>
                  Order Now
                </button>
              `
            }
          </div>
        </div>
      </div>`;
  }).join("");
}

async function loadMenu() {
  try {
    const response = await fetch("/api/menu");
    if (!response.ok) throw new Error("Could not load menu.");
    renderMenu(await response.json());
  } catch (error) {
    if (menuList) menuList.innerHTML = '<div class="col-12 text-center"><p>Unable to load menu. Please start the Python server and refresh.</p></div>';
    console.error(error);
  }
}

function renderCart() {
  const entries = [...cart.values()];
  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const total = entries.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartCountElement.textContent = count;
  cartTotalElement.textContent = money(total);
  checkoutButton.disabled = entries.length === 0;

  if (!entries.length) {
    cartItemsContainer.innerHTML = `<div class="empty-cart">
      <i class="fas fa-shopping-basket"></i><h4>Your cart is empty</h4>
      <p>Add something delicious from our menu!</p>
      <a href="#explore-food" class="main-btn">Explore Foods</a></div>`;
    return;
  }
  cartItemsContainer.innerHTML = entries.map(item => `
    <div class="cart-item">
      <div class="cart-item-info"><h4>${safe(item.name)}</h4>
        <span class="cart-item-price">${money(item.price)} each</span></div>
      <div class="cart-item-controls">
        <div class="quantity-control">
          <button type="button" class="quantity-btn" data-action="decrease" data-id="${item.id}">−</button>
          <span class="quantity-value">${item.quantity}</span>
          <button type="button" class="quantity-btn" data-action="increase" data-id="${item.id}">+</button>
        </div>
        <strong class="cart-line-total">${money(item.price * item.quantity)}</strong>
        <button type="button" class="remove-cart-item" data-action="remove" data-id="${item.id}">
          <i class="fas fa-trash-alt"></i> Remove</button>
      </div>
    </div>`).join("");
}

menuList?.addEventListener("click", event => {
  const button = event.target.closest("[data-menu-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.menuAction;

  const product = menuProducts.find(item => item.id === id);
  if (!product) return;

  const existing = cart.get(id);

  if (action === "add") {
    cart.set(id, {
      id: product.id,
      name: product.name,
      price: Number(product.price),
      quantity: 1
    });

    showMessage(product.name + " added to your cart!");
  }

  else if (action === "increase" && existing) {
    existing.quantity++;
  }

  else if (action === "decrease" && existing) {
    existing.quantity--;

    if (existing.quantity <= 0) {
      cart.delete(id);
    }
  }

  renderCart();
  renderMenuCards();
});

cartItemsContainer?.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const item = cart.get(Number(button.dataset.id));
  if (!item) return;

  if (button.dataset.action === "increase") {
    item.quantity++;
  }

  if (button.dataset.action === "decrease") {
    item.quantity--;
  }

  if (button.dataset.action === "remove" || item.quantity <= 0) {
    cart.delete(item.id);
  }

  renderCart();
  renderMenuCards();
});

checkoutButton?.addEventListener("click", async () => {
  if (!cart.size) return;
  const customer_name = prompt("Enter your full name:");
  if (!customer_name) return;
  const phone = prompt("Enter your phone number:");
  if (!phone) return;
  const address = prompt("Enter your delivery address:");
  if (!address) return;
  checkoutButton.disabled = true;
  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name, phone, address,
        items: [...cart.values()].map(item => ({ id: item.id, quantity: item.quantity }))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Order could not be placed.");
    cart.clear();
    renderCart();
    alert(`Thank you! Your Feastify order #${result.order_id} has been placed. Total: ${money(result.total)}. Status: ${result.status}`);
  } catch (error) {
    alert(error.message);
    checkoutButton.disabled = false;
  }
});

document.querySelectorAll(".main-btn").forEach(button => {
  const label = button.textContent.trim().toLowerCase();
  if (label.includes("learn more")) button.addEventListener("click", () => document.querySelector("#story")?.scrollIntoView({behavior:"smooth"}));
  if (label.includes("book online")) button.addEventListener("click", () => showMessage("Online booking feature coming soon!"));
});


const contactForm = document.getElementById("contact-form");
contactForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const submitButton = document.getElementById("contact-submit");
  const feedback = document.getElementById("contact-feedback");
  const payload = Object.fromEntries(new FormData(contactForm).entries());
  submitButton.disabled = true;
  feedback.textContent = "Sending...";
  feedback.className = "contact-feedback";
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Your message could not be sent.");
    contactForm.reset();
    feedback.textContent = result.message;
    feedback.className = "contact-feedback success";
  } catch (error) {
    feedback.textContent = error.message;
    feedback.className = "contact-feedback error";
  } finally {
    submitButton.disabled = false;
  }
});

const topButton = document.createElement("button");
topButton.textContent = "↑";
Object.assign(topButton.style, {
  position:"fixed", bottom:"25px", left:"25px", width:"45px", height:"45px",
  border:"none", borderRadius:"50%", background:"#00c604", color:"#fff",
  fontSize:"25px", cursor:"pointer", display:"none", zIndex:"1000"
});
document.body.appendChild(topButton);
window.addEventListener("scroll", () => topButton.style.display = window.scrollY > 300 ? "block" : "none");
topButton.addEventListener("click", () => window.scrollTo({top:0, behavior:"smooth"}));

renderCart();
loadMenu();
