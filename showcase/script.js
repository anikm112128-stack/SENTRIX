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
 {id:"demo-cereal",name:"Golden Corn Flakes",brand:"SENTRIX Sample",barcode:"8901234567890",price:125,category:"Breakfast cereal",description:"Sample corn flakes cereal for testing barcode lookup. Illustrative product information only.",image:"./assets/demo-cereal-barcode.svg",quantity:"500 g"},
 {id:"demo-shampoo",name:"Daily Care Shampoo",brand:"SENTRIX Sample",barcode:"8901234567807",price:189,category:"Personal care",description:"Sample shampoo bottle for testing barcode lookup. Illustrative product information only.",image:"./assets/demo-shampoo-barcode.svg",quantity:"400 ml"},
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
let assistantSpeakEnabled = true;
let assistantRecognition = null;

// Register sample barcode actions near the top of the script so a later
// optional feature cannot prevent the core demo buttons from working.
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-demo-barcode]");
 if(!button)return;
 const barcode=button.getAttribute("data-demo-barcode");
 const product=sampleProducts.find(item=>item.barcode===barcode);
 if(!product){toast("That sample barcode is not in the demo catalogue.");return;}
 const input=$("#barcodeInput"),status=$("#scanStatus");
 if(input)input.value=barcode;
 if(status)status.textContent="Sample catalogue match found.";
 addProduct(product);
});

// Bind microphone controls before optional page widgets initialise.
setupAssistantVoice();
function loadJson(key, fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function saveBasket(){try{localStorage.setItem(STORE_KEY,JSON.stringify(basket))}catch(error){console.warn("Basket could not be saved in local storage",error)}renderBasket()}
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
 setupScrollReveal(document.getElementById("view-"+name));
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


/* Mall guide: locations and descriptions are grounded in the supplied Quest third-floor map. */
const assistantLocations=[
{name:"Lifestyle Store",category:"Department store, fashion and home lifestyle",keywords:["lifestyle store","department store","lifestyle"],landmark:"At the far left end of the floor map.",x:9,y:50},
{name:"Looks Saloon",category:"Salon and beauty",keywords:["looks saloon","salon","beauty"],landmark:"Near the upper-left end, above OnePlus.",x:20,y:16},
{name:"OnePlus",category:"Phones and electronics",keywords:["oneplus","one plus","phone","mobile","smartphone"],landmark:"On the upper-left shop row, just below Looks Saloon.",x:20,y:35},
{name:"Samsung",category:"Electronics and mobile phones",keywords:["samsung","electronics","electronic","laptop","gadget"],landmark:"On the upper shop row, left of the optical stores.",x:30,y:36},
{name:"GKB Opticals",category:"Eyewear and opticals",keywords:["gkb","gkb opticals","optical","glasses","spectacles"],landmark:"On the upper shop row, just right of Samsung.",x:36,y:36},
{name:"Himalaya Opticals",category:"Eyewear and opticals",keywords:["himalaya opticals","himalaya","eyewear"],landmark:"On the upper shop row, immediately right of GKB Opticals.",x:43,y:36},
{name:"Hamleys",category:"Toys and kids",keywords:["hamleys","toy","toys"],landmark:"At the far right end of the floor map.",x:91,y:46},
{name:"Address Home",category:"Home and lifestyle",keywords:["address home","home decor","homeware"],landmark:"On the right side, just left of Hamleys.",x:81,y:51},
{name:"Little Shop",category:"Kids and fashion",keywords:["little shop"],landmark:"Along the lower middle shop row.",x:49,y:72},
{name:"Little Tags Luxury",category:"Kids and fashion",keywords:["little tags","luxury kids"],landmark:"Along the lower middle shop row, to the right of Little Shop.",x:57,y:73},
{name:"Bose",category:"Audio and electronics",keywords:["bose","headphones","speaker","audio"],landmark:"Near the lower-right side of the map.",x:74,y:84},
{name:"Pure Home",category:"Home and lifestyle",keywords:["pure home"],landmark:"On the lower-right shop row, beside Bose.",x:79,y:84},
{name:"UCB Kids",category:"Kids wear",keywords:["ucb kids"],landmark:"On the lower-right shop row, to the right of Pure Home.",x:85,y:84},
{name:"Mothercare",category:"Baby and kids",keywords:["mothercare","baby products"],landmark:"At the lower-right end of the map, beside UCB Kids.",x:92,y:84},
{name:"Mango Kids",category:"Kids wear",keywords:["mango kids"],landmark:"Along the lower shop row, near the right-side lift.",x:66,y:73},
{name:"Restrooms",category:"Facilities",keywords:["restroom","restrooms","toilet","toilets","washroom","washrooms"],landmark:"The restroom symbols are on the upper shop row, left of the centre.",x:43,y:29},
{name:"Level 3 Car Parking",category:"Parking",keywords:["parking","car park","car parking"],landmark:"Across the upper section of the map, above the stores.",x:68,y:18},
{name:"Lift and escalator areas",category:"Facilities",keywords:["lift","elevator","escalator"],landmark:"Circular lift or escalator areas are shown near the left-centre and right-centre of the map.",x:72,y:52}
];
assistantLocations.push({"name":"Sunday Days Co","category":"Eyewear and watches","keywords":["sunday days","watches"],"landmark":"Upper shop row, between the Lifestyle Store and Samsung.","x":25,"y":36});
assistantLocations.push({"name":"Jamerson","category":"Travel and leisure","keywords":["jamerson","travel"],"landmark":"Upper shop row, just right of the restroom area.","x":55,"y":36});
assistantLocations.push({"name":"W","category":"Women's fashion","keywords":["w store","women's fashion"],"landmark":"Lower-left shop row.","x":31,"y":75});
assistantLocations.push({"name":"Biba","category":"Women's ethnic wear","keywords":["biba","ethnic wear"],"landmark":"Lower shop row, just left of Da Milano.","x":39,"y":75});
assistantLocations.push({"name":"Da Milano","category":"Handbags and accessories","keywords":["da milano","handbags"],"landmark":"Lower shop row, left of Little Shop.","x":45,"y":75});
assistantLocations.push({"name":"Tommy Hilfiger Kids","category":"Kids fashion","keywords":["tommy hilfiger kids"],"landmark":"Lower middle shop row, just right of Little Shop.","x":55,"y":75});
assistantLocations.push({"name":"US Polo Kids","category":"Kids fashion","keywords":["us polo kids","uspolo"],"landmark":"Lower middle shop row, right of Little Tags Luxury.","x":64,"y":75});
assistantLocations.push({"name":"Adidas Kids","category":"Kids fashion and sportswear","keywords":["adidas kids"],"landmark":"Lower middle shop row, right of US Polo Kids.","x":70,"y":75});
function addAssistantMessage(text,kind="bot"){
 const host=$("#assistantMessages"),node=document.createElement("div");
 node.className="assistant-message "+kind;
 node.innerHTML=(kind==="bot"?'<span class="message-avatar">S</span>':'')+'<div><small>'+(kind==="bot"?"SENTRIX ASSISTANT":"YOU")+'</small><p>'+escapeHtml(text).replace(/\n/g,"<br>")+'</p></div>';
 host.appendChild(node);host.scrollTop=host.scrollHeight;
}
function selectMallLocation(location){
 if(!location)return;
 $$("[data-location]").forEach(button=>button.classList.toggle("selected",Number(button.dataset.location)===assistantLocations.indexOf(location)));
 const hint=$("#assistantMapHint");if(hint)hint.textContent=location.name+" · approximate position on the supplied map.";
 const result=$("#assistantLocationResult");
 if(result)result.innerHTML='<span class="mini-kicker">SELECTED LOCATION · THIRD FLOOR</span><b>'+escapeHtml(location.name)+'</b><p>'+escapeHtml(location.landmark)+'</p><small>'+escapeHtml(location.category)+'</small>';
 const selected=$("#selectedZone");
 if(selected)selected.innerHTML='<span class="mini-kicker">SELECTED LOCATION · THIRD FLOOR</span><h3>'+escapeHtml(location.name)+'</h3><p>'+escapeHtml(location.landmark)+'</p><small>'+escapeHtml(location.category)+'</small>';
}
function drawMapMarkers(containerId){
 const host=$("#"+containerId);if(!host)return;
 host.innerHTML=assistantLocations.map((item,index)=>'<button type="button" class="quest-marker" style="left:'+item.x+'%;top:'+item.y+'%" data-location="'+index+'" aria-label="'+escapeHtml(item.name)+'" title="'+escapeHtml(item.name)+'">'+(index+1)+'</button>').join("");
 $$("[data-location]",host).forEach(button=>button.addEventListener("click",()=>selectMallLocation(assistantLocations[Number(button.dataset.location)])));
}
function localLocationMatch(question){
 const q=question.toLowerCase();
 return assistantLocations.find(item=>item.keywords.some(word=>q.includes(word)));
}
// Keep speech recognition close to the original working implementation.
// The selected language is applied immediately before start(), not while a
// recognition session may still be active.
function currentAssistantLanguage(){return $("#assistantLanguage")?.value||"en"}
function voiceLocale(){
 const locales={en:"en-US",hi:"hi-IN",bn:"bn-IN"};
 return locales[currentAssistantLanguage()]||"en-US";
}
function speakAssistant(text){
 if(!assistantSpeakEnabled||!("speechSynthesis" in window))return;
 const language=currentAssistantLanguage();
 const locale=voiceLocale();
 const voices=window.speechSynthesis.getVoices();
 const voice=voices.find(item=>item.lang?.toLowerCase()===locale.toLowerCase())
  ||voices.find(item=>item.lang?.toLowerCase().startsWith(language+"-"));
 window.speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(String(text||""));
 utterance.lang=locale;
 if(voice)utterance.voice=voice;
 utterance.rate=language==="bn"?0.88:0.94;
 window.speechSynthesis.speak(utterance);
}
function setupAssistantVoice(){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 const mic=$("#assistantMic");
 const state=$("#assistantVoiceState");
 const toggle=$("#assistantVoiceToggle");

 if(!("speechSynthesis" in window)){
  state.textContent="Spoken replies are not supported in this browser. Text chat is still available.";
 }
 toggle.addEventListener("click",()=>{
  assistantSpeakEnabled=!assistantSpeakEnabled;
  toggle.classList.toggle("active",assistantSpeakEnabled);
  toggle.textContent=assistantSpeakEnabled?"🔊 Speak replies: On":"🔇 Speak replies: Off";
  if(!assistantSpeakEnabled&&"speechSynthesis" in window)window.speechSynthesis.cancel();
 });

 if(!Recognition){
  mic.disabled=true;
  mic.title="Voice input is not supported in this browser.";
  state.textContent="Voice input is not supported here. You can still type your question.";
  return;
 }

 assistantRecognition=new Recognition();
 assistantRecognition.interimResults=false;
 assistantRecognition.maxAlternatives=1;
 assistantRecognition.onstart=()=>{
  mic.classList.add("recording");
  state.textContent="Listening… speak your question now.";
 };
 assistantRecognition.onresult=event=>{
  const transcript=event.results?.[0]?.[0]?.transcript||"";
  $("#assistantInput").value=transcript;
  state.textContent=transcript?"Heard: "+transcript:"No speech was detected.";
  if(transcript)askMallAssistant(transcript);
 };
 assistantRecognition.onerror=event=>{
  const errors={
   "not-allowed":"Microphone permission was blocked. Allow microphone access for this site.",
   "service-not-allowed":"The browser speech service is blocked. Try Chrome.",
   "no-speech":"No speech was detected. Tap the microphone and try again.",
   "audio-capture":"No microphone is available. Check your device settings.",
   "network":"The speech service could not connect. Check your internet connection.",
   "aborted":"Voice input was stopped."
  };
  state.textContent=errors[event.error]||("Voice input error: "+event.error);
 };
 assistantRecognition.onend=()=>{mic.classList.remove("recording");mic.disabled=false;};

 // Language changes only update the selector. The recognition language is
 // applied on the next tap, matching the simple original start flow.
 $("#assistantLanguage").addEventListener("change",()=>{
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
  state.textContent="Voice language set to "+$("#assistantLanguage").selectedOptions[0].textContent+".";
 });
 mic.addEventListener("click",()=>{
  // Keep start() inside the original tap event for mobile browser compatibility.
  if(!window.isSecureContext){
   state.textContent="Microphone access requires HTTPS. Open SENTRIX over HTTPS.";
   return;
  }
  assistantRecognition.lang=voiceLocale();
  state.textContent="Starting microphone…";
  try{
   assistantRecognition.start();
  }catch(error){
   state.textContent=error.name==="InvalidStateError"
    ?"Voice recognition is already active. Wait a moment and try again."
    :"Could not start voice input. Check microphone permission and try again.";
  }
 });
}
async function askMallAssistant(question){
 const q=String(question||"").trim();if(!q)return;
 addAssistantMessage(q,"user");$("#assistantInput").value="";
 const send=$("#assistantSend");send.disabled=true;send.textContent="Thinking…";
 const match=localLocationMatch(q);if(match)selectMallLocation(match);
 const pending=document.createElement("div");pending.className="assistant-message bot assistant-pending";
 pending.innerHTML='<span class="message-avatar">S</span><div><small>SENTRIX ASSISTANT</small><p>Checking the third-floor directory…</p></div>';
 $("#assistantMessages").appendChild(pending);
 try{
  const response=await fetch("/api/mall-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,mode:$("#assistantMode").value,language:currentAssistantLanguage()})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"The mall assistant is unavailable. Check Vercel function logs.");
  pending.remove();const answer=data.answer||"I couldn't find that on the supplied map.";addAssistantMessage(answer);
  const located=assistantLocations.find(item=>item.name===data.location)||match;if(located)selectMallLocation(located);
  speakAssistant(answer);$("#assistantVoiceState").textContent=data.source==="sample-directory-fallback"?"Answered from the sample directory.":(data.model?"Answered using "+data.model:"Answer received.");
 }catch(error){
  pending.remove();addAssistantMessage(error.message+" You can still use the map markers and directory.");
  $("#assistantVoiceState").textContent="Request failed. Check the Vercel function logs and Adaption API key.";
 }finally{send.disabled=false;send.innerHTML='Ask <span>→</span>'}
}
$("#assistantForm").addEventListener("submit",event=>{event.preventDefault();askMallAssistant($("#assistantInput").value)});
$("[data-ask]").forEach(button=>button.addEventListener("click",()=>askMallAssistant(button.dataset.ask)));
drawMapMarkers("questMapMarkers");drawMapMarkers("assistantMapMarkers");
$("#storeSearch").addEventListener("input",event=>renderStores(event.target.value));
function renderStores(query=""){
 const matches=assistantLocations.filter(item=>(item.name+" "+item.category).toLowerCase().includes(query.toLowerCase()));
 $("#storeDirectory").innerHTML=matches.length?matches.map(item=>'<button class="store-row" data-store-location="'+assistantLocations.indexOf(item)+'"><span class="store-icon">⌂</span><span><b>'+escapeHtml(item.name)+'</b><small>'+escapeHtml(item.category)+' · Third floor</small></span><span>↗</span></button>').join(""):'<p class="empty-basket">No matching stores found on the supplied map.</p>';
 $$("[data-store-location]").forEach(button=>button.addEventListener("click",()=>selectMallLocation(assistantLocations[Number(button.dataset.storeLocation)])));
}
renderStores();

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

/* Reveal content only in the active view. Hidden dashboard tabs are observed
   when opened, so they never remain transparent after navigation. */
let sentrixRevealObserver=null;
function setupScrollReveal(root=document){
 const activeRoot=root===document?document.querySelector(".view.active"):root;
 if(!activeRoot)return;
 const targets=[...activeRoot.querySelectorAll(".view-heading,.surface,.notice-bar,.ops-metrics,.ops-grid,.zone-cards")];
 if(root===document)targets.push(document.querySelector(".app-footer"));
 const visibleTargets=targets.filter(Boolean);
 if(!("IntersectionObserver" in window)||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
  visibleTargets.forEach(element=>element.classList.add("is-visible"));
  return;
 }
 if(!sentrixRevealObserver){
  sentrixRevealObserver=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(entry.isIntersecting){
     entry.target.classList.add("is-visible");
     sentrixRevealObserver.unobserve(entry.target);
    }
   });
  },{threshold:.06,rootMargin:"0px 0px -28px 0px"});
 }
 visibleTargets.forEach((element,index)=>{
  if(element.classList.contains("is-visible"))return;
  element.classList.add("scroll-reveal");
  element.style.transitionDelay=(Math.min(index%4,3)*70)+"ms";
  sentrixRevealObserver.observe(element);
 });
}
setupScrollReveal();


/* Video barcode intelligence prototype.
   The selected clip is decoded locally. BarcodeDetector reads frames while
   the video plays; each distinct barcode is added to the shopper basket once. */
let shoppingVideoUrl=null;
let videoAnalysisTimer=null;
let videoDetector=null;
let videoAnalysisBusy=false;
let videoDetectedCodes=new Set();
let videoAnalysisCount=0;
const videoInput=$("#shoppingVideo");
const shoppingVideo=$("#shoppingVideoPreview");
const videoResults=$("#videoScanResults");
function updateVideoBasketTotal(){
 const total=$("#videoBasketTotal");
 if(total)total.textContent=money(basketTotal());
}
function renderVideoDetections(){
 if(!videoResults)return;
 if(!videoDetectedCodes.size){
  videoResults.innerHTML='<div class="video-result-empty">No barcodes detected yet. Use a clear video with the barcode visible for a moment.</div>';
  return;
 }
 const detected=[...videoDetectedCodes];
 videoResults.innerHTML=detected.map(code=>{
  const item=basket.find(product=>String(product.barcode)===code);
  return '<div class="video-result-row"><span class="video-result-check">✓</span><span><b>'+escapeHtml(item?.name||"Barcode detected")+'</b><small>'+escapeHtml(code)+(item?' · '+money(item.price)+' estimate':' · Looking up product')+'</small></span><strong>'+(item?money(item.price*item.qty):'…')+'</strong></div>';
 }).join("");
}
function setVideoProgress(){
 const duration=shoppingVideo.duration||0;
 const percent=duration?Math.min(100,Math.round(shoppingVideo.currentTime/duration*100)):0;
 $("#videoScanPercent").textContent=percent+"%";
 $("#videoScanProgress").style.width=percent+"%";
}
function finishVideoAnalysis(message){
 if(videoAnalysisTimer)clearInterval(videoAnalysisTimer);
 videoAnalysisTimer=null;
 $("#analyzeShoppingVideo").disabled=false;
 $("#stopVideoAnalysis").hidden=true;
 $("#videoScanStatus").textContent=message;
 updateVideoBasketTotal();
 renderVideoDetections();
}
const videoPickerButton=$("#chooseShoppingVideo");
const videoUploadTrigger=$("#videoUploadTrigger");
videoPickerButton?.addEventListener("click",()=>videoInput?.click());
videoUploadTrigger?.addEventListener("keydown",event=>{
 if(event.key==="Enter"||event.key===" "){event.preventDefault();videoInput?.click()}
});
videoInput?.addEventListener("change",()=>{
 const file=videoInput.files?.[0];if(!file)return;
 const looksLikeVideo=file.type.startsWith("video/")||/\\.(mp4|webm|mov|m4v)$/i.test(file.name);
 if(!looksLikeVideo){toast("Choose an MP4, WebM or MOV video.");videoInput.value="";return}
 if(shoppingVideoUrl)URL.revokeObjectURL(shoppingVideoUrl);
 shoppingVideoUrl=URL.createObjectURL(file);
 shoppingVideo.pause();
 shoppingVideo.src=shoppingVideoUrl;
 shoppingVideo.load();
 $("#videoPreviewWrap").hidden=false;
 $("#videoProgressWrap").hidden=true;
 $("#videoScanStatus").textContent="Loading video preview…";
 $("#videoScanPercent").textContent="0%";
 $("#videoScanProgress").style.width="0%";
 videoDetectedCodes=new Set();videoAnalysisCount=0;
 videoResults.innerHTML='<div class="video-result-empty">Video selected: '+escapeHtml(file.name)+'. Loading preview…</div>';
 shoppingVideo.onloadedmetadata=()=>{
  $("#videoScanStatus").textContent="Video ready ("+Math.round(shoppingVideo.duration)+" seconds). Press Analyze video to begin.";
  videoResults.innerHTML='<div class="video-result-empty">Video loaded successfully. Press Analyze video to scan its frames.</div>';
 };
 shoppingVideo.onerror=()=>{
  $("#videoScanStatus").textContent="This video format could not be previewed. Try an MP4 encoded with H.264.";
  videoResults.innerHTML='<div class="video-result-empty">The file was selected, but this browser cannot decode its video format. Convert it to MP4 (H.264) and try again.</div>';
 };
 updateVideoBasketTotal();
});
async function analyzeShoppingVideo(){
 if(!shoppingVideoUrl){toast("Choose a shopping video first.");return}
 if(!("BarcodeDetector" in window)){
  $("#videoScanStatus").textContent="This browser does not support native barcode detection. Try the latest Chrome or Brave.";
  $("#videoProgressWrap").hidden=false;
  return;
 }
 try{
  videoDetector=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","itf"]});
 }catch(error){
  toast("Barcode detection is unavailable in this browser.");return;
 }
 if(videoAnalysisTimer)clearInterval(videoAnalysisTimer);
 videoDetectedCodes=new Set();videoAnalysisCount=0;videoAnalysisBusy=false;
 videoResults.innerHTML='<div class="video-result-empty">Analyzing frames. Detected products will appear here.</div>';
 $("#videoProgressWrap").hidden=false;
 $("#videoScanStatus").textContent="Analyzing video frames…";
 $("#videoScanPercent").textContent="0%";
 $("#videoScanProgress").style.width="0%";
 $("#analyzeShoppingVideo").disabled=true;
 $("#stopVideoAnalysis").hidden=false;
 shoppingVideo.currentTime=0;
 try{await shoppingVideo.play()}catch(error){
  finishVideoAnalysis("Press play on the video, then choose Analyze video again.");return;
 }
 videoAnalysisTimer=setInterval(async()=>{
  if(videoAnalysisBusy||shoppingVideo.paused||shoppingVideo.ended)return;
  videoAnalysisBusy=true;
  try{
   const codes=await videoDetector.detect(shoppingVideo);
   for(const result of codes){
    const code=String(result.rawValue||"").replace(/\D/g,"");
    if(code.length<8||code.length>14||videoDetectedCodes.has(code))continue;
    videoDetectedCodes.add(code);
    videoAnalysisCount++;
    $("#videoScanStatus").textContent="Barcode "+code+" detected. Looking up product…";
    renderVideoDetections();
    await lookupBarcode(code);
    renderVideoDetections();
    updateVideoBasketTotal();
   }
   setVideoProgress();
   if(!codes.length)$("#videoScanStatus").textContent="Scanning frames… "+videoDetectedCodes.size+" unique barcode(s) found.";
  }catch(error){
   $("#videoScanStatus").textContent="Could not read this frame. Continuing…";
  }finally{videoAnalysisBusy=false}
 },500);
}
function stopShoppingVideoAnalysis(){
 if(videoAnalysisTimer)finishVideoAnalysis(videoDetectedCodes.size
  ?videoDetectedCodes.size+" unique barcode(s) detected. Basket total updated."
  :"Analysis stopped. No barcodes were detected.");
 shoppingVideo.pause();
}
$("#analyzeShoppingVideo")?.addEventListener("click",analyzeShoppingVideo);
$("#stopVideoAnalysis")?.addEventListener("click",stopShoppingVideoAnalysis);
shoppingVideo?.addEventListener("ended",()=>{
 if(videoAnalysisTimer)finishVideoAnalysis(videoDetectedCodes.size
  ? "Finished. "+videoDetectedCodes.size+" unique barcode(s) detected and added to your basket."
  :"Finished. No barcodes were detected. Try a clearer video with barcodes facing the camera.");
});
shoppingVideo?.addEventListener("timeupdate",()=>{if(videoAnalysisTimer)setVideoProgress()});
$("#videoBasketTotal")&&( $("#videoBasketTotal").textContent=money(basketTotal()) );
