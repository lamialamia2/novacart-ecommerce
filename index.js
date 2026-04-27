import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { products as seedProducts, orders as seedOrders } from '../src/data/products.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dataDir = join(__dirname, 'data')
const dbFile = join(dataDir, 'db.json')
const port = process.env.PORT || 4000
const app = express()

app.use(cors())
app.use(express.json({ limit: '2mb' }))
app.use(morgan('dev'))

function ensureDb() {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
  if (!existsSync(dbFile)) {
    writeFileSync(dbFile, JSON.stringify({ products: seedProducts, orders: seedOrders }, null, 2))
  }
}

function readDb() {
  ensureDb()
  return JSON.parse(readFileSync(dbFile, 'utf-8'))
}

function writeDb(db) {
  writeFileSync(dbFile, JSON.stringify(db, null, 2))
}

function nextProductId(products) {
  return products.reduce((max, product) => Math.max(max, Number(product.id) || 0), 0) + 1
}

function orderNumber() {
  const random = Math.floor(1000 + Math.random() * 9000)
  return `NC-${random}`
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'NovaCart backend running', time: new Date().toISOString() })
})

app.get('/api/products', (req, res) => {
  const db = readDb()
  res.json(db.products)
})

app.get('/api/products/:id', (req, res) => {
  const db = readDb()
  const product = db.products.find((item) => Number(item.id) === Number(req.params.id))
  if (!product) return res.status(404).json({ message: 'Product not found' })
  res.json(product)
})

app.post('/api/products', (req, res) => {
  const db = readDb()
  const product = {
    id: nextProductId(db.products),
    name: req.body.name?.trim() || 'Untitled Product',
    category: req.body.category?.trim() || 'Electronics',
    price: Number(req.body.price) || 0,
    oldPrice: Number(req.body.oldPrice) || Number(req.body.price) || 0,
    rating: Number(req.body.rating) || 4.5,
    stock: Number(req.body.stock) || 0,
    badge: req.body.badge?.trim() || 'New',
    image: req.body.image?.trim() || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80',
    description: req.body.description?.trim() || 'Product description will appear here.'
  }
  db.products.unshift(product)
  writeDb(db)
  res.status(201).json(product)
})

app.put('/api/products/:id', (req, res) => {
  const db = readDb()
  const index = db.products.findIndex((item) => Number(item.id) === Number(req.params.id))
  if (index === -1) return res.status(404).json({ message: 'Product not found' })
  const current = db.products[index]
  const updated = {
    ...current,
    name: req.body.name?.trim() || current.name,
    category: req.body.category?.trim() || current.category,
    price: Number(req.body.price) || 0,
    oldPrice: Number(req.body.oldPrice) || Number(req.body.price) || current.oldPrice,
    rating: Number(req.body.rating) || current.rating,
    stock: Number(req.body.stock) || 0,
    badge: req.body.badge?.trim() || current.badge,
    image: req.body.image?.trim() || current.image,
    description: req.body.description?.trim() || current.description
  }
  db.products[index] = updated
  writeDb(db)
  res.json(updated)
})

app.delete('/api/products/:id', (req, res) => {
  const db = readDb()
  const before = db.products.length
  db.products = db.products.filter((item) => Number(item.id) !== Number(req.params.id))
  if (db.products.length === before) return res.status(404).json({ message: 'Product not found' })
  writeDb(db)
  res.status(204).send()
})

app.get('/api/orders', (req, res) => {
  const db = readDb()
  res.json(db.orders)
})

app.post('/api/orders', (req, res) => {
  const db = readDb()
  const order = {
    id: orderNumber(),
    customer: req.body.customer?.name || 'Guest Customer',
    phone: req.body.customer?.phone || '',
    email: req.body.customer?.email || '',
    address: req.body.customer?.address || '',
    city: req.body.customer?.city || '',
    note: req.body.customer?.note || '',
    payment: req.body.payment || 'card',
    date: new Date().toISOString().slice(0, 10),
    total: Number(req.body.total) || 0,
    status: 'Processing',
    items: Array.isArray(req.body.items) ? req.body.items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0) : 0,
    lines: Array.isArray(req.body.items) ? req.body.items : []
  }
  db.orders.unshift(order)
  writeDb(db)
  res.status(201).json(order)
})

app.use((req, res) => {
  res.status(404).json({ message: 'API route not found' })
})

app.listen(port, () => {
  ensureDb()
  console.log(`NovaCart API running at http://localhost:${port}`)
})
