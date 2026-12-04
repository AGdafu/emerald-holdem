import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { readFile, readdir, mkdir, writeFile, copyFile } from "node:fs/promises";
import { join, extname, relative } from "node:path";
await mkdir("dist/server",{recursive:true});
const web=await build({entryPoints:["src/main.tsx"],bundle:true,minify:true,write:false,outfile:"app.js",define:{"process.env.NEXT_PUBLIC_BASE_PATH":'""',"process.env.NODE_ENV":'"production"'},jsx:"automatic"});
const assets={};
for(const file of web.outputFiles){const css=file.path.endsWith(".css");assets[css?"/ui.css":"/ui.js"]=[css?"text/css":"application/javascript",Buffer.from(file.contents).toString("base64")];}
const styles=await postcss([tailwind()]).process(await readFile("src/table.css","utf8"),{from:"src/table.css"});
assets["/ui.css"]=["text/css",Buffer.from(styles.css+"\n"+await readFile("src/entrance.css","utf8")).toString("base64")];
assets["/"]=["text/html; charset=utf-8",Buffer.from(await readFile("index.html")).toString("base64")];
const mime={".svg":"image/svg+xml",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".md":"text/plain; charset=utf-8",".txt":"text/plain; charset=utf-8"};
async function walk(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);
  if(entry.isDirectory()){await walk(path);continue;}
  assets["/"+relative("public",path).split("\\").join("/")]=[mime[extname(path)]||"application/octet-stream",(await readFile(path)).toString("base64")];
 }
}
await walk("public");
await build({entryPoints:["server/worker.ts"],bundle:true,minify:true,platform:"browser",format:"esm",target:"es2022",outfile:"dist/server/index.js",plugins:[{name:"site-assets",setup(b){b.onResolve({filter:/^site-assets$/},()=>({path:"site-assets",namespace:"memory"}));b.onLoad({filter:/.*/,namespace:"memory"},()=>({contents:JSON.stringify(assets),loader:"json"}));}}]});
await mkdir("dist/.openai",{recursive:true}); await copyFile(".openai/hosting.json","dist/.openai/hosting.json");

