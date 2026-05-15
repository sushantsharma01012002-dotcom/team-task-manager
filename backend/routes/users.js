const express = require('express');
const router = express.Router();
const { pool } = require('../controllers/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// GET /api/users - list all users (for adding to projects)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
