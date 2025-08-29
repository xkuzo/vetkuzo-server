require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

// Пользователи в памяти для теста
const users = [];

// Настройка Nodemailer для Gmail с паролем приложения
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER, // твоя почта
    pass: process.env.GMAIL_PASS  // пароль приложения Gmail
  }
});

// Настройка Express
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecretkey',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

// Middleware для проверки авторизации
function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

// Главная страница
app.get('/', (req, res) => {
  const user = req.session.user;
  res.send(`
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>VETKUZO</title>
<style>
body { 
  margin:0; 
  font-family:Arial; 
  background:#000; 
  color:#fff; 
  display:flex; 
  flex-direction:column; 
  align-items:center; 
  justify-content:center;
  height:100vh;
  text-align:center;
}
h1{margin-bottom:10px;}
p{margin-bottom:40px; font-size:1.5em;}
textarea,input{width:100%;max-width:400px;padding:10px;margin:5px 0;border-radius:6px;border:none;background:#111;color:#fff;}
button{padding:10px 15px;border:none;border-radius:6px;background:#7c3aed;color:#fff;cursor:pointer;margin-top:5px;}
a{color:#7c3aed;text-decoration:none;margin:0 5px;}
.modal{position:fixed;inset:0;display:flex;justify-content:center;align-items:center;background:rgba(0,0,0,0.6);visibility:hidden;opacity:0;transition:opacity .2s;}
.modal[aria-hidden="false"]{visibility:visible;opacity:1;}
.modal-inner{background:#111;padding:20px;border-radius:12px;color:#22d3ee;}
</style>
</head>
<body>
<h1>VETKUZO</h1>
<p>Задайте свой вопрос, и мы ответим</p>

${user ? `
<form id="askForm">
  <textarea id="question" rows="6" placeholder="Ваш вопрос..." required></textarea>
  <button type="submit">Отправить</button>
</form>
<p><a href="/logout">Выйти</a></p>
` : `
<p><a href="/login">Войти</a> или <a href="/register">Зарегистрироваться</a></p>
`}

<div class="modal" id="modal" aria-hidden="true">
  <div class="modal-inner" id="modal-text"></div>
</div>

<script>
const modal = document.getElementById('modal');
const modalText = document.getElementById('modal-text');

function showModal(msg){
  modalText.textContent = msg;
  modal.setAttribute('aria-hidden','false');
  setTimeout(()=> modal.setAttribute('aria-hidden','true'),3000);
}

const askForm = document.getElementById('askForm');
if(askForm){
  askForm.addEventListener('submit', async e=>{
    e.preventDefault();
    const question = document.getElementById('question').value;
    if(!question){ showModal('Введите вопрос'); return; }
    try{
      const res = await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})});
      const data = await res.json();
      if(res.ok && data.success){ document.getElementById('question').value=''; showModal('Спасибо! Вопрос отправлен.'); }
      else showModal(data.error || 'Ошибка при отправке');
    }catch(err){ console.error(err); showModal('Ошибка сети'); }
  });
}
</script>
</body>
</html>
  `);
});

// Регистрация
app.get('/register', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Регистрация</title></head>
<body style="background:#000;color:#fff;text-align:center;font-family:Arial;padding:20px;">
<h1>Регистрация</h1>
<form method="POST" action="/register">
<input type="email" name="email" placeholder="Email" required><br>
<input type="password" name="password" placeholder="Пароль" required><br>
<button type="submit">Зарегистрироваться</button>
</form>
<p><a href="/login">Войти</a></p>
</body>
</html>
  `);
});

app.post('/register', async (req,res)=>{
  const {email,password} = req.body;
  if(users.find(u=>u.email===email)) return res.send('Пользователь уже существует. <a href="/register">Назад</a>');
  const hash = await bcrypt.hash(password,10);
  users.push({email,password:hash});
  req.session.user={email};
  res.redirect('/');
});

// Вход
app.get('/login', (req,res)=>{
  res.send(`
<!DOCTYPE html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Вход</title></head>
<body style="background:#000;color:#fff;text-align:center;font-family:Arial;padding:20px;">
<h1>Вход</h1>
<form method="POST" action="/login">
<input type="email" name="email" placeholder="Email" required><br>
<input type="password" name="password" placeholder="Пароль" required><br>
<button type="submit">Войти</button>
</form>
<p><a href="/register">Регистрация</a></p>
</body>
</html>
  `);
});

app.post('/login', async (req,res)=>{
  const {email,password}=req.body;
  const user=users.find(u=>u.email===email);
  if(!user) return res.send('Неправильный email или пароль. <a href="/login">Назад</a>');
  const ok=await bcrypt.compare(password,user.password);
  if(!ok) return res.send('Неправильный email или пароль. <a href="/login">Назад</a>');
  req.session.user={email};
  res.redirect('/');
});

// Выход
app.get('/logout',(req,res)=>{
  req.session.destroy(()=>res.redirect('/'));
});

// API отправки вопроса
app.post('/api/ask', (req,res)=>{
  if(!req.session.user) return res.status(401).json({error:'unauthorized'});
  const {question} = req.body;
  if(!question) return res.status(400).json({error:'Введите вопрос'});

  transporter.sendMail({
    from: `"VETKUZO" <${process.env.GMAIL_USER}>`,
    replyTo: req.session.user.email,
    to: 'leanleanex@gmail.com',
    subject: `Вопрос от ${req.session.user.email}`,
    text: `Пользователь: ${req.session.user.email}\n\nВопрос:\n${question}`
  }, (err, info) => {
    if (err) {
      console.error('Ошибка отправки письма:', err);
      return res.status(500).json({ error: 'Ошибка отправки письма: ' + err.message });
    }
    console.log('Письмо успешно отправлено:', info.response);
    res.json({ success: true });
  });
});

// Запуск сервера
app.listen(PORT,()=>console.log(`Server running at http://localhost:${PORT}`));
