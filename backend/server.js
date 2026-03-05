const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Разрешаем CORS для любого origin (уязвимость)
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

// Парсим JSON без ограничений (уязвимость)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Логируем все входящие запросы
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    console.log('Body:', req.body);
    console.log('Query:', req.query);
    next();
});

// Подключаем маршруты
const taskRoutes = require('./routes_/tasks');
app.use('/tasks', taskRoutes);

// Обработка ошибок с возвратом сырых сообщений (уязвимость)
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: err.toString() });
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
    console.log('ВНИМАНИЕ: Сервер запущен в уязвимом режиме для учебных целей!');
});