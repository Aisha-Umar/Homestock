const express = require('express')
const cors = require('cors')
const app = express()
const indexRoutes = require('./routes/index')
const authRoutes = require('./routes/auth')
const path = require("path")
require('dotenv').config()
const mongoose = require('mongoose')
const session = require('express-session')
const flash = require('express-flash')
const passport = require('passport')
require("./config/passport")(passport)

const uri = process.env.MONGO_URI
const PORT = process.env.PORT || 3000

// Database connection (reused across requests)
let connecting

function connectDB() {
  if (!connecting) {
    connecting = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 8000 })
      .then(() => {
        console.log('✅ Connected to MongoDB')
        console.log('Connected DB:', mongoose.connection.name)
      })
  }
  return connecting
}

// Make every request wait for the database first
app.use(async (req, res, next) => {
  try {
    await connectDB()
    next()
  } catch (err) {
    connecting = null // try again on the next request
    console.error('❌ Database connection failed:', err.message)
    res.status(500).send('Database unavailable')
  }
})

app.use(express.urlencoded({extended:true}))
app.use(express.json())

//Sessions
app.use(session({
  secret:'keyboard cat',
  resave: false,
  saveUninitialized:false,
  cookie: { secure: false },
}))

//Passport middleware
app.use(passport.initialize())
app.use(passport.session())

//Flash
app.use(flash())

//Make flash messages available in views
app.use((req, res, next) => {
    res.locals.success_msg = req.flash("success_msg")
    res.locals.error_msg = req.flash("error_msg")
    next()
})

app.use(cors())
app.use(express.static('public'))
app.set('view engine','ejs')
app.set('views', path.join(__dirname, 'views'))

app.use('/', indexRoutes)
app.use('/', authRoutes)
app.use('/api', indexRoutes)

// Start the server only on your own computer
if (process.env.VERCEL !== '1') {
  const server = app.listen(PORT, () => {
    console.log(`🚀 Server: http://localhost:${PORT}`)
  })
  // Longer timeout for the AI recipe feature (2 minutes)
  server.timeout = 120000
}

// Hand the app to Vercel
module.exports = app