const express = require('express');
const pool = require('../db');
const { authenticateToken: verifMobileAuth } = require('./middleware/mobile-auth');
const router = express.Router();

const fs = require('fs');
const path = require('path');

// POST /submit - Create a new event plan
router.post('/submit', verifMobileAuth, async (req, res) => {
    try {
        console.log('📱 Received mobile app event submission:', req.body);
        
        const {
            event_type,
            wedding_type,
            package_price,
            guest_range, 
            client_name,
            partner_name,
            full_client_name,
            event_date,
            schedule,
            guests,
            budget,
            venue,
            eSignature,
            mobile_app_id,
            budget_total,
            total_guests
        } = req.body;

        // Get user_id from token
        const user_id = req.user.id;

        // Validate required fields
        if (!event_type || !client_name || !event_date) {
            return res.status(400).json({ 
                error: 'Missing required fields: event_type, client_name, event_date' 
            });
        }

        let e_signature_data = null;
        if (eSignature) {
            const base64Data = eSignature.replace(/^data:image\/\w+;base64,/, '');
            const buffer = Buffer.from(base64Data, 'base64');
            const fileName = `signature-${Date.now()}.png`;
            const filePath = path.join(__dirname, '../uploads/signatures', fileName);
            
            // Create directory if it doesn't exist
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(filePath, buffer);
            
            // Store file path in database
            e_signature_data = `/uploads/signatures/${fileName}`;
        }

        // Transform data to match database schema
        const result = await pool.query(
            `INSERT INTO event_plans 
                (user_id, event_type, package, client_name, partner_name, event_date,
                event_segments, guest_count, venue, budget, e_signature, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *`,
            [
                user_id, 
                event_type, 
                package_price, 
                full_client_name || client_name, 
                partner_name, 
                event_date,
                JSON.stringify(schedule || []), 
                parseInt(guest_range) || total_guests || 0,
                venue?.name || '',
                budget_total || 0,
                eSignature,
                'Pending'
            ]
        );

        const eventPlan = result.rows[0];

        // Save guests to event_guests table
        if (guests && guests.length > 0) {
            for (const guest of guests) {
                await pool.query(
                    `INSERT INTO event_guests (event_plan_id, guest_name, status, invite_link)
                     VALUES ($1, $2, $3, $4)`,
                    [eventPlan.id, guest.name, guest.status, guest.inviteLink]
                );
            }
        }

        console.log('Event submitted successfully. ID:', eventPlan.id);

        res.status(201).json({
            message: 'Event submitted successfully',
            id: eventPlan.id,
            status: 'Pending',
            event: eventPlan
        });
    } catch (error) {
        console.error('❌ Error submitting event:', error);
        res.status(500).json({ error: 'Server error while submitting event' });
    }
});

// GET /event-plans - Retrieve all event plans (FOR ADMIN DASHBOARD)
router.get('/', verifMobileAuth, async (req, res) => {
    try {
        console.log('📋 Fetching all event plans for user:', req.user.id);
        
        const result = await pool.query(
            'SELECT * FROM event_plans WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );

        res.json({
            message: 'Event plans retrieved successfully',
            event_plans: result.rows,
        });
    } catch (error) {
        console.error('❌ Error retrieving event plans:', error);
        res.status(500).json({ error: 'Server error while retrieving event plans' });
    }
});

// GET /event-plans/:id - Get single event plan
router.get('/:id', verifMobileAuth, async (req, res) => {
    try {
        const { id } = req.params;
        console.log(`📋 Fetching event plan: ${id}`);
        
        const result = await pool.query(
            'SELECT * FROM event_plans WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Event plan not found' });
        }

        res.json({
            message: 'Event plan retrieved successfully',
            event_plan: result.rows[0],
        });
    } catch (error) {
        console.error('❌ Error retrieving event plan:', error);
        res.status(500).json({ error: 'Server error while retrieving event plan' });
    }
});

// PUT /event-plans/:id/status - Update event status
router.put('/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        console.log(`Updating event ${id} status to: ${status}`);

        const validStatuses = ['Pending', 'Approved', 'Rejected'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const result = await pool.query(
            'UPDATE event_plans SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Event plan not found' });
        }

        res.json({
            message: `Event status updated to ${status}`,
            event_plan: result.rows[0]
        });
    } catch (error) {
        console.error('❌ Error updating event status:', error);
        res.status(500).json({ error: 'Server error while updating event status' });
    }
});

module.exports = router;