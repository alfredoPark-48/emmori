const PRODUCTS = [
 {id:"classic",name:"Classic Matcha Latte",category:"Matcha",desc:"Matcha suave con leche cremosa y hielo.",price:75,tag:"BEST SELLER",tone:"matcha"},
 {id:"strawberry",name:"Strawberry Matcha",category:"Especiales",desc:"Matcha con un toque dulce de fresa.",price:89,tag:"A LITTLE SWEET",tone:"strawberry"},
 {id:"vanilla",name:"Vanilla Matcha",category:"Matcha",desc:"Matcha frío con notas delicadas de vainilla.",price:85,tag:"SOFT & SMOOTH",tone:"vanilla"},
 {id:"coco",name:"Coco Matcha",category:"Especiales",desc:"Matcha con un toque tropical de coco.",price:89,tag:"TROPICAL MOOD",tone:"coco"}
];
const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(n);
const read = (k,d) => {try{return JSON.parse(localStorage.getItem(k)) ?? d}catch{return d}};
const write = (k,v) => localStorage.setItem(k,JSON.stringify(v));
let cart = read("emmori_cart",[]);
let currentUser = read("emmori_user",null);
let filter = "Todos";
let toastTimer;
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2500)}
function renderProducts(){
 const list=PRODUCTS.filter(p=>filter==="Todos"||p.category===filter);
 $("#productGrid").innerHTML=list.map(p=>`<article class="product-card"><div class="product-art"><span class="product-tag">${p.tag}</span><div class="cup drink-${p.tone}"></div></div><div class="product-info"><div><h3>${p.name}</h3><p>${p.desc}</p></div><span class="price">${money(p.price)}</span></div><button class="add-button" data-add="${p.id}">Agregar a mi bolsa +</button></article>`).join("");
}
function count(){return cart.reduce((a,b)=>a+b.qty,0)}
function renderCart(){
 $("#cartCount").textContent=count();$("#drawerCount").textContent=`(${count()})`;
 if(!cart.length){$("#cartItems").innerHTML='<div class="empty-cart">Tu bolsa está esperando algo delicioso.<br><br>Agrega tu primera bebida ✳</div>'}
 else $("#cartItems").innerHTML=cart.map(item=>{const p=PRODUCTS.find(x=>x.id===item.id);return `<div class="cart-row"><div class="mini-art"><div class="mini-cup"></div></div><div><b>${p.name}</b><small>${money(p.price)} · ${p.category}</small><div class="qty"><button data-qty="${p.id}" data-delta="-1">−</button><span>${item.qty}</span><button data-qty="${p.id}" data-delta="1">+</button></div></div><span class="cart-price">${money(p.price*item.qty)}</span></div>`}).join("");
 $("#subtotal").textContent=money(cart.reduce((s,i)=>s+PRODUCTS.find(p=>p.id===i.id).price*i.qty,0));
}
function add(id){const found=cart.find(x=>x.id===id);if(found)found.qty++;else cart.push({id,qty:1});write("emmori_cart",cart);renderCart();toast("Agregado a tu bolsa ✳")}
function changeQty(id,delta){const item=cart.find(x=>x.id===id);if(!item)return;item.qty+=delta;if(item.qty<=0)cart=cart.filter(x=>x.id!==id);write("emmori_cart",cart);renderCart()}
function openCart(){$("#overlay").classList.add("show");$("#cartDrawer").classList.add("open")}
function closeLayers(){$("#overlay").classList.remove("show");$("#cartDrawer").classList.remove("open");$("#modalWrap").classList.remove("show")}
function modal(content){$("#modalContent").innerHTML=content;$("#modalWrap").classList.add("show")}
function authModal(mode="login"){
 const signup=mode==="signup";
 modal(`<p class="eyebrow">WELCOME TO EMMORI</p><h2>${signup?"Crea tu cuenta.":"Qué gusto verte."}</h2><p>${signup?"Regístrate para consultar tus pedidos y guardar tus datos.":"Inicia sesión para consultar tu cuenta y tus pedidos."}</p>
 <form id="authForm"><div class="field"><label>Correo electrónico</label><input name="email" type="email" required placeholder="tu@correo.com"></div>${signup?'<div class="field"><label>Nombre completo</label><input name="name" required placeholder="Tu nombre"></div>':''}<div class="field"><label>Contraseña</label><input name="password" type="password" minlength="6" required placeholder="Mínimo 6 caracteres"></div><button class="button dark full" type="submit">${signup?"Crear cuenta":"Iniciar sesión"}</button></form><p class="form-note">Versión de demostración académica: las cuentas se guardan únicamente en este navegador. No uses una contraseña personal.</p><p class="switch-auth">${signup?'¿Ya tienes cuenta?':'¿Aún no tienes cuenta?'} <button class="link-button" id="switchAuth">${signup?"Inicia sesión":"Regístrate"}</button></p>`);
 $("#switchAuth").onclick=()=>authModal(signup?"login":"signup");
 $("#authForm").onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),email=d.get("email").trim().toLowerCase(),password=d.get("password");let users=read("emmori_users",{});if(signup){if(users[email])return toast("Ese correo ya está registrado.");users[email]={name:d.get("name"),password};write("emmori_users",users);currentUser={email,name:users[email].name};}else{if(!users[email]||users[email].password!==password)return toast("Correo o contraseña incorrectos.");currentUser={email,name:users[email].name};}write("emmori_user",currentUser);closeLayers();toast("¡Bienvenida/o a Emmori!");};
}
function checkout(){
 if(!cart.length)return toast("Tu bolsa está vacía.");
 if(!currentUser){closeLayers();authModal("login");toast("Inicia sesión para continuar.");return}
 const subtotal=cart.reduce((s,i)=>s+PRODUCTS.find(p=>p.id===i.id).price*i.qty,0);
 modal(`<p class="eyebrow">ALMOST YOURS</p><h2>Finalizar pedido.</h2><p>Hola, ${currentUser.name}. Completa los datos para preparar tu entrega.</p>
 <form id="checkoutForm"><div class="form-grid"><div class="field"><label>Nombre de quien recibe</label><input name="recipient" required value="${currentUser.name}"></div><div class="field"><label>Teléfono</label><input name="phone" required inputmode="tel" placeholder="55 0000 0000"></div><div class="field full-field"><label>Dirección completa</label><input name="address" required placeholder="Calle, número, colonia, alcaldía/municipio"></div><div class="field"><label>Referencias</label><input name="reference" placeholder="Color de fachada, entre calles..."></div><div class="field"><label>Forma de pago</label><select name="payment"><option value="Pago al recibir">Pago al recibir (coordinar)</option><option value="Transferencia">Transferencia (coordinar por WhatsApp)</option><option value="Pago en línea (demostración)">Pago en línea (demostración)</option></select></div><div class="field full-field"><label>Indicaciones adicionales</label><textarea name="notes" rows="2" placeholder="Sin azúcar, tocar el timbre..."></textarea></div></div><div class="notice">Subtotal: <b>${money(subtotal)}</b><br>Envío: se confirma según cobertura y distancia. El pago en línea está en modo demostración; no se realizará ningún cargo.</div><button class="button dark full" type="submit">Confirmar pedido</button></form>`);
 $("#checkoutForm").onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target).entries());const order={id:"EM-"+Date.now().toString().slice(-7),date:new Date().toLocaleString("es-MX"),user:currentUser.email,customer:d,items:cart.map(x=>({...x})),subtotal,status:"Pedido recibido",payment:d.payment};let orders=read("emmori_orders",[]);orders.unshift(order);write("emmori_orders",orders);cart=[];write("emmori_cart",cart);renderCart();modal(`<p class="eyebrow">THANK YOU</p><h2>¡Pedido recibido!</h2><p>Tu número de pedido es <b>${order.id}</b>. En esta demostración, el pedido quedó registrado localmente.</p><div class="notice">Estado: <b>Pedido recibido</b><br>Total de productos: <b>${money(subtotal)}</b><br>Entrega: domicilio</div><button class="button dark full" id="waOrder">Enviar pedido por WhatsApp</button><button class="button full" style="margin-top:8px;background:#eeeee5" id="seeOrders">Ver mis pedidos</button>`);$("#waOrder").onclick=()=>{const phone="";const lines=order.items.map(i=>{const p=PRODUCTS.find(x=>x.id===i.id);return `${i.qty} x ${p.name}`}).join("%0A");const msg=`Hola Emmori, hice el pedido ${order.id}.%0A${lines}%0AEntrega: ${d.address}%0ATotal productos: ${money(subtotal)}%0AForma de pago: ${d.payment}`;if(!phone){toast("Configura el número de WhatsApp en app.js para habilitar el envío directo.");return}window.open(`https://wa.me/${phone}?text=${msg}`,"_blank")};$("#seeOrders").onclick=()=>showOrders();};
}
function showOrders(){
 if(!currentUser){authModal();return}
 const orders=read("emmori_orders",[]).filter(o=>o.user===currentUser.email);
 modal(`<p class="eyebrow">YOUR EMMORI ORDERS</p><h2>Mis pedidos.</h2>${orders.length?orders.map(o=>`<div class="order-card"><h3>${o.id}</h3><p>${o.date} · ${money(o.subtotal)}</p><span class="status">${o.status}</span><p>${o.items.map(i=>`${i.qty} × ${PRODUCTS.find(p=>p.id===i.id).name}`).join("<br>")}</p></div>`).join(""):'<p>Aún no tienes pedidos. Tu primer matcha te espera.</p>'}`);
}
function admin(){
 const orders=read("emmori_orders",[]),total=orders.reduce((s,o)=>s+o.subtotal,0);
 modal(`<p class="eyebrow">STORE MANAGEMENT</p><h2>Panel de administración.</h2><p>Vista académica de operación e inventario. En producción debe protegerse con autenticación y permisos de administrador.</p><div class="admin-grid"><div class="admin-stat"><b>${orders.length}</b><small>Pedidos registrados</small></div><div class="admin-stat"><b>${money(total)}</b><small>Ventas registradas (demo)</small></div></div><h3 style="font:22px 'Playfair Display';margin:25px 0 5px">Gestión de pedidos</h3>${orders.length?orders.map(o=>`<div class="admin-order"><b>${o.id}</b> · ${money(o.subtotal)}<br><small>${o.customer.recipient} · ${o.customer.address}</small><br><select data-status="${o.id}">${["Pedido recibido","Pago confirmado","En preparación","En camino","Entregado","Cancelado"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></div>`).join(""):'<p>No hay pedidos todavía.</p>'}<h3 style="font:22px 'Playfair Display';margin:25px 0 5px">Inventario de catálogo</h3>${PRODUCTS.map(p=>`<div class="admin-order">${p.name}<span style="float:right">${money(p.price)}</span></div>`).join("")}`);
 document.querySelectorAll("[data-status]").forEach(sel=>sel.onchange=()=>{let all=read("emmori_orders",[]);const o=all.find(x=>x.id===sel.dataset.status);if(o){o.status=sel.value;write("emmori_orders",all);toast("Estado actualizado.")}});
}
$("#productGrid").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(b)add(b.dataset.add)});
$("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;filter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
$("#cartItems").addEventListener("click",e=>{const b=e.target.closest("[data-qty]");if(b)changeQty(b.dataset.qty,Number(b.dataset.delta))});
$("#cartBtn").onclick=openCart;$("#overlay").onclick=closeLayers;document.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeLayers);
$("#accountBtn").onclick=()=>currentUser?modal(`<p class="eyebrow">MY ACCOUNT</p><h2>Hola, ${currentUser.name}.</h2><p>${currentUser.email}</p><button class="button dark full" id="myOrders">Consultar mis pedidos</button><button class="button full" id="logout" style="margin-top:8px;background:#eeeee5">Cerrar sesión</button>`):authModal();
$("#modalContent").addEventListener("click",e=>{if(e.target.id==="myOrders")showOrders();if(e.target.id==="logout"){currentUser=null;localStorage.removeItem("emmori_user");closeLayers();toast("Sesión cerrada.")}});
$("#checkoutBtn").onclick=checkout;$("#ordersFooter").onclick=e=>{e.preventDefault();showOrders()};$("#adminLink").onclick=e=>{e.preventDefault();admin()};
$("#menuToggle").onclick=()=>{const nav=$(".desktop-nav");nav.style.display=nav.style.display==="flex"?"none":"flex";nav.style.position="absolute";nav.style.top="72px";nav.style.left="0";nav.style.right="0";nav.style.padding="20px";nav.style.background="var(--paper)";nav.style.flexDirection="column";nav.style.zIndex="12"};
renderProducts();renderCart();
