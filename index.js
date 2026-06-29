require('dotenv').config()
const express = require('express')
const sqlite3 = require('sqlite3').verbose()
const session = require('express-session')
const { authenticator } = require('otplib')
const QRCode = require('qrcode')
const bodyParser = require('body-parser')
const multer = require("multer")
const bcrypt = require('bcryptjs')
const path = require('path')
const fs = require('fs')

const app = express()
const port = process.env.PORT || 3000

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads')
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir)
}

const storage = multer.diskStorage({
  destination: function (req, file, callback) {
    callback(null, uploadDir)
  },
  filename: function (req, file, callback) {
    callback(null, Date.now() + '-' + file.originalname)
  }
})

const upload = multer({ storage : storage}).single('file')

app.set('view engine', 'ejs')
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecret',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false } // Set to true if using https
}))

app.use(express.static('uploads'))
app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

const db = new sqlite3.Database(process.env.DATABASE_PATH || 'db.sqlite', (err) => {
  if (err) console.error('Error opening database', err)
  else console.log('Connected to SQLite database')
})

db.serialize(() => {
  db.run('CREATE TABLE IF NOT EXISTS `users` (`user_id` INTEGER PRIMARY KEY AUTOINCREMENT, `email` VARCHAR(255) UNIQUE NOT NULL, `password` VARCHAR(255) NOT NULL, `secret` varchar(255) NOT NULL)')
  db.run('CREATE TABLE IF NOT EXISTS `files` (`id` INTEGER PRIMARY KEY AUTOINCREMENT, `userid` INTEGER NOT NULL,`file` varchar(500) NOT NULL,`title` varchar(500) NOT NULL)')
})

// Authentication Middleware
const isAuthenticated = (req, res, next) => {
    if (req.session.user_id) {
        return next()
    }
    res.redirect('/login')
}

async function verifyLogin (email, password, code, req, res, failUrl) {
  db.get('SELECT secret, email, password, user_id FROM users WHERE email = ?', [email], async (err, row) => {
    if (err) {
      console.error(err)
      return res.redirect(failUrl)
    }
    if (!row) {
      return res.redirect('/')
    }
    
    const passwordMatch = await bcrypt.compare(password, row.password)
    if (!passwordMatch) {
        return res.redirect(failUrl)
    }

    if (!authenticator.check(code, row.secret)) {
      return res.redirect(failUrl)
    }
    
    req.session.email = row.email
    req.session.user_id = row.user_id
    res.redirect('/home')
  })
}

app.get('/', (req, res) => {
    res.render('landing.ejs')
})

app.get('/signup', (req, res) => {
    res.render('signup.ejs')
})

app.post('/signup', async (req, res) => {
    const { email, password } = req.body
    if (!email || !password) return res.redirect('/signup')

    try {
        const hashedPassword = await bcrypt.hash(password, 10)
        const secret = authenticator.generateSecret()
        
        db.run('INSERT INTO `users`(`email`,`password`, `secret`) VALUES (?, ?, ?)',
            [email, hashedPassword, secret],
            function(err) {
                if (err) {
                    console.error(err)
                    return res.redirect('/signup')
                }
                
                QRCode.toDataURL(authenticator.keyuri(email, 'SecureStorage', secret), (qrErr, url) => {
                    if (qrErr) {
                        console.error(qrErr)
                        return res.redirect('/signup')
                    }
                    req.session.qr = url
                    req.session.temp_email = email
                    req.session.temp_password = password
                    res.redirect('/sign-up-2fa')
                })
            }
        )
    } catch (error) {
        console.error(error)
        res.redirect('/signup')
    }
})

app.get('/sign-up-2fa', (req, res) => {
    if (!req.session.qr) {
      return res.redirect('/')
    }
    return res.render('signup-2fa.ejs', { qr: req.session.qr })
})

app.post('/sign-up-2fa', (req, res) => {
    if (!req.session.temp_email || !req.session.temp_password) {
      return res.redirect('/signup')
    }
    const email = req.session.temp_email
    const password = req.session.temp_password
    const code = req.body.code
    return verifyLogin(email, password, code, req, res, '/sign-up-2fa')
})

app.get('/login', (req, res) => {
    return res.render('login.ejs')
})

app.post('/login', (req, res) => {
    const email = req.body.email
    const password = req.body.password
    const code = req.body.code
    return verifyLogin(email,password, code, req, res, '/login')
})

app.get('/home', isAuthenticated, (req, res) => {
  const user_id = req.session.user_id
  db.all('SELECT * from `files` WHERE userid=?', [user_id], (err, rows) => {
      if(err) {
          console.error(err)
          return res.status(500).send("Database error")
      }
      res.render('user/home.ejs', { email: req.session.email, rows: rows })
  })
})

app.get('/profile', isAuthenticated, (req, res) => {
    res.render('user/profile.ejs', { email: req.session.email })
})

app.get('/contact', (req, res) => {
    res.render('contact.ejs')
})   

app.post('/upload', isAuthenticated, (req, res) => {
  upload(req, res, function(err) {
    if(err) {
        console.error(err)
        return res.redirect("/home")
    }
    if (!req.file) return res.redirect("/home")

    const filename = req.file.filename
    const title = req.body.title || req.file.originalname
    const user_id = req.session.user_id

    db.run('INSERT INTO `files`(`title`,`userid`, `file`) VALUES (?, ?,?)',
      [title, user_id, filename],
      (err) => {
        if (err) {
          console.error(err)
        }
        res.redirect("/home")
      }
    )
  })
}) 

app.post('/delete', isAuthenticated, (req, res) => {
  const fileId = req.body.id
  const user_id = req.session.user_id

  // First get filename to delete from disk
  db.get('SELECT file FROM files WHERE id = ? AND userid = ?', [fileId, user_id], (err, row) => {
      if (row) {
          const filePath = path.join(uploadDir, row.file)
          if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath)
          }
          db.run('DELETE FROM `files` WHERE id=? AND userid=?', [fileId, user_id], (err) => {
              res.redirect("/home")
          })
      } else {
          res.redirect("/home")
      }
  })
})

app.get('/download/:filename', isAuthenticated, (req, res) => {
    const filename = req.params.filename
    const user_id = req.session.user_id
    
    // Check if user owns the file
    db.get('SELECT * FROM files WHERE file = ? AND userid = ?', [filename, user_id], (err, row) => {
        if (row) {
            const filePath = path.join(uploadDir, filename)
            res.download(filePath)
        } else {
            res.status(403).send("Access denied")
        }
    })
}) 

app.get('/logout', (req, res) => {
    req.session.destroy()
    return res.redirect('/')
})

app.listen(port, () => {
  console.log(`2FA Node app listening at http://localhost:${port}`)
})