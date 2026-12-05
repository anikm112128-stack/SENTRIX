/* SENTRIX prototype interactions.
   Shopping data is stored in this browser. Product details are looked up by
   barcode through Open Food Facts; price estimates remain editable estimates. */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = value => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR"}).format(Number(value)||0);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const STORE_KEY = "sentrix-basket-v2";
const EVENT_KEY = "sentrix-events-v1";
const sampleProducts = [
 {id:"demo-001",name:"Classic salted potato chips",brand:"Demo Foods",barcode:"8900000000011",price:30,category:"Snacks",description:"Crispy salted potato chips. Sample catalogue item.",image:"",quantity:"52 g"},
 {id:"demo-002",name:"Whole wheat bread",brand:"Daily Bake",barcode:"8900000000028",price:45,category:"Bakery",description:"Sliced whole wheat bread. Sample catalogue item.",image:"",quantity:"400 g"},
 {id:"demo-003",name:"Orange juice",brand:"Fresh Press",barcode:"8900000000035",price:110,category:"Beverages",description:"Orange juice drink. Sample catalogue item.",image:"",quantity:"1 L"},
 {id:"demo-004",name:"Dark chocolate",brand:"Cocoa House",barcode:"8900000000042",price:95,category:"Snacks",description:"Dark chocolate bar. Sample catalogue item.",image:"",quantity:"80 g"},
 {id:"demo-005",name:"Hand wash",brand:"Pure Care",barcode:"8900000000059",price:85,category:"Personal care",description:"Liquid hand wash. Sample catalogue item.",image:"",quantity:"200 ml"},
 {id:"demo-006",name:"Basmati rice",brand:"Harvest Select",barcode:"8900000000066",price:145,category:"Groceries",description:"Long-grain basmati rice. Sample catalogue item.",image:"",quantity:"1 kg"}
];
const stores = [
 {name:"Style District",category:"Fashion",zone:"Fashion Avenue",floor:"Level 1"},
 {name:"Urban Threads",category:"Fashion",zone:"Fashion Avenue",floor:"Level 1"},
 {name:"Tech Point",category:"Electronics",zone:"Tech Hub",floor:"Level 1"},
 {name:"Gadget Gallery",category:"Electronics",zone:"Tech Hub",floor:"Level 1"},
 {name:"Spice Route",category:"Dining",zone:"Food Court",floor:"Level 1"},
 {name:"Green Bowl",category:"Dining",zone:"Food Court",floor:"Level 1"},
 {name:"Daily Needs",category:"Groceries",zone:"Central Atrium",floor:"Level 1"},
 {name:"Customer Desk",category:"Services",zone:"Main Entrance",floor:"Level 1"}
];
const zones = [
 {name:"Food Court",level:86,state:"Busy",visitors:214,stores:["Spice Route","Green Bowl"]},
 {name:"Fashion Avenue",level:58,state:"Moderate",visitors:142,stores:["Style District","Urban Threads"]},
 {name:"Tech Hub",level:34,state:"Quiet",visitors:81,stores:["Tech Point","Gadget Gallery"]},
 {name:"Central Atrium",level:63,state:"Moderate",visitors:156,stores:["Daily Needs"]},
 {name:"Main Entrance",level:72,state:"Busy",visitors:178,stores:["Customer Desk"]}
];
let basket = loadJson(STORE_KEY, []);
let activity = loadJson(EVENT_KEY, null) || makeSampleEvents();
let mediaStream = null;
let scanLoop = null;
let barcodeDetector = null;

function loadJson(key, fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function saveBasket(){localStorage.setItem(STORE_KEY,JSON.stringify(basket));renderBasket()}
function saveEvents(){localStorage.setItem(EVENT_KEY,JSON.stringify(activity))}
function makeSampleEvents(){
 const now=Date.now();
 return Array.from({length:16},(_,i)=>({id:"EV-"+String(1048-i),type:i%4===0?"EXIT":"ENTRY",zone:zones[i%zones.length].name,source:"SAMPLE",time:new Date(now-i*7*60000).toISOString()}));
}
function toast(message){const node=$("#toast");node.textContent=message;node.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove("show"),3200)}
function showView(name){
 $$(".view").forEach(view=>view.classList.toggle("active",view.id==="view-"+name));
 $$(".side-link").forEach(button=>button.classList.toggle("active",button.dataset.view===name));
 const active=$(`.side-link[data-view="${name}"]`);
 $("#breadcrumbName").textContent=active?active.textContent.trim():name;
 if(name==="basket")renderBasketItems();
 if(name==="overview")renderOperations();
 if(name==="zones")renderZones();
 if(name==="events")renderEvents();
 window.scrollTo({top:0,behavior:"smooth"});
}
$$("[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
$$("[data-go]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.go)));

function estimatePrice(product){
 if(product.price && Number(product.price)>0)return Number(product.price);
 const category=(product.category||"").toLowerCase();
 if(category.includes("beverage")||category.includes("drink"))return 60;
 if(category.includes("snack")||category.includes("chocolate"))return 50;
 if(category.includes("personal")||category.includes("beauty"))return 100;
 if(category.includes("dairy"))return 65;
 if(category.includes("bakery"))return 45;
 if(category.includes("fruit")||category.includes("vegetable"))return 40;
 if(category.includes("grocery")||category.includes("food"))return 90;
 return 100;
}
function productFromOff(data, barcode){
 const p=data.product||{};
 const category=(p.categories||"").split(",").map(s=>s.trim()).filter(Boolean).slice(0,3).join(", ")||"Uncategorised";
 return {id:"barcode-"+barcode,barcode,name:p.product_name||p.product_name_en||"Unknown product",brand:p.brands||"Brand not listed",category,quantity:p.quantity||"",description:[p.generic_name,p.ingredients_text].filter(Boolean).join(" · ")||"No additional description is available in the product database.",image:p.image_front_small_url||p.image_url||"",nutriscore:p.nutriscore_grade||"",price:estimatePrice({category}),source:"Open Food Facts"};
}
async function lookupBarcode(raw){
 const barcode=String(raw||"").replace(/\D/g,"");
 if(barcode.length<8||barcode.length>14){toast("Enter a valid 8–14 digit barcode.");return}
 $("#scanStatus").textContent="Looking up barcode "+barcode+"…";
 const demo=sampleProducts.find(p=>p.barcode===barcode);
 if(demo){addProduct(demo);$("#scanStatus").textContent="Sample catalogue match found.";return}
 try{
  const response=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(barcode)+".json",{headers:{"Accept":"application/json"}});
  if(!response.ok)throw new Error("Product lookup is unavailable");
  const data=await response.json();
  if(data.status!==1||!data.product)throw new Error("No matching product was found. You can add it manually.");
  const product=productFromOff(data,barcode);
  addProduct(product);
  $("#scanStatus").textContent="Product details found. Review the estimated price in your basket.";
 }catch(error){$("#scanStatus").textContent=error.message;toast(error.message)}
}
$("#lookupBarcode").addEventListener("click",()=>lookupBarcode($("#barcodeInput").value));
$("#barcodeInput").addEventListener("keydown",event=>{if(event.key==="Enter")lookupBarcode(event.currentTarget.value)});

function renderCatalog(){
 $("#catalogGrid").innerHTML=sampleProducts.map(p=>`<article class="catalog-item"><div class="product-placeholder">${escapeHtml(p.category.slice(0,1).toUpperCase())}</div><div class="catalog-info"><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.brand)} · ${escapeHtml(p.quantity)}</small><strong>${money(p.price)}</strong><button data-add="${p.id}">Add to basket ＋</button></div></article>`).join("");
 $$("[data-add]").forEach(button=>button.addEventListener("click",()=>addProduct(sampleProducts.find(p=>p.id===button.dataset.add))));
}
function addProduct(product){
 if(!product)return;
 const existing=basket.find(item=>item.id===product.id|| (product.barcode&&item.barcode===product.barcode));
 if(existing)existing.qty+=1;
 else basket.push({...product,price:estimatePrice(product),qty:1});
 saveBasket();toast(product.name+" added to basket.");
}
function basketTotal(){return basket.reduce((sum,item)=>sum+(Number(item.price)||0)*(Number(item.qty)||0),0)}
function renderBasket(){
 const count=basket.reduce((sum,item)=>sum+item.qty,0);
 $("#basketBadge").textContent=count;$("#basketCount").textContent=count+" item"+(count===1?"":"s");
 $("#basketTotal").textContent=money(basketTotal());
 $("#basketPreview").innerHTML=basket.length?basket.map(item=>`<div class="preview-item"><span class="preview-thumb">${escapeHtml(item.name.slice(0,1))}</span><div><b>${escapeHtml(item.name)}</b><small>${item.qty} × ${money(item.price)}</small></div><strong>${money(item.price*item.qty)}</strong></div>`).join(""):'<div class="empty-basket">Your basket is empty.<br>Scan or add a product to begin.</div>';
 renderBasketItems();
}
function renderBasketItems(){
 const host=$("#basketItems");if(!host)return;
 if(!basket.length){host.innerHTML='<div class="empty-basket">Your basket is empty. Add a product from Smart shopping.</div>'}
 else host.innerHTML=basket.map(item=>`<article class="basket-line"><div class="basket-product-thumb">${item.image?`<img src="${escapeHtml(item.image)}" alt="">`:escapeHtml(item.name.slice(0,1).toUpperCase())}</div><div class="basket-product-info"><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.brand)} · ${escapeHtml(item.category)}</small><button class="text-button" data-details="${escapeHtml(item.id)}">View item information</button></div><label class="price-edit">EST. PRICE<input type="number" min="0" step=".5" value="${Number(item.price)||0}" data-price="${escapeHtml(item.id)}"></label><div class="qty-control"><button data-qty="${escapeHtml(item.id)}" data-change="-1" aria-label="Decrease quantity">−</button><b>${item.qty}</b><button data-qty="${escapeHtml(item.id)}" data-change="1" aria-label="Increase quantity">＋</button></div><strong class="line-total">${money(item.price*item.qty)}</strong><button class="remove-item" data-remove="${escapeHtml(item.id)}" aria-label="Remove item">×</button></article>`).join("");
 $("#summaryQty").textContent=basket.reduce((s,i)=>s+i.qty,0);
 $("#summarySubtotal").textContent=money(basketTotal());$("#summaryTotal").textContent=money(basketTotal());
 $$("[data-qty]").forEach(button=>button.addEventListener("click",()=>{const item=basket.find(i=>i.id===button.dataset.qty);if(!item)return;item.qty+=Number(button.dataset.change);if(item.qty<=0)basket=basket.filter(i=>i!==item);saveBasket()}));
 $$("[data-remove]").forEach(button=>button.addEventListener("click",()=>{basket=basket.filter(i=>i.id!==button.dataset.remove);saveBasket()}));
 $$("[data-price]").forEach(input=>input.addEventListener("change",()=>{const item=basket.find(i=>i.id===input.dataset.price);if(!item)return;item.price=Math.max(0,Number(input.value)||0);saveBasket()}));
 $$("[data-details]").forEach(button=>button.addEventListener("click",()=>showProductDetails(basket.find(i=>i.id===button.dataset.details))));
}
function showProductDetails(item){
 if(!item)return;
 $("#productModalBody").innerHTML=`<div class="modal-product-image">${item.image?`<img src="${escapeHtml(item.image)}" alt="">`:"▣"}</div><span class="mini-kicker">PRODUCT INFORMATION</span><h2 id="modalTitle">${escapeHtml(item.name)}</h2><p class="modal-brand">${escapeHtml(item.brand||"Brand not listed")}</p><div class="detail-grid"><div><small>BARCODE</small><b>${escapeHtml(item.barcode||"Not available")}</b></div><div><small>CATEGORY</small><b>${escapeHtml(item.category||"Not listed")}</b></div><div><small>PACK SIZE</small><b>${escapeHtml(item.quantity||"Not listed")}</b></div><div><small>ESTIMATED PRICE</small><b>${money(item.price)}</b></div></div><p class="product-description">${escapeHtml(item.description||"No extra product information available.")}</p><p class="estimate-note">Product details may come from a public catalogue. Price is an editable estimate, not a verified store price.</p>`;
 $("#productModal").hidden=false;
}
$("#closeProductModal").addEventListener("click",()=>$("#productModal").hidden=true);
$("#productModal").addEventListener("click",e=>{if(e.target.id==="productModal")$("#productModal").hidden=true});
$("#clearBasket").addEventListener("click",()=>{basket=[];saveBasket();toast("Basket cleared.")});
function downloadCsv(name,rows){const csv=rows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=name;link.click();URL.revokeObjectURL(url)}
$("#exportBasket").addEventListener("click",()=>{if(!basket.length){toast("Your basket is empty.");return}downloadCsv("sentrix-shopping-basket.csv",[["Product","Barcode","Quantity","Estimated unit price (INR)","Line total (INR)"],...basket.map(i=>[i.name,i.barcode,i.qty,i.price,i.qty*i.price]),["Estimated total","","","",basketTotal()]])});

async function startScanner(){
 if(!("BarcodeDetector" in window)){toast("Barcode scanning is not supported in this browser. Use manual barcode entry or scan from an image.");return}
 try{
  barcodeDetector=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","qr_code"]});
  mediaStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
  $("#scannerVideo").srcObject=mediaStream;$("#cameraStage").hidden=false;$("#scannerStatus").textContent="Camera ready. Hold the barcode inside the guide.";
  scanLoop=setInterval(async()=>{try{const codes=await barcodeDetector.detect($("#scannerVideo"));if(codes.length){stopScanner();$("#barcodeInput").value=codes[0].rawValue;lookupBarcode(codes[0].rawValue)}}catch{}},350);
 }catch(error){toast("Could not open the camera. Check browser permissions and use HTTPS.");}
}
function stopScanner(){if(scanLoop)clearInterval(scanLoop);scanLoop=null;if(mediaStream)mediaStream.getTracks().forEach(track=>track.stop());mediaStream=null;$("#cameraStage").hidden=true}
$("#startScanner").addEventListener("click",startScanner);$("#stopScanner").addEventListener("click",stopScanner);
$("#barcodeImage").addEventListener("change",async event=>{
 const file=event.target.files[0];if(!file)return;
 if(!("BarcodeDetector" in window)){toast("Image barcode detection is not supported in this browser. Enter the barcode manually.");return}
 try{const detector=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","qr_code"]});const bitmap=await createImageBitmap(file);const codes=await detector.detect(bitmap);bitmap.close();if(!codes.length)throw new Error("No barcode was found in that image.");$("#barcodeInput").value=codes[0].rawValue;lookupBarcode(codes[0].rawValue)}catch(error){toast(error.message||"Could not read the barcode image.")}event.target.value="";
});

function renderStores(query=""){
 const matches=stores.filter(s=>(s.name+" "+s.category+" "+s.zone).toLowerCase().includes(query.toLowerCase()));
 $("#storeDirectory").innerHTML=matches.length?matches.map(s=>`<button class="store-row" data-store-zone="${escapeHtml(s.zone)}"><span class="store-icon">⌂</span><span><b>${escapeHtml(s.name)}</b><small>${escapeHtml(s.category)} · ${escapeHtml(s.floor)}</small></span><span>↗</span></button>`).join(""):'<p class="empty-basket">No matching stores found.</p>';
 $$("[data-store-zone]").forEach(button=>button.addEventListener("click",()=>selectZone(button.dataset.storeZone)));
}
function selectZone(name){
 const zone=zones.find(z=>z.name===name);if(!zone)return;
 $$(".map-zone").forEach(button=>button.classList.toggle("selected",button.dataset.zone===name));
 $("#selectedZone").innerHTML=`<span class="mini-kicker">SELECTED AREA</span><h3>${escapeHtml(zone.name)}</h3><p><span class="activity-pill ${zone.state.toLowerCase()}">${zone.state} activity</span> · ${zone.visitors} sample visitors</p><div class="zone-store-list">${zone.stores.map(store=>`<span>⌂ &nbsp;${escapeHtml(store)}</span>`).join("")}</div>`;
}
$$("[data-zone]").forEach(button=>button.addEventListener("click",()=>selectZone(button.dataset.zone)));
$("#storeSearch").addEventListener("input",e=>renderStores(e.target.value));


/* Mall guide: the model is instructed to answer only from this sample directory. */
const assistantLocations = [
 {name:"Food Court",keywords:["food court","restaurant","dining","eat","food"],stores:["Spice Route","Green Bowl"],landmark:"Near the east side of the Level 1 map, opposite Fashion Avenue."},
 {name:"Fashion Avenue",keywords:["fashion","clothes","clothing","apparel","dress"],stores:["Style District","Urban Threads"],landmark:"On the west side of Level 1, across the main corridor from the Food Court."},
 {name:"Tech Hub",keywords:["tech","electronics","phone","laptop","gadget"],stores:["Tech Point","Gadget Gallery"],landmark:"On the south-west side of Level 1, below Fashion Avenue on the sample map."},
 {name:"Central Atrium",keywords:["atrium","central","daily needs","grocery","groceries"],stores:["Daily Needs"],landmark:"In the central-eastern part of Level 1, beside the main corridor."},
 {name:"Main Entrance",keywords:["entrance","entry","customer desk","help desk","information desk"],stores:["Customer Desk"],landmark:"At the centre of the south entrance side of Level 1."}
];
function addAssistantMessage(text,kind="bot"){
 const host=$("#assistantMessages"),node=document.createElement("div");
 node.className="assistant-message "+kind;
 const safe=escapeHtml(text).replace(/\n/g,"<br>");
 node.innerHTML=(kind==="bot"?'<span class="message-avatar">S</span>':'')+'<div><small>'+(kind==="bot"?"SENTRIX ASSISTANT":"YOU")+'</small><p>'+safe+'</p></div>';
 host.appendChild(node);host.scrollTop=host.scrollHeight;
}
function highlightAssistantLocation(name){
 const location=assistantLocations.find(item=>item.name===name);
 $(".mini-map-zone").forEach(button=>button.classList.toggle("selected",!!location&&button.dataset.miniZone===name));
 if(!location){$("#assistantMapHint").textContent="No matching section found on the sample map.";$("#assistantLocationResult").innerHTML='<span class="mini-kicker">SELECTED LOCATION</span><b>No exact match</b><p>Try a store name, category or facility shown in the sample directory.</p>';return}
 $("#assistantMapHint").textContent=location.name+" highlighted on the sample map.";
 $("#assistantLocationResult").innerHTML='<span class="mini-kicker">SELECTED LOCATION · LEVEL 1</span><b>'+escapeHtml(location.name)+'</b><p>'+escapeHtml(location.landmark)+'</p><small>Stores: '+escapeHtml(location.stores.join(", "))+'</small>';
}
function localLocationMatch(question){
 const q=question.toLowerCase();
 return assistantLocations.find(item=>item.keywords.some(word=>q.includes(word))||item.stores.some(store=>q.includes(store.toLowerCase())));
}
async function askMallAssistant(question){
 const q=String(question||"").trim();if(!q)return;
 addAssistantMessage(q,"user");$("#assistantInput").value="";
 const send=$("#assistantSend");send.disabled=true;send.textContent="Thinking…";
 const match=localLocationMatch(q);if(match)highlightAssistantLocation(match.name);
 const pending=document.createElement("div");pending.className="assistant-message bot assistant-pending";pending.innerHTML='<span class="message-avatar">S</span><div><small>SENTRIX ASSISTANT</small><p>Checking the sample mall directory…</p></div>';$("#assistantMessages").appendChild(pending);
 try{
  const response=await fetch("/api/mall-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"The mall assistant is unavailable right now.");
  pending.remove();addAssistantMessage(data.answer||"I couldn't find that in the sample mall directory.");
  const located=assistantLocations.find(item=>data.location===item.name)||match;
  if(located)highlightAssistantLocation(located.name);
  else if(data.location)highlightAssistantLocation(data.location);
 }catch(error){
  pending.remove();
  if(error.message.includes("not configured")){
   addAssistantMessage("The AI guide needs an Adaption API key. Add ADAPTION_API_KEY in Vercel's Environment Variables, then redeploy. The sample map and directory remain available while you configure it.");
  }else addAssistantMessage(error.message+" Please try again.");
 }finally{send.disabled=false;send.innerHTML='Ask <span>→</span>'}
}
$("#assistantForm").addEventListener("submit",event=>{event.preventDefault();askMallAssistant($("#assistantInput").value)});
$("[data-ask]").forEach(button=>button.addEventListener("click",()=>askMallAssistant(button.dataset.ask)));
$("[data-mini-zone]").forEach(button=>button.addEventListener("click",()=>{const loc=assistantLocations.find(item=>item.name===button.dataset.miniZone);if(loc){highlightAssistantLocation(loc.name);addAssistantMessage(loc.name+" is on Level 1. "+loc.landmark+" Stores here: "+loc.stores.join(", "));}}));

function renderFootfall(){
 const values=[22,30,38,52,67,83,76,91,72,57,43,31];
 $("#footfallChart").innerHTML=values.map((v,i)=>`<div class="bar-column"><div class="bar-value">${v}</div><div class="bar-track"><i style="height:${v}%"></i></div><small>${["9a","10a","11a","12p","1p","2p","3p","4p","5p","6p","7p","8p"][i]}</small></div>`).join("");
}
function renderZoneRows(target,compact=false){
 target.innerHTML=zones.map(z=>`<div class="zone-progress"><div class="zone-progress-head"><b>${escapeHtml(z.name)}</b><span class="activity-pill ${z.state.toLowerCase()}">${z.state}</span></div><div class="progress-track"><i style="width:${z.level}%"></i></div><small>${z.visitors} sample visitors · ${z.level}% relative activity</small></div>`).join("");
}
function renderOperations(){
 renderFootfall();renderZoneRows($("#overviewZones"),true);
 const entries=activity.filter(e=>e.type==="ENTRY").length,exits=activity.filter(e=>e.type==="EXIT").length;
 $("#visitsMetric").textContent=(1284+activity.length-16).toLocaleString("en-IN");
 $("#entriesMetric").textContent=(672+entries-12).toLocaleString("en-IN");
 $("#exitsMetric").textContent=(612+exits-4).toLocaleString("en-IN");
 $("#busyMetric").textContent=zones.reduce((a,b)=>a.level>b.level?a:b).name;
 $("#recentEvents").innerHTML=activity.slice(0,5).map(eventRow).join("");
}
function renderZones(){
 $("#zoneCards").innerHTML=zones.map(z=>`<article class="surface zone-card"><div class="zone-card-top"><span class="mini-kicker">MALL ZONE</span><span class="activity-pill ${z.state.toLowerCase()}">${z.state}</span></div><h2>${escapeHtml(z.name)}</h2><strong>${z.level}%</strong><small>Relative activity index</small><div class="progress-track"><i style="width:${z.level}%"></i></div><p>${z.visitors} sample visitors</p><div class="zone-stores">${z.stores.map(s=>"<span>"+escapeHtml(s)+"</span>").join("")}</div></article>`).join("");
}
function eventRow(event){return `<div class="event-row"><span class="event-dot ${event.type.toLowerCase()}"></span><b>${escapeHtml(event.type)}</b><span>${escapeHtml(event.zone)}</span><small>${escapeHtml(event.source)}</small><time>${new Date(event.time).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</time></div>`}
function renderEvents(){
 const query=($("#eventSearch")?.value||"").toLowerCase(),filter=$("#eventFilter")?.value||"ALL";
 const filtered=activity.filter(e=>(filter==="ALL"||e.type===filter)&&(e.id+" "+e.zone+" "+e.source+" "+e.type).toLowerCase().includes(query));
 $("#eventTable").innerHTML=filtered.length?'<div class="event-table-head"><span>EVENT</span><span>TYPE</span><span>ZONE</span><span>SOURCE</span><span>TIME</span></div>'+filtered.map(e=>`<div class="event-table-row"><b>${escapeHtml(e.id)}</b><span class="event-type ${e.type.toLowerCase()}">${e.type}</span><span>${escapeHtml(e.zone)}</span><span>${escapeHtml(e.source)}</span><time>${new Date(e.time).toLocaleString("en-IN")}</time></div>`).join(""):'<div class="empty-basket">No events match this filter.</div>';
}
$("#eventSearch").addEventListener("input",renderEvents);$("#eventFilter").addEventListener("change",renderEvents);
$("#simulateFootfall").addEventListener("click",()=>{const zone=zones[Math.floor(Math.random()*zones.length)];const event={id:"EV-"+Date.now().toString().slice(-7),type:Math.random()>.25?"ENTRY":"EXIT",zone:zone.name,source:"SIMULATED",time:new Date().toISOString()};activity.unshift(event);saveEvents();renderOperations();toast("Sample visitor event added.")});
$("#exportEvents").addEventListener("click",()=>downloadCsv("sentrix-mall-activity.csv",[["Event ID","Type","Zone","Source","Time"],...activity.map(e=>[e.id,e.type,e.zone,e.source,e.time])]));

renderCatalog();renderBasket();renderStores();renderOperations();selectZone("Central Atrium");