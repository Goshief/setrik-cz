const {chromium}=require("playwright"),esbuild=require("esbuild"),assert=require("node:assert/strict"),fs=require("fs");
(async()=>{
const css=(await require("postcss")([require("tailwindcss")({content:["src/components/Leaflet*.tsx"]})]).process("@tailwind base;@tailwind components;@tailwind utilities;",{from:undefined})).css;
const js=await esbuild.build({stdin:{contents:`import {createRoot} from "react-dom/client";import {LeafletReader} from "./src/components/LeafletReader";createRoot(document.querySelector("main")).render(<LeafletReader imagePages={60} id="demo" retailerName="Lidl" viewerHref="/api/letaky/demo/file" coverHref={null}/>);`,resolveDir:process.cwd(),loader:"tsx"},jsx:"automatic",bundle:true,write:false,define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:'fixture',setup(b){
b.onResolve({filter:/^(next[/]link|.*(LeafletCover|useShoppingList|completeBeansTask|LocationPreferences|browserLeafletPdf))$/},args=>({path:args.path,namespace:"fixture"}));
b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:'export default "a"; export const LeafletCover=()=>null, useShoppingList=()=>({entries:[],loading:false}),completeBeansTask=()=>{},readLocationPreferences=()=>null,loadLeafletPdfLibrary=()=>{throw Error("unexpected PDF")};'}));
}}]});
const browser=await chromium.launch({executablePath:"/usr/bin/google-chrome"});
try{
for(const width of [1280,390]){
const page=await browser.newPage({viewport:{width,height:900}});
let errors=[];page.on("pageerror",e=>errors.push(String(e)));
const item={id:"1028",name:"OLMA Smetana ke šlehání 33 %",page:1,price:19.90,standard:39.90,store:"Lidl",storeId:"lidl",pack:"200 g",until:"2026-12-16",box:[20,554,208,782],others:[]};
await page.route("**/*",route=>{
const url=route.request().url();
if(url.includes("/page?n="))return route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="1203" height="2004"><rect width="100%" height="100%" fill="#123565"/><rect width="380" height="460" x="35" y="435" fill="#dc2430"/><g font-family="sans-serif" font-weight="bold" fill="white"><text x="50" y="130" font-size="63">Lidl · test rozložení</text><text x="60" y="570" font-size="52">OLMA</text><text x="60" y="640" font-size="42">Smetana 33 %</text><text x="60" y="710" font-size="45">200 g</text><text x="60" y="850" fill="yellow" font-size="94">19,90</text></g></svg>'});
if(url.includes("/api/"))return route.fulfill({json:url.includes("/offers")?[item]:[]});
return route.fulfill({contentType:"text/html",body:'<meta charset="utf-8"><style>'+css+'</style><main style="max-width:1040px;margin:auto"></main>'});
});
await page.goto("https://reader.test/");await page.addScriptTag({content:js.outputFiles[0].text});
page.setDefaultTimeout(5000);page.on("pageerror",e=>console.log(e.message));
await page.locator("button[aria-pressed]").click();
await page.getByText("Ceny v obchodech").waitFor();
assert.equal(await page.locator("body").evaluate(b=>b.scrollWidth<=innerWidth),true);
assert.equal(await page.getByText(/Recept/).count(),0);
await page.screenshot({path:__dirname+"/"+width+"-detail.png",fullPage:true});
await page.getByRole("button",{name:"Nabídky (1)",exact:true}).click();
await page.locator("input").fill("smetana");await page.getByText(/Strana 1 ↗/).click();
await page.getByText("Ceny v obchodech").waitFor();
assert.deepEqual(errors,[]);console.log("PASS",width,"reader -> detail -> search -> detail");await page.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
