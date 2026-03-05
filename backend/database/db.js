const sqlite3 = require('sqlite3');
const path = require('path');

// Создаем подключение к базе данных
const dbPath = path.join(__dirname, 'todos.db');
const db = new sqlite3.Database(dbPath);

// Создаем таблицу без защиты от SQL инъекций
db.serialize(() => {
    // Уязвимость: динамическое создание таблицы без prepared statements
    const createTableQuery = `
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            completed INTEGER DEFAULT 0,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `;
    
    db.run(createTableQuery, (err) => {
        if (err) {
            console.error('Ошибка при создании таблицы:', err.message);
        } else {
            console.log('Таблица tasks успешно создана или уже существует');
        }
    });
});

module.exports = db;