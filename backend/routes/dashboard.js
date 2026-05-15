const express = require('express');
const router = express.Router();
const { pool } = require('../controllers/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// GET /api/dashboard - comprehensive stats for current user
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;

    // Projects summary
    const projectsResult = await pool.query(`
      SELECT COUNT(DISTINCT pm.project_id) AS total_projects
      FROM project_members pm WHERE pm.user_id = $1
    `, [userId]);

    // Tasks assigned to me
    const myTasksResult = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'todo') AS todo,
        COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress,
        COUNT(*) FILTER (WHERE status = 'done') AS done,
        COUNT(*) AS total
      FROM tasks WHERE assigned_to = $1
    `, [userId]);

    // Overdue tasks (assigned to me, not done, past due date)
    const overdueResult = await pool.query(`
      SELECT t.id, t.title, t.due_date, t.priority, t.status,
             p.name AS project_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE t.assigned_to = $1
        AND t.status != 'done'
        AND t.due_date < CURRENT_DATE
      ORDER BY t.due_date ASC
      LIMIT 10
    `, [userId]);

    // Recent tasks across my projects
    const recentTasksResult = await pool.query(`
      SELECT t.id, t.title, t.status, t.priority, t.due_date,
             t.updated_at, p.name AS project_name, u.name AS assigned_to_name
      FROM tasks t
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = $1
      JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assigned_to
      ORDER BY t.updated_at DESC
      LIMIT 10
    `, [userId]);

    // My projects with task counts
    const myProjectsResult = await pool.query(`
      SELECT p.id, p.name, pm.role,
        COUNT(t.id) AS total_tasks,
        COUNT(t.id) FILTER (WHERE t.status = 'done') AS done_tasks,
        COUNT(t.id) FILTER (WHERE t.status = 'in_progress') AS in_progress_tasks,
        COUNT(t.id) FILTER (WHERE t.status = 'todo') AS todo_tasks
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = $1
      LEFT JOIN tasks t ON t.project_id = p.id
      GROUP BY p.id, p.name, pm.role
      ORDER BY p.created_at DESC
    `, [userId]);

    res.json({
      stats: {
        total_projects: parseInt(projectsResult.rows[0].total_projects),
        my_tasks: myTasksResult.rows[0],
        overdue_count: overdueResult.rows.length
      },
      overdue_tasks: overdueResult.rows,
      recent_tasks: recentTasksResult.rows,
      projects: myProjectsResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
