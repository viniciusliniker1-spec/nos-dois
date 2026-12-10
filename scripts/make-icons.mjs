import sharp from 'sharp'
import fs from 'node:fs'
const svg = fs.readFileSync('public/icon.svg')
// maskable: conteúdo na zona segura (80%)
const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1f0f1a"/><g transform="translate(76.8 76.8) scale(.7)"><circle cx="212" cy="256" r="118" fill="none" stroke="#f2a65a" stroke-width="30"/><circle cx="300" cy="256" r="118" fill="none" stroke="#ee7b6a" stroke-width="30"/></g></svg>`)
await sharp(svg).resize(192, 192).png().toFile('public/icon-192.png')
await sharp(svg).resize(512, 512).png().toFile('public/icon-512.png')
await sharp(mask).resize(512, 512).png().toFile('public/icon-maskable-512.png')
console.log('ícones ok')
