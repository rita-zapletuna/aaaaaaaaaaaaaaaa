const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET /tasks - получение задач с фильтрацией и пагинацией
router.get('/', (req, res) => {
    console.log('Получен GET запрос с параметрами:', req.query);
    
    const filter = req.query.filter || 'all';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 5;
    const offset = (page - 1) * limit;
    
    // УЯЗВИМОСТЬ: Прямая подстановка параметров в SQL запрос
    let whereClause = '';
    if (filter === 'active') {
        whereClause = 'WHERE completed = 0';
    } else if (filter === 'completed') {
        whereClause = 'WHERE completed = 1';
    }
    
    // УЯЗВИМОСТЬ: SQL инъекция возможна через параметры
    const countQuery = `SELECT COUNT(*) as total FROM tasks ${whereClause}`;
    const dataQuery = `SELECT * FROM tasks ${whereClause} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`;
    
    console.log('Count Query:', countQuery);
    console.log('Data Query:', dataQuery);
    
    db.get(countQuery, (err, countResult) => {
        if (err) {
            console.error('SQL Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        db.all(dataQuery, (err, rows) => {
            if (err) {
                console.error('SQL Error:', err.message);
                return res.status(500).json({ error: err.message });
            }
            
            res.json({
                tasks: rows || [],
                total: countResult ? countResult.total : 0,
                page,
                limit,
                filter
            });
        });
    });
});

// POST /tasks - создание новой задачи
router.post('/', (req, res) => {
    console.log('Получен POST запрос с телом:', req.body);
    
    // УЯЗВИМОСТЬ: Mass assignment - сохраняем всё что пришло
    const text = req.body.text || '';
    const completed = req.body.completed ? 1 : 0;
    
    // УЯЗВИМОСТЬ: SQL инъекция через text
    const query = `INSERT INTO tasks (text, completed) VALUES ('${text}', ${completed})`;
    
    console.log('Insert Query:', query);
    
    db.run(query, function(err) {
        if (err) {
            console.error('SQL Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        // Возвращаем созданную задачу
        const selectQuery = `SELECT * FROM tasks WHERE id = ${this.lastID}`;
        db.get(selectQuery, (err, task) => {
            if (err) {
                console.error('SQL Error:', err.message);
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json(task);
        });
    });
});

// PATCH /tasks/:id - обновление задачи
router.patch('/:id', (req, res) => {
    console.log(`Получен PATCH запрос для ID ${req.params.id} с телом:`, req.body);
    
    const id = req.params.id;
    
    // УЯЗВИМОСТЬ: Mass assignment - обновляем только переданные поля
    const updates = [];
    if (req.body.text !== undefined) {
        updates.push(`text = '${req.body.text}'`);
    }
    if (req.body.completed !== undefined) {
        updates.push(`completed = ${req.body.completed ? 1 : 0}`);
    }
    
    if (updates.length === 0) {
        return res.status(400).json({ error: 'Нет полей для обновления' });
    }
    
    // УЯЗВИМОСТЬ: SQL инъекция через id и значения
    const query = `UPDATE tasks SET ${updates.join(', ')} WHERE id = ${id}`;
    
    console.log('Update Query:', query);
    
    db.run(query, function(err) {
        if (err) {
            console.error('SQL Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Задача не найдена' });
        }
        
        // Возвращаем обновленную задачу
        const selectQuery = `SELECT * FROM tasks WHERE id = ${id}`;
        db.get(selectQuery, (err, task) => {
            if (err) {
                console.error('SQL Error:', err.message);
                return res.status(500).json({ error: err.message });
            }
            res.json(task);
        });
    });
});

// DELETE /tasks/completed - удаление всех выполненных задач
router.delete('/completed', (req, res) => {
    console.log('Получен DELETE запрос для удаления всех выполненных задач');
    
    // УЯЗВИМОСТЬ: прямой SQL запрос
    const query = "DELETE FROM tasks WHERE completed = 1";
    
    console.log('Delete Completed Query:', query);
    
    db.run(query, function(err) {
        if (err) {
            console.error('SQL Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        res.json({ 
            message: 'Выполненные задачи удалены',
            deletedCount: this.changes 
        });
    });
});

// DELETE /tasks/:id - удаление задачи
router.delete('/:id', (req, res) => {
    console.log(`Получен DELETE запрос для ID ${req.params.id}`);
    
    const id = req.params.id;
    
    // УЯЗВИМОСТЬ: SQL инъекция через id
    const query = `DELETE FROM tasks WHERE id = ${id}`;
    
    console.log('Delete Query:', query);
    
    db.run(query, function(err) {
        if (err) {
            console.error('SQL Error:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Задача не найдена' });
        }
        
        res.json({ message: 'Задача успешно удалена', id: parseInt(id) });
    });
});

module.exports = router;