// Vercel serverless function. Adaption credentials stay on the server.
const MALL_DIRECTORY=[
{name:"Lifestyle Store",category:"department store, fashion and home lifestyle",location:"Far left end of the third-floor map."},
{name:"Looks Saloon",category:"salon and beauty",location:"Upper-left end, above OnePlus."},
{name:"OnePlus",category:"phones and electronics",location:"Upper-left shop row, below Looks Saloon."},
{name:"Samsung",category:"electronics and mobile phones",location:"Upper shop row, left of the optical stores."},
{name:"GKB Opticals",category:"eyewear and opticals",location:"Upper shop row, just right of Samsung."},
{name:"Himalaya Opticals",category:"eyewear and opticals",location:"Upper shop row, immediately right of GKB Opticals."},
{name:"Hamleys",category:"toys and kids",location:"Far right end of the map."},
{name:"Address Home",category:"home and lifestyle",location:"Right side, just left of Hamleys."},
{name:"Little Shop",category:"kids and fashion",location:"Lower middle shop row."},
{name:"Little Tags Luxury",category:"kids and fashion",location:"Lower middle shop row, right of Little Shop."},
{name:"Bose",category:"audio and electronics",location:"Lower-right side of the map."},
{name:"Pure Home",category:"home and lifestyle",location:"Lower-right shop row, beside Bose."},
{name:"UCB Kids",category:"kids wear",location:"Lower-right shop row, right of Pure Home."},
{name:"Mothercare",category:"baby and kids",location:"Lower-right end, beside UCB Kids."},
{name:"Mango Kids",category:"kids wear",location:"Lower shop row, near the right-side lift."},
{name:"Restrooms",category:"facilities",location:"Restroom symbols on the upper shop row, left of centre."},
{name:"Level 3 Car Parking",category:"parking",location:"Across the upper section of the map, above the stores."},
{name:"Lift and escalator areas",category:"facilities",location:"Circular lift or escalator areas near the left-centre and right-centre."}
];
const MALL_DIRECTORY_ADDITIONS=[{"name":"Sunday Days Co","category":"eyewear and watches","location":"Upper shop row, between the Lifestyle Store and Samsung."},{"name":"Jamerson","category":"travel and leisure","location":"Upper shop row, just right of the restroom area."},{"name":"Coffee shop","category":"coffee","location":"Upper middle shop row near the parking access."},{"name":"W","category":"women's fashion","location":"Lower-left shop row, just right of the red footwear section."},{"name":"Biba","category":"women's ethnic wear","location":"Lower-left to middle shop row, beside Da Milano."},{"name":"Da Milano","category":"handbags and accessories","location":"Lower shop row, left of Little Shop."},{"name":"Tommy Hilfiger Kids","category":"kids fashion","location":"Lower middle shop row, just right of Little Shop."},{"name":"US Polo Kids","category":"kids fashion","location":"Lower middle shop row, right of Little Tags Luxury."},{"name":"Adidas Kids","category":"kids fashion and sportswear","location":"Lower middle shop row, right of US Polo Kids."},{"name":"Coffee / food outlets","category":"food and beverage","location":"Small units along the upper shop row; exact tenant names are not fully legible on this sample map."},{"name":"Exit and fire safety points","category":"safety facilities","location":"Marked on the upper row near the restrooms and parking access."}];
MALL_DIRECTORY.push(...MALL_DIRECTORY_ADDITIONS);
const KEYWORDS=[
["OnePlus",/one\\s*plus|phone|mobile|smartphone|फोन|मोबाइल|ফোন|মোবাইল/],["Samsung",/samsung|electronics|electronic|laptop|gadget|इलेक्ट्रॉनिक्स|ল্যাপটপ/],
["GKB Opticals",/gkb|optical|glasses|spectacles|eyewear/],["Hamleys",/hamleys|toy|toys/],
["Looks Saloon",/salon|beauty|सैलून|সালোঁ/],["Restrooms",/restroom|toilet|washroom|शौचालय|टॉयलेट|बाथरूम|শৌচাগার|বাথরুম/],
["Level 3 Car Parking",/parking|car park|पार्किंग|গাড়ি পার্কিং/],["Lift and escalator areas",/lift|elevator|escalator|लिफ्ट|এলিভেটর|লিফট/],
["Bose",/bose|headphones|speaker|audio/],["Address Home",/address home|home decor|homeware/],
["Pure Home",/pure home/],["Mothercare",/mothercare|baby product/],["Mango Kids",/mango kids/],["UCB Kids",/ucb kids/]
];
function findLocation(question){
 const q=question.toLowerCase();
 const exact=MALL_DIRECTORY.find(item=>q.includes(item.name.toLowerCase()));if(exact)return exact;
 const keyword=KEYWORDS.find(([,pattern])=>pattern.test(q));
 return keyword?MALL_DIRECTORY.find(item=>item.name===keyword[0]):null;
}
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed. Send a POST request."});}
 const apiKey=process.env.ADAPTION_API_KEY;
 if(!apiKey)return res.status(503).json({error:"ADAPTION_API_KEY is missing from Vercel Environment Variables. Add it as a Secret and redeploy."});
 const question=typeof req.body?.question==="string"?req.body.question.trim():"";
 const mode=req.body?.mode==="general"?"general":"mall";
 const language=["en","hi","bn"].includes(req.body?.language)?req.body.language:"en";
 if(!question||question.length>240)return res.status(400).json({error:"Enter a question of up to 240 characters."});
 const model=process.env.ADAPTION_MODEL||"glm-5.2",matched=findLocation(question);
 const languageName={en:"English",hi:"Hindi",bn:"Bengali"}[language];
 const languageRules={
  en:"Write the entire answer in English.",
  hi:"आपको पूरा उत्तर केवल स्वाभाविक हिंदी में देना है। देवनागरी लिपि का उपयोग करें। अंग्रेज़ी में उत्तर न दें। केवल दुकानों और ब्रांड के आधिकारिक नाम अंग्रेज़ी में रख सकते हैं।",
  bn:"আপনাকে সম্পূর্ণ উত্তর স্বাভাবিক বাংলায় দিতে হবে। বাংলা লিপি ব্যবহার করুন। ইংরেজিতে উত্তর দেবেন না। শুধু দোকান ও ব্র্যান্ডের আসল নাম ইংরেজিতে রাখতে পারেন।"
 };
 const systemPrompt=[
  "You are SENTRIX, a concise, helpful shopping and mall assistant.",
  "MANDATORY RESPONSE LANGUAGE: "+languageName+". "+languageRules[language],
  "Do not answer in English when Hindi or Bengali is selected. Do not transliterate Hindi or Bengali into Latin letters. Use the correct native script.",
  "The supplied Quest third-floor map is sample data. Its complete text directory is included below so you can answer map questions even though you cannot inspect the image itself.",
  "For mall guide mode, answer wayfinding questions only from this directory. Never invent a shop, floor, route, distance, entrance, opening hour or facility.",
  "For Ask SENTRIX mode, answer general shopping, product, basket and retail questions helpfully. Do not claim access to live prices, inventory, mall systems or current store information.",
  "If a location is not in the directory, say that it is not listed on the supplied sample map. Keep replies concise and practical.",
  "Directory from the Quest third-floor map: "+JSON.stringify(MALL_DIRECTORY),
  "Mode: "+mode
 ].join("\n");
 try{
  const upstream=await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions",{
   method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},
   body:JSON.stringify({model,messages:[{role:"system",content:systemPrompt},{role:"user",content:language==="hi"?"कृपया इस प्रश्न का उत्तर केवल हिंदी में दें: "+question:language==="bn"?"অনুগ্রহ করে এই প্রশ্নের উত্তর শুধুমাত্র বাংলায় দিন: "+question:question}],max_tokens:350,temperature:0.2}),
   signal:AbortSignal.timeout(18000)
  });
  const payload=await upstream.json().catch(()=>({}));
  if(!upstream.ok){
   console.error("Adaption API error",upstream.status,payload?.error?.message||"");
   if(upstream.status===401||upstream.status===403)return res.status(502).json({error:"Adaption rejected the API key. Check that ADAPTION_API_KEY is current and saved as a Secret."});
   if(upstream.status===404)return res.status(502).json({error:"The selected Adaption model was not found. Check ADAPTION_MODEL against the models enabled for your account."});
   return res.status(502).json({error:"Adaption returned HTTP "+upstream.status+". Check the Vercel function logs."});
  }
  // Adaption's Chat Completions response can include content, refusal, or
  // reasoning fields. Read text parts safely instead of assuming one shape.
  const message=payload?.choices?.[0]?.message||{};
  const content=message.content;
  let answer="";
  if(typeof content==="string") answer=content.trim();
  else if(Array.isArray(content)) answer=content.map(part=>typeof part==="string"?part:(part?.text||"")).filter(Boolean).join("\\n").trim();
  if(!answer) answer=typeof message.refusal==="string"?message.refusal.trim():"";

  // A directory-grounded fallback keeps basic wayfinding useful if a model
  // returns no displayable text. Never invent a location absent from the map.
  let source="adaption";
  if(!answer && mode==="general"){
    answer=language==="hi"?"मैं अभी इसका जवाब तैयार नहीं कर पाया। कृपया सवाल को थोड़ा अलग तरीके से पूछें।":language==="bn"?"আমি এখনই উত্তর তৈরি করতে পারিনি। অনুগ্রহ করে প্রশ্নটি অন্যভাবে করুন।":"I could not prepare an answer just now. Please try rephrasing your question.";
    source="empty-response-fallback";
  } else if(!answer && matched){
    const placeText=language==="hi"
      ?"तीसरी मंज़िल पर "+matched.name+" है। "+matched.location+" यह दिए गए नमूना नक्शे के आधार पर अनुमानित स्थान है।"
      :language==="bn"
      ?" "+matched.name+" তৃতীয় তলায় অবস্থিত। "+matched.location+" এটি দেওয়া নমুনা মানচিত্রের ভিত্তিতে আনুমানিক অবস্থান।"
      :matched.name+" is on the third floor. "+matched.location+" This is an approximate position based on the supplied sample map.";
    answer=placeText;
    source="sample-directory-fallback";
    console.warn("Adaption returned no displayable text; used sample directory fallback.",{model,finishReason:payload?.choices?.[0]?.finish_reason,hasReasoning:!!message.reasoning_content});
  } else if(!answer) {
    answer=language==="hi"
      ?"मुझे यह जगह दिए गए तीसरी मंज़िल के नक्शे पर नहीं मिली। Hamleys, OnePlus, Samsung, शौचालय, लिफ्ट या पार्किंग के बारे में पूछें।"
      :language==="bn"
      ?"দেওয়া তৃতীয় তলার নমুনা মানচিত্রে জায়গাটি খুঁজে পাইনি। Hamleys, OnePlus, Samsung, শৌচাগার, লিফট বা পার্কিং সম্পর্কে জিজ্ঞাসা করুন।"
      :"I couldn't identify that place on the supplied third-floor map. Try asking for Hamleys, OnePlus, Samsung, the restrooms, lifts or escalators, or Level 3 car parking.";
    source="sample-directory-fallback";
    console.warn("Adaption returned no displayable text and no directory match.",{model,finishReason:payload?.choices?.[0]?.finish_reason,hasReasoning:!!message.reasoning_content});
  }
  return res.status(200).json({answer,location:matched?.name||null,model,source,mode,language});
 }catch(error){
  console.error("Mall assistant request failed",error?.name,error?.message);
  return res.status(502).json({error:error?.name==="TimeoutError"?"Adaption took too long to respond. Please try again.":"Could not connect to Adaption. Check the Vercel function logs."});
 }
};
