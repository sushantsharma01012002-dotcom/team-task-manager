const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { pool } = require('../controllers/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// POST /api/tasks - create a task
router.post('/', [
  body('title').trim().notEmpty().withMessage('Task title required'),
  body('project_id').isInt().withMessage('Valid project ID required'),
  body('description').optional().trim(),
  body('assigned_to').optional().isInt(),
  body('status').optional().isIn(['todo', 'in_progress', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('due_date').optional().isISO8601()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { title, description, project_id, assigned_to, status = 'todo', priority = 'medium', due_date } = req.body;

  try {
    // Check membership
    const membership = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [project_id, req.user.id]
    );
    if (membership.rows.length === 0) return res.status(403).json({ error: 'Access denied' });

    // Only admin can assign tasks to others
    const finalAssignee = membership.rows[0].role === 'admin' ? (assigned_to || null) : req.user.id;

    const result = await pool.query(
      `INSERT INTO tasks (title, description, project_id, assigned_to, created_by, status, priority, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [title, description, project_id, finalAssignee, req.user.id, status, priority, due_date || null]
    );

    const task = result.rows[0];
    // Fetch with user names
    const full = await pool.query(
      `SELECT t.*, u.name AS assigned_to_name, c.name AS created_by_name
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assigned_to
       LEFT JOIN users c ON c.id = t.created_by
       WHERE t.id = $1`,
      [task.id]
    );
    res.status(201).json(full.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/tasks/:id - update a task
router.put('/:id', [
  body('title').optional().trim().notEmpty(),
  body('description').optional().trim(),
  body('assigned_to').optional(),
  body('status').optional().isIn(['todo', 'in_progress', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('due_date').optional()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (taskResult.rows.length === 0) return res.status(404).json({ error: 'Task not found' });

    const task = taskResult.rows[0];
    const membership = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.id]
    );
    if (membership.rows.length === 0) return res.status(403).json({ error: 'Access denied' });

    const isAdmin = membership.rows[0].role === 'admin';
    const isAssignee = task.assigned_to === req.user.id;

    // Members can only update status of their own tasks
    if (!isAdmin && !isAssignee) {
      return res.status(403).json({ error: 'You can only update tasks assigned to you' });
    }

    const { title, description, assigned_to, status, priority, due_date } = req.body;

    // Non-admins can't change assignment or priority
    const updates = {
      title: title !== undefined ? title : task.title,
      description: description !== undefined ? description : task.description,
      status: status !== undefined ? status : task.status,
      priority: isAdmin && priority !== undefined ? priority : task.priority,
      assigned_to: isAdmin && assigned_to !== undefined ? assigned_to : task.assigned_to,
      due_date: isAdmin && due_date !== undefined ? due_date : task.due_date,
    };

    const result = await pool.query(
      `UPDATE tasks SET title=$1, description=$2, status=$3, priority=$4, assigned_to=$5, due_date=$6
       WHERE id=$7 RETURNING *`,
      [updates.title, updates.description, updates.status, updates.priority, updates.assigned_to, updates.due_date, req.params.id]
    );

    const full = await pool.query(
      `SELECT t.*, u.name AS assigned_to_name, c.name AS created_by_name
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assigned_to
       LEFT JOIN users c ON c.id = t.created_by
       WHERE t.id = $1`,
      [result.rows[0].id]
    );
    res.json(full.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/tasks/:id - delete task (project admin only)
router.delete('/:id', async (req, res) => {
  try {
    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (taskResult.rows.length === 0) return res.status(404).json({ error: 'Task not found' });

    const task = taskResult.rows[0];
    const membership = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.id]
    );
    if (membership.rows.length === 0 || membership.rows[0].role !== 'admin') {
      return res.status(403).json({ error: 'Only project admins can delete tasks' });
    }

    await pool.query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
