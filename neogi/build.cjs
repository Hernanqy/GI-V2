const fs=require('node:fs'),sharp=require('sharp')
const logo=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#006859"/><path fill="white" d="M105 240a151 151 0 1 1 151 151h-67l-77 37 13-105a152 152 0 0 1-20-83"/><path fill="none" stroke="#006859" stroke-width="35" stroke-linecap="round" d="M188 289v-57a62 62 0 0 1 124 0v57"/><circle cx="362" cy="347" r="65" fill="#ffbf51" stroke="#006859" stroke-width="20"/></svg>')
;(async()=>{
 await Promise.all([96,180,192,512].map(n=>sharp(logo).resize(n).png().toFile('public/icon-'+n+'.png')))
 require('esbuild').buildSync({entryPoints:['client.js'],bundle:true,minify:true,platform:'browser',outfile:'public/app.js'})
})().catch(e=>{console.error(e);process.exitCode=1})
