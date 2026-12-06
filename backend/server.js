





require('dotenv').config();



const express = require('express');

const path = require('path');

const bcrypt = require('bcryptjs');

const jwt = require('jsonwebtoken');

const crypto = require('crypto');

const fs = require('fs');



const db = require('./db');

const { auth, roles } = require('./auth');



const app = express();



app.use(express.json({ limit: '4mb' }));

app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, '..', 'public')));



const PORT = Number(process.env.PORT || 3000);

const JWT_SECRET = process.env.JWT_SECRET || 'dev_only_change_me';

const PROFILE_UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads', 'profiles');
fs.mkdirSync(PROFILE_UPLOAD_DIR, { recursive: true });





const asyncHandler = (fn) => (req, res, next) => {

          Promise.resolve(fn(req, res, next)).catch(next);

};



const validEmail = (email) =>

          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);



const passwordIsValid = (password) => {

          return (

                    typeof password === 'string' &&

                    password.length >= 8 &&

                    /[a-z]/.test(password) &&

                    /[A-Z]/.test(password) &&

                    /[0-9]/.test(password) &&

                    /[^A-Za-z0-9]/.test(password)

          );

};



const validVehicleType = (type) =>

          ['Car', 'Motorcycle', 'Bicycle', 'Other'].includes(type);



const validSlotType = (type) =>

          ['Car', 'Motorcycle', 'Any'].includes(type);



const cleanPlate = (plate) =>

          String(plate || '').trim().toUpperCase();



const positiveId = (value) => {

          const id = Number(value);

          return Number.isInteger(id) && id > 0 ? id : null;

};



const parseActive = (value) => {

          if (value === true || value === 1 || value === '1') return 1;

          if (value === false || value === 0 || value === '0') return 0;

          return null;

};



const getOwnerId = async (connection, userId) => {

    // SQL explanation: vehicle_owners table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [rows] = await connection.query(

                    'SELECT id FROM vehicle_owners WHERE user_id = ?',

                    [userId]

          );



          return rows.length ? rows[0].id : null;

};



const rollbackQuietly = async (connection) => {

          try {

                    await connection.rollback();

          } catch (error) {

                    console.error('Transaction rollback error:', error.message);

          }

};



app.get('/api/health', asyncHandler(async (req, res) => {

    // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          await db.query('SELECT 1');



          res.json({

                    ok: true,

                    database: 'connected'

          });

}));





app.post('/api/setup', asyncHandler(async (req, res) => {

          const { name, email, password } = req.body;



          if (!name || !email || !password) {

                    return res.status(400).json({

                              error: 'Name, email and password are required.'

                    });

          }



          const cleanName = String(name).trim();

          const cleanEmail = String(email).trim().toLowerCase();

          const cleanPassword = String(password);



          if (!cleanName || !validEmail(cleanEmail)) {

                    return res.status(400).json({

                              error: 'Enter a valid name and email.'

                    });

          }



          if (!passwordIsValid(cleanPassword)) {

                    return res.status(400).json({

                              error: 'Password must contain at least 8 characters, lowercase, uppercase, number and special character.'

                    });

          }



          const connection = await db.getConnection();



          try {

                    await connection.beginTransaction();



        // SQL explanation: users table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [existingUsers] = await connection.query(

                              'SELECT COUNT(*) AS total FROM users'

                    );



                    if (Number(existingUsers[0].total) > 0) {

                              await connection.rollback();



                              return res.status(409).json({

                                        error: 'Setup is already complete. Sign in instead.'

                              });

                    }



                    const passwordHash = await bcrypt.hash(cleanPassword, 12);



        // SQL explanation: users table-e notun record insert kore.
                    const [result] = await connection.query(

                              `INSERT INTO users

                                        (full_name, email, password_hash, role)

                                  VALUES (?, ?, ?, 'admin')`,

                              [cleanName, cleanEmail, passwordHash]

                    );



        // SQL explanation: vehicle_owners table-e notun record insert kore.
                    await connection.query(

                              'INSERT INTO vehicle_owners (user_id) VALUES (?)',

                              [result.insertId]

                    );



                    await connection.commit();



                    res.status(201).json({

                              message: 'Admin created. You can now sign in.'

                    });



          } catch (error) {

                    await rollbackQuietly(connection);



                    if (error.code === 'ER_DUP_ENTRY') {

                              return res.status(409).json({

                                        error: 'That email is already registered.'

                              });

                    }



                    throw error;



          } finally {

                    connection.release();

          }

}));







app.post('/api/auth/register', asyncHandler(async (req, res) => {

          const { name, email, password } = req.body;



          if (!name || !email || !password) {

                    return res.status(400).json({

                              error: 'Name, email and password are required.'

                    });

          }



          const cleanName = String(name).trim();

          const cleanEmail = String(email).trim().toLowerCase();

          const cleanPassword = String(password);



          if (!cleanName || !validEmail(cleanEmail)) {

                    return res.status(400).json({

                              error: 'Enter a valid name and email.'

                    });

          }



          if (!passwordIsValid(cleanPassword)) {

                    return res.status(400).json({

                              error: 'Password must contain at least 8 characters, lowercase, uppercase, number and special character.'

                    });

          }



          const passwordHash = await bcrypt.hash(cleanPassword, 12);

          const connection = await db.getConnection();



          try {

                    await connection.beginTransaction();



        // SQL explanation: users table-e notun record insert kore.
                    const [result] = await connection.query(

                              `INSERT INTO users

                                        (full_name, email, password_hash, role)

                                  VALUES (?, ?, ?, 'owner')`,

                              [cleanName, cleanEmail, passwordHash]

                    );



        // SQL explanation: vehicle_owners table-e notun record insert kore.
                    await connection.query(

                              'INSERT INTO vehicle_owners (user_id) VALUES (?)',

                              [result.insertId]

                    );



                    await connection.commit();



                    res.status(201).json({

                              message: 'Account created successfully. Please sign in.'

                    });



          } catch (error) {

                    await rollbackQuietly(connection);



                    if (error.code === 'ER_DUP_ENTRY') {

                              return res.status(409).json({

                                        error: 'This email is already registered.'

                              });

                    }



                    throw error;



          } finally {

                    connection.release();

          }

}));





app.post('/api/auth/login', asyncHandler(async (req, res) => {

          const { email, password } = req.body;



          if (!email || !password) {

                    return res.status(400).json({

                              error: 'Email and password are required.'

                    });

          }



          const cleanEmail = String(email).trim().toLowerCase();



    // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [users] = await db.query(

                    `SELECT

                              id,

                              full_name,

                              email,

                              password_hash,

                              role,
                              profile_picture

                        FROM users

                        WHERE email = ?

                        LIMIT 1`,

                    [cleanEmail]

          );



          if (

                    !users.length ||

                    !await bcrypt.compare(String(password), users[0].password_hash)

          ) {

                    return res.status(401).json({

                              error: 'Email or password is incorrect.'

                    });

          }



          const user = users[0];



          const token = jwt.sign(

                    {

                              id: user.id,

                              name: user.full_name,

                              email: user.email,

                              role: user.role,
                              profile_picture: user.profile_picture || null

                    },

                    JWT_SECRET,

                    { expiresIn: '8h' }

          );



          res.json({

                    token,

                    user: {

                              id: user.id,

                              name: user.full_name,

                              email: user.email,

                              role: user.role,
                              profile_picture: user.profile_picture || null

                    }

          });

}));



//&#x20;



app.get('/api/me', auth, asyncHandler(async (req, res) => {
          const [rows] = await db.query(
                    `SELECT id, full_name AS name, email, role, profile_picture
                     FROM users
                     WHERE id = ?
                     LIMIT 1`,
                    [req.user.id]
          );

          if (!rows.length) {
                    return res.status(404).json({ error: 'User account not found.' });
          }

          res.json({ user: rows[0] });
}));

app.put('/api/me/profile-picture', auth, asyncHandler(async (req, res) => {
          const imageData = String(req.body.image || '');
          const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/);

          if (!match) {
                    return res.status(400).json({
                              error: 'Please select a valid JPG, PNG or WEBP image.'
                    });
          }

          const mimeType = match[1];
          const imageBuffer = Buffer.from(match[2], 'base64');

          if (!imageBuffer.length || imageBuffer.length > 2 * 1024 * 1024) {
                    return res.status(400).json({
                              error: 'Image size must be 2 MB or smaller.'
                    });
          }

          const validSignature =
                    (mimeType === 'image/jpeg' && imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8) ||
                    (mimeType === 'image/png' && imageBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
                    (mimeType === 'image/webp' && imageBuffer.toString('ascii', 0, 4) === 'RIFF' && imageBuffer.toString('ascii', 8, 12) === 'WEBP');

          if (!validSignature) {
                    return res.status(400).json({ error: 'The selected image file is invalid.' });
          }

          const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/png' ? 'png' : 'webp';
          const filename = `user-${req.user.id}-${crypto.randomBytes(12).toString('hex')}.${extension}`;
          const filePath = path.join(PROFILE_UPLOAD_DIR, filename);
          const profilePicture = `/uploads/profiles/${filename}`;

          const [existingRows] = await db.query(
                    'SELECT profile_picture FROM users WHERE id = ? LIMIT 1',
                    [req.user.id]
          );

          if (!existingRows.length) {
                    return res.status(404).json({ error: 'User account not found.' });
          }

          await fs.promises.writeFile(filePath, imageBuffer, { flag: 'wx' });

          try {
                    await db.query(
                              'UPDATE users SET profile_picture = ? WHERE id = ?',
                              [profilePicture, req.user.id]
                    );
          } catch (error) {
                    await fs.promises.unlink(filePath).catch(() => {});
                    throw error;
          }

          const oldPicture = existingRows[0].profile_picture;
          if (oldPicture && oldPicture.startsWith('/uploads/profiles/')) {
                    const oldFilename = path.basename(oldPicture);
                    if (oldFilename !== filename) {
                              await fs.promises.unlink(
                                        path.join(PROFILE_UPLOAD_DIR, oldFilename)
                              ).catch(() => {});
                    }
          }

          res.json({
                    message: 'Profile picture updated successfully.',
                    profile_picture: profilePicture
          });
}));



app.get(
          '/api/admin/guards',
          auth,
          roles('admin'),
          asyncHandler(async (req, res) => {
                    const [rows] = await db.query(
                              `SELECT id, full_name AS name, email, created_at
                               FROM users
                               WHERE role = 'guard'
                               ORDER BY id DESC`
                    );

                    res.json(rows);
          })
);

app.post(
          '/api/admin/guards',
          auth,
          roles('admin'),
          asyncHandler(async (req, res) => {
                    const { name, email, password } = req.body;

                    const cleanName = String(name || '').trim();
                    const cleanEmail = String(email || '').trim().toLowerCase();
                    const cleanPassword = String(password || '');

                    if (!cleanName || !cleanEmail || !cleanPassword) {
                              return res.status(400).json({
                                        error: 'Name, email and password are required.'
                              });
                    }

                    if (!validEmail(cleanEmail)) {
                              return res.status(400).json({
                                        error: 'Enter a valid email address.'
                              });
                    }

                    if (!passwordIsValid(cleanPassword)) {
                              return res.status(400).json({
                                        error: 'Password must contain at least 8 characters, lowercase, uppercase, number and special character.'
                              });
                    }

                    const passwordHash = await bcrypt.hash(cleanPassword, 12);

                    try {
                              const [result] = await db.query(
                                        `INSERT INTO users
                                                  (full_name, email, password_hash, role)
                                         VALUES (?, ?, ?, 'guard')`,
                                        [cleanName, cleanEmail, passwordHash]
                              );

                              res.status(201).json({
                                        message: 'Guard account created successfully.',
                                        guard: {
                                                  id: result.insertId,
                                                  name: cleanName,
                                                  email: cleanEmail,
                                                  role: 'guard'
                                        }
                              });
                    } catch (error) {
                              if (error.code === 'ER_DUP_ENTRY') {
                                        return res.status(409).json({
                                                  error: 'This email is already registered.'
                                        });
                              }

                              throw error;
                    }
          })
);


app.get('/api/dashboard', auth, asyncHandler(async (req, res) => {

          const isOwner = req.user.role === 'owner';



          let vehicleQuery = `

                    SELECT COUNT(*) AS vehicles

                    FROM vehicles

          `;



          const vehicleParams = [];



          if (isOwner) {

                    vehicleQuery = `

                              SELECT COUNT(v.id) AS vehicles

                              FROM vehicles v

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                    `;



                    vehicleParams.push(req.user.id);

          }



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [[vehicleCount]] = await db.query(

                    vehicleQuery,

                    vehicleParams

          );



    // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [[slotCount]] = await db.query(

                    `SELECT COUNT(*) AS slots

                        FROM parking_slots

                        WHERE is_active = 1`

          );



    // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [[occupiedCount]] = await db.query(

                    `SELECT COUNT(DISTINCT ps.slot_id) AS occupied

                        FROM parking_sessions ps

                        JOIN parking_slots s ON s.id = ps.slot_id

                        WHERE ps.status = 'active'

                        AND s.is_active = 1`

          );



          let revenueQuery = `

                    SELECT COALESCE(SUM(p.amount), 0) AS revenue

                    FROM payments p

                    JOIN parking_sessions ps ON ps.id = p.session_id

                    JOIN vehicles v ON v.id = ps.vehicle_id

          `;



          const revenueParams = [];



          if (isOwner) {

                    revenueQuery += `

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                              AND p.status = 'paid'

                              AND DATE(p.paid_at) = CURDATE()

                    `;



                    revenueParams.push(req.user.id);

          } else {

                    revenueQuery += `

                              WHERE p.status = 'paid'

                              AND DATE(p.paid_at) = CURDATE()

                    `;

          }



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [[revenueRow]] = await db.query(

                    revenueQuery,

                    revenueParams

          );



    // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [zones] = await db.query(

                    `SELECT

                              z.id,

                              z.name,

                              z.hourly_rate,

                              COUNT(s.id) AS total_slots,

                              COUNT(DISTINCT CASE

                                        WHEN ps.id IS NOT NULL THEN s.id

                                        ELSE NULL

                              END) AS occupied

                        FROM parking_zones z

                        LEFT JOIN parking_slots s

                              ON s.zone_id = z.id

                              AND s.is_active = 1

                        LEFT JOIN parking_sessions ps

                              ON ps.slot_id = s.id

                              AND ps.status = 'active'

                        GROUP BY z.id, z.name, z.hourly_rate

                        ORDER BY z.id`

          );



          let recentQuery = `

                    SELECT

                              ps.id,

                              v.plate_number,

                              s.slot_code,

                              z.name AS zone,

                              ps.entry_time,

                              ps.status

                    FROM parking_sessions ps

                    JOIN vehicles v ON v.id = ps.vehicle_id

                    JOIN parking_slots s ON s.id = ps.slot_id

                    JOIN parking_zones z ON z.id = s.zone_id

          `;



          const recentParams = [];



          if (isOwner) {

                    recentQuery += `

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                    `;



                    recentParams.push(req.user.id);

          }



          recentQuery += ' ORDER BY ps.id DESC LIMIT 6';



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [recent] = await db.query(

                    recentQuery,

                    recentParams

          );



          const slots = Number(slotCount.slots || 0);

          const occupied = Number(occupiedCount.occupied || 0);



          res.json({

                    stats: {

                              vehicles: Number(vehicleCount.vehicles || 0),

                              slots,

                              occupied,

                              available: Math.max(0, slots - occupied),

                              revenue: Number(revenueRow.revenue || 0)

                    },

                    zones,

                    recent

          });

}));





app.get('/api/slots', auth, asyncHandler(async (req, res) => {

          const showPlate = ['admin', 'guard'].includes(req.user.role);



    // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [rows] = await db.query(

                    `SELECT

                              s.id,

                              s.slot_code,

                              s.slot_type,

                              s.is_active,

                              z.name AS zone,

                              z.id AS zone_id,

                              z.hourly_rate,

                              ps.id AS session_id,

                              ${showPlate ? 'v.plate_number' : 'NULL AS plate_number'}

                        FROM parking_slots s

                        JOIN parking_zones z ON z.id = s.zone_id

                        LEFT JOIN parking_sessions ps

                              ON ps.slot_id = s.id

                              AND ps.status = 'active'

                        LEFT JOIN vehicles v ON v.id = ps.vehicle_id

                        ORDER BY z.id, s.slot_code`

          );



          res.json(rows);

}));





app.get('/api/zones', auth, asyncHandler(async (req, res) => {

    // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
          const [rows] = await db.query(

                    `SELECT

                              z.id,

                              z.name,

                              z.hourly_rate,

                              z.description,

                              z.is_active,

                              COUNT(s.id) AS total_slots

                        FROM parking_zones z

                        LEFT JOIN parking_slots s ON s.zone_id = z.id

                        GROUP BY

                              z.id,

                              z.name,

                              z.hourly_rate,

                              z.description,

                              z.is_active

                        ORDER BY z.id`

          );



          res.json(rows);

}));





app.post(

          '/api/zones',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const { name, hourly_rate, description } = req.body;



                    const cleanName = String(name || '').trim();

                    const rate = Number(hourly_rate ?? 0);

                    const cleanDescription = String(description || '').trim();



                    if (!cleanName) {

                              return res.status(400).json({

                                        error: 'Zone name is required.'

                              });

                    }



                    if (!Number.isFinite(rate) || rate < 0) {

                              return res.status(400).json({

                                        error: 'Invalid hourly rate.'

                              });

                    }



        // SQL explanation: parking_zones table-e notun record insert kore.
                    const [result] = await db.query(

                              `INSERT INTO parking_zones

                                        (name, hourly_rate, description)

                                  VALUES (?, ?, ?)`,

                              [

                                        cleanName,

                                        rate,

                                        cleanDescription || null

                              ]

                    );



                    res.status(201).json({

                              message: 'Parking zone created successfully.',

                              zone_id: result.insertId

                    });

          })

);



app.put(

          '/api/zones/:id',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const zoneId = positiveId(req.params.id);

                    const { name, hourly_rate, description, is_active } = req.body;



                    if (!zoneId) {

                              return res.status(400).json({

                                        error: 'Invalid zone ID.'

                              });

                    }



                    const cleanName = String(name || '').trim();

                    const rate = Number(hourly_rate);

                    const active = parseActive(is_active);



                    if (!cleanName) {

                              return res.status(400).json({

                                        error: 'Zone name is required.'

                              });

                    }



                    if (!Number.isFinite(rate) || rate < 0) {

                              return res.status(400).json({

                                        error: 'Invalid hourly rate.'

                              });

                    }



                    if (active === null) {

                              return res.status(400).json({

                                        error: 'Invalid active status.'

                              });

                    }



        // SQL explanation: parking_zones table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [existing] = await db.query(

                              'SELECT id FROM parking_zones WHERE id = ?',

                              [zoneId]

                    );



                    if (!existing.length) {

                              return res.status(404).json({

                                        error: 'Zone not found.'

                              });

                    }



        // SQL explanation: parking_zones table-er existing record condition onujayi update kore.
                    await db.query(

                              `UPDATE parking_zones

                                  SET name = ?,

                                            hourly_rate = ?,

                                            description = ?,

                                            is_active = ?

                                  WHERE id = ?`,

                              [

                                        cleanName,

                                        rate,

                                        String(description || '').trim() || null,

                                        active,

                                        zoneId

                              ]

                    );



                    res.json({

                              message: 'Zone updated successfully.'

                    });

          })

);





app.delete(

          '/api/zones/:id',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const zoneId = positiveId(req.params.id);



                    if (!zoneId) {

                              return res.status(400).json({

                                        error: 'Invalid zone ID.'

                              });

                    }



        // SQL explanation: parking_zones table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [existing] = await db.query(

                              'SELECT id FROM parking_zones WHERE id = ?',

                              [zoneId]

                    );



                    if (!existing.length) {

                              return res.status(404).json({

                                        error: 'Zone not found.'

                              });

                    }



        // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [slots] = await db.query(

                              'SELECT id FROM parking_slots WHERE zone_id = ? LIMIT 1',

                              [zoneId]

                    );



                    if (slots.length) {

                              return res.status(409).json({

                                        error: 'This zone contains parking slots. Remove its slots first.'

                              });

                    }



        // SQL explanation: parking_zones table theke condition match kora record delete kore.
                    await db.query(

                              'DELETE FROM parking_zones WHERE id = ?',

                              [zoneId]

                    );



                    res.json({

                              message: 'Parking zone deleted successfully.'

                    });

          })

);



app.post(

          '/api/slots',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const zoneId = positiveId(req.body.zone_id);

                    const slotCode = String(req.body.slot_code || '').trim();

                    const slotType = req.body.slot_type;



                    if (!zoneId || !slotCode) {

                              return res.status(400).json({

                                        error: 'Valid zone ID and slot code are required.'

                              });

                    }



                    if (!validSlotType(slotType)) {

                              return res.status(400).json({

                                        error: 'Invalid slot type.'

                              });

                    }



        // SQL explanation: parking_zones table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [zones] = await db.query(

                              `SELECT id

                                  FROM parking_zones

                                  WHERE id = ?

                                  AND is_active = 1`,

                              [zoneId]

                    );



                    if (!zones.length) {

                              return res.status(404).json({

                                        error: 'Active parking zone not found.'

                              });

                    }



                    try {

            // SQL explanation: parking_slots table-e notun record insert kore.
                              const [result] = await db.query(

                                        `INSERT INTO parking_slots

                                                  (zone_id, slot_code, slot_type)

                                            VALUES (?, ?, ?)`,

                                        [zoneId, slotCode, slotType]

                              );



                              res.status(201).json({

                                        message: 'Parking slot created successfully.',

                                        slot_id: result.insertId

                              });



                    } catch (error) {

                              if (error.code === 'ER_DUP_ENTRY') {

                                        return res.status(409).json({

                                                  error: 'This slot code already exists in the selected zone.'

                                        });

                              }



                              throw error;

                    }

          })

);





app.put(

          '/api/slots/:id',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const slotId = positiveId(req.params.id);

                    const zoneId = positiveId(req.body.zone_id);

                    const slotCode = String(req.body.slot_code || '').trim();

                    const slotType = req.body.slot_type;

                    const active = parseActive(req.body.is_active);



                    if (!slotId) {

                              return res.status(400).json({

                                        error: 'Invalid slot ID.'

                              });

                    }



                    if (!zoneId || !slotCode) {

                              return res.status(400).json({

                                        error: 'Valid zone ID and slot code are required.'

                              });

                    }



                    if (!validSlotType(slotType)) {

                              return res.status(400).json({

                                        error: 'Invalid slot type.'

                              });

                    }



                    if (active === null) {

                              return res.status(400).json({

                                        error: 'Invalid active status.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [slots] = await connection.query(

                                        `SELECT id, zone_id, slot_type, is_active

                                            FROM parking_slots

                                            WHERE id = ?

                                            FOR UPDATE`,

                                        [slotId]

                              );



                              if (!slots.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Slot not found.'

                                        });

                              }



            // SQL explanation: parking_zones table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [zones] = await connection.query(

                                        `SELECT id

                                            FROM parking_zones

                                            WHERE id = ?

                                            AND is_active = 1`,

                                        [zoneId]

                              );



                              if (!zones.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Active parking zone not found.'

                                        });

                              }



                              const oldSlot = slots[0];



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [activeSessions] = await connection.query(

                                        `SELECT id

                                            FROM parking_sessions

                                            WHERE slot_id = ?

                                            AND status = 'active'

                                            LIMIT 1`,

                                        [slotId]

                              );



                              const hasActiveSession = activeSessions.length > 0;



                              const changingZone = Number(oldSlot.zone_id) !== zoneId;

                              const changingType = oldSlot.slot_type !== slotType;

                              const deactivating = Number(oldSlot.is_active) === 1 && active === 0;



                              if (

                                        hasActiveSession &&

                                        (changingZone || changingType || deactivating)

                              ) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This slot has an active parking session. Exit the vehicle before changing its zone, type or active status.'

                                        });

                              }



            // SQL explanation: parking_slots table-er existing record condition onujayi update kore.
                              await connection.query(

                                        `UPDATE parking_slots

                                            SET zone_id = ?,

                                                      slot_code = ?,

                                                      slot_type = ?,

                                                      is_active = ?

                                            WHERE id = ?`,

                                        [

                                                  zoneId,

                                                  slotCode,

                                                  slotType,

                                                  active,

                                                  slotId

                                        ]

                              );



                              await connection.commit();



                              res.json({

                                        message: 'Parking slot updated successfully.'

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);



                              if (error.code === 'ER_DUP_ENTRY') {

                                        return res.status(409).json({

                                                  error: 'This slot code already exists in the selected zone.'

                                        });

                              }



                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.delete(

          '/api/slots/:id',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const slotId = positiveId(req.params.id);



                    if (!slotId) {

                              return res.status(400).json({

                                        error: 'Invalid slot ID.'

                              });

                    }



        // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [existing] = await db.query(

                              'SELECT id FROM parking_slots WHERE id = ?',

                              [slotId]

                    );



                    if (!existing.length) {

                              return res.status(404).json({

                                        error: 'Slot not found.'

                              });

                    }



        // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [sessions] = await db.query(

                              'SELECT id FROM parking_sessions WHERE slot_id = ? LIMIT 1',

                              [slotId]

                    );



                    if (sessions.length) {

                              return res.status(409).json({

                                        error: 'This slot has parking history. Deactivate it instead of deleting.'

                              });

                    }



        // SQL explanation: parking_slots table theke condition match kora record delete kore.
                    await db.query(

                              'DELETE FROM parking_slots WHERE id = ?',

                              [slotId]

                    );



                    res.json({

                              message: 'Parking slot deleted successfully.'

                    });

          })

);





app.get('/api/vehicles', auth, asyncHandler(async (req, res) => {

          let query = `

                    SELECT

                              v.id,

                              v.plate_number,

                              v.vehicle_type,

                              v.make_model,

                              v.color,

                              v.approval_status,

                              u.full_name AS owner,

                              u.email

                    FROM vehicles v

                    JOIN vehicle_owners o ON o.id = v.owner_id

                    JOIN users u ON u.id = o.user_id

          `;



          const params = [];



          if (req.user.role === 'owner') {

                    query += ' WHERE o.user_id = ?';

                    params.push(req.user.id);

          }



          query += ' ORDER BY v.id DESC';



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [rows] = await db.query(query, params);



          res.json(rows);

}));





app.post(

          '/api/vehicles',

          auth,

          roles('admin', 'guard', 'owner'),

          asyncHandler(async (req, res) => {

                    const {

                              plate_number,

                              vehicle_type,

                              make_model,

                              color,

                              owner_name,

                              owner_email

                    } = req.body;



                    const plate = cleanPlate(plate_number);

                    const type = vehicle_type || 'Car';



                    if (!plate) {

                              return res.status(400).json({

                                        error: 'Vehicle plate number is required.'

                              });

                    }



                    if (plate.length > 30) {

                              return res.status(400).json({

                                        error: 'Plate number cannot exceed 30 characters.'

                              });

                    }



                    if (!validVehicleType(type)) {

                              return res.status(400).json({

                                        error: 'Invalid vehicle type.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



                              let ownerId;



                              if (req.user.role === 'owner') {

                                        ownerId = await getOwnerId(connection, req.user.id);



                                        if (!ownerId) {

                                                  await connection.rollback();



                                                  return res.status(400).json({

                                                            error: 'Owner profile not found. Please contact Admin.'

                                                  });

                                        }



                              } else {

                                        if (!owner_name || !owner_email) {

                                                  await connection.rollback();



                                                  return res.status(400).json({

                                                            error: 'Owner name and owner email are required.'

                                                  });

                                        }



                                        const cleanOwnerName = String(owner_name).trim();

                                        const cleanOwnerEmail = String(owner_email).trim().toLowerCase();



                                        if (!cleanOwnerName || !validEmail(cleanOwnerEmail)) {

                                                  await connection.rollback();



                                                  return res.status(400).json({

                                                            error: 'Enter a valid owner name and email.'

                                                  });

                                        }



                // SQL explanation: users table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                                        const [users] = await connection.query(

                                                  `SELECT id, full_name, role

                                                      FROM users

                                                      WHERE email = ?

                                                      LIMIT 1

                                                      FOR UPDATE`,

                                                  [cleanOwnerEmail]

                                        );



                                        let userId;



                                        if (users.length) {

                                                  if (users[0].role !== 'owner') {

                                                            await connection.rollback();



                                                            return res.status(400).json({

                                                                      error: 'This email does not belong to an Owner account.'

                                                            });

                                                  }



                                                  userId = users[0].id;



                                        } else {

                                                  const temporaryHash = await bcrypt.hash(

                                                            crypto.randomBytes(32).toString('hex'),

                                                            12

                                                  );



                    // SQL explanation: users table-e notun record insert kore.
                                                  const [newUser] = await connection.query(

                                                            `INSERT INTO users

                                                                      (full_name, email, password_hash, role)

                                                                VALUES (?, ?, ?, 'owner')`,

                                                            [

                                                                      cleanOwnerName,

                                                                      cleanOwnerEmail,

                                                                      temporaryHash

                                                            ]

                                                  );



                                                  userId = newUser.insertId;

                                        }



                // SQL explanation: vehicle_owners table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                                        let [ownerRows] = await connection.query(

                                                  'SELECT id FROM vehicle_owners WHERE user_id = ?',

                                                  [userId]

                                        );



                                        if (!ownerRows.length) {

                    // SQL explanation: vehicle_owners table-e notun record insert kore.
                                                  await connection.query(

                                                            'INSERT INTO vehicle_owners (user_id) VALUES (?)',

                                                            [userId]

                                                  );



                    // SQL explanation: vehicle_owners table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                                                  [ownerRows] = await connection.query(

                                                            'SELECT id FROM vehicle_owners WHERE user_id = ?',

                                                            [userId]

                                                  );

                                        }



                                        ownerId = ownerRows[0].id;

                              }



                              const approvalStatus =

                                        req.user.role === 'owner' ? 'pending' : 'approved';



            // SQL explanation: vehicles table-e notun record insert kore.
                              const [vehicleResult] = await connection.query(

                                        `INSERT INTO vehicles

                                                  (

                                                            owner_id,

                                                            plate_number,

                                                            vehicle_type,

                                                            make_model,

                                                            color,

                                                            approval_status

                                                  )

                                            VALUES (?, ?, ?, ?, ?, ?)`,

                                        [

                                                  ownerId,

                                                  plate,

                                                  type,

                                                  make_model ? String(make_model).trim() : null,

                                                  color ? String(color).trim() : null,

                                                  approvalStatus

                                        ]

                              );



                              await connection.commit();



                              res.status(201).json({

                                        success: true,

                                        id: vehicleResult.insertId,

                                        approval_status: approvalStatus,

                                        message: req.user.role === 'owner'

                                                  ? 'Vehicle registered successfully. Please wait for Admin approval.'

                                                  : 'Vehicle registered successfully.'

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);



                              if (error.code === 'ER_DUP_ENTRY') {

                                        return res.status(409).json({

                                                  error: 'This plate number is already registered.'

                                        });

                              }



                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.patch(

          '/api/admin/vehicles/:id/approval',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const vehicleId = positiveId(req.params.id);

                    const { status } = req.body;



                    if (!vehicleId) {

                              return res.status(400).json({

                                        error: 'Invalid vehicle ID.'

                              });

                    }



                    if (!['approved', 'rejected'].includes(status)) {

                              return res.status(400).json({

                                        error: 'Status must be approved or rejected.'

                              });

                    }



        // SQL explanation: vehicles table-er existing record condition onujayi update kore.
                    const [result] = await db.query(

                              `UPDATE vehicles

                                  SET approval_status = ?

                                  WHERE id = ?

                                  AND approval_status = 'pending'`,

                              [status, vehicleId]

                    );



                    if (!result.affectedRows) {

                              return res.status(404).json({

                                        error: 'Pending vehicle not found.'

                              });

                    }



                    res.json({

                              success: true,

                              message: `Vehicle ${status} successfully.`

                    });

          })

);





app.delete(

          '/api/vehicles/:id',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const vehicleId = positiveId(req.params.id);



                    if (!vehicleId) {

                              return res.status(400).json({

                                        error: 'Invalid vehicle ID.'

                              });

                    }



        // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [active] = await db.query(

                              `SELECT id

                                  FROM parking_sessions

                                  WHERE vehicle_id = ?

                                  AND status = 'active'

                                  LIMIT 1`,

                              [vehicleId]

                    );



                    if (active.length) {

                              return res.status(409).json({

                                        error: 'Exit or release the vehicle before deleting it.'

                              });

                    }



        // SQL explanation: vehicles table theke condition match kora record delete kore.
                    const [result] = await db.query(

                              'DELETE FROM vehicles WHERE id = ?',

                              [vehicleId]

                    );



                    if (!result.affectedRows) {

                              return res.status(404).json({

                                        error: 'Vehicle not found.'

                              });

                    }



                    res.json({

                              message: 'Vehicle removed successfully.'

                    });

          })

);







app.post(

          '/api/sessions/entry',

          auth,

          roles('admin', 'guard'),

          asyncHandler(async (req, res) => {

                    const plate = cleanPlate(req.body.plate_number);

                    const slotId = positiveId(req.body.slot_id);



                    if (!plate || !slotId) {

                              return res.status(400).json({

                                        error: 'Valid plate number and parking slot are required.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: vehicles table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [vehicles] = await connection.query(

                                        `SELECT id, vehicle_type, approval_status

                                            FROM vehicles

                                            WHERE plate_number = ?

                                            FOR UPDATE`,

                                        [plate]

                              );



                              if (!vehicles.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Vehicle not found. Register it first.'

                                        });

                              }



                              const vehicle = vehicles[0];



                              if (vehicle.approval_status !== 'approved') {

                                        await connection.rollback();



                                        return res.status(403).json({

                                                  error: 'This vehicle has not been approved by Admin.'

                                        });

                              }



            // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [slots] = await connection.query(

                                        `SELECT id, slot_type

                                            FROM parking_slots

                                            WHERE id = ?

                                            AND is_active = 1

                                            FOR UPDATE`,

                                        [slotId]

                              );



                              if (!slots.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Parking slot not found or inactive.'

                                        });

                              }



                              const slot = slots[0];



                              if (

                                        slot.slot_type !== 'Any' &&

                                        slot.slot_type !== vehicle.vehicle_type

                              ) {

                                        await connection.rollback();



                                        return res.status(400).json({

                                                  error: 'This slot is not suitable for that vehicle type.'

                                        });

                              }



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [activeVehicle] = await connection.query(

                                        `SELECT id

                                            FROM parking_sessions

                                            WHERE vehicle_id = ?

                                            AND status = 'active'

                                            LIMIT 1`,

                                        [vehicle.id]

                              );



                              if (activeVehicle.length) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This vehicle is already parked.'

                                        });

                              }



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [occupiedSlots] = await connection.query(

                                        `SELECT id

                                            FROM parking_sessions

                                            WHERE slot_id = ?

                                            AND status = 'active'

                                            LIMIT 1`,

                                        [slotId]

                              );



                              if (occupiedSlots.length) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This parking slot is already occupied.'

                                        });

                              }



            // SQL explanation: parking_sessions table-e notun record insert kore.
                              const [result] = await connection.query(

                                        `INSERT INTO parking_sessions

                                                  (vehicle_id, slot_id, created_by, status, fee)

                                            VALUES (?, ?, ?, 'active', 0.00)`,

                                        [vehicle.id, slot.id, req.user.id]

                              );



                              await connection.commit();



                              res.status(201).json({

                                        id: result.insertId,

                                        message: 'Vehicle entry recorded successfully.'

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);



                              if (

                                        error.code === 'ER_DUP_ENTRY' ||

                                        error.code === 'ER_SIGNAL_EXCEPTION'

                              ) {

                                        return res.status(409).json({

                                                  error: 'This vehicle or parking slot is already in an active session.'

                                        });

                              }



                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.post(

          '/api/sessions/:id/exit',

          auth,

          roles('admin', 'guard'),

          asyncHandler(async (req, res) => {

                    const sessionId = positiveId(req.params.id);



                    if (!sessionId) {

                              return res.status(400).json({

                                        error: 'Invalid session ID.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [sessions] = await connection.query(

                                        `SELECT id, entry_time

                                            FROM parking_sessions

                                            WHERE id = ?

                                            AND status = 'active'

                                            FOR UPDATE`,

                                        [sessionId]

                              );



                              if (!sessions.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Active parking session not found.'

                                        });

                              }



                              const session = sessions[0];



            // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [[durationRow]] = await connection.query(

                                        `SELECT GREATEST(

                                                  0,

                                                  TIMESTAMPDIFF(MINUTE, ?, NOW())

                                            ) AS minutes`,

                                        [session.entry_time]

                              );



                              const minutes = Number(durationRow.minutes || 0);



            // SQL explanation: parking_sessions table-er existing record condition onujayi update kore.
                              await connection.query(

                                        `UPDATE parking_sessions

                                            SET exit_time = NOW(),

                                                      duration_minutes = ?,

                                                      fee = 0.00,

                                                      status = 'completed'

                                            WHERE id = ?`,

                                        [minutes, sessionId]

                              );



                              await connection.commit();



                              res.json({

                                        success: true,

                                        message: 'Vehicle exit recorded successfully.',

                                        duration_minutes: minutes,

                                        fee: 0

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);

                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.post(

          '/api/owner/bookings',

          auth,

          roles('owner'),

          asyncHandler(async (req, res) => {

                    const vehicleId = positiveId(req.body.vehicle_id);

                    const slotId = positiveId(req.body.slot_id);



                    if (!vehicleId || !slotId) {

                              return res.status(400).json({

                                        error: 'Please select a valid vehicle and parking slot.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: vehicle_owners table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [owners] = await connection.query(

                                        `SELECT id

                                            FROM vehicle_owners

                                            WHERE user_id = ?

                                            FOR UPDATE`,

                                        [req.user.id]

                              );



                              if (!owners.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Owner profile not found.'

                                        });

                              }



                              const ownerId = owners[0].id;



            // SQL explanation: vehicles table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [vehicles] = await connection.query(

                                        `SELECT id, vehicle_type, approval_status

                                            FROM vehicles

                                            WHERE id = ?

                                            AND owner_id = ?

                                            FOR UPDATE`,

                                        [vehicleId, ownerId]

                              );



                              if (!vehicles.length) {

                                        await connection.rollback();



                                        return res.status(403).json({

                                                  error: 'This vehicle does not belong to your account.'

                                        });

                              }



                              const vehicle = vehicles[0];



                              if (vehicle.approval_status !== 'approved') {

                                        await connection.rollback();



                                        return res.status(403).json({

                                                  error: 'Your vehicle must be approved by Admin before booking.'

                                        });

                              }



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [activeBookings] = await connection.query(

                                        `SELECT ps.id

                                            FROM parking_sessions ps

                                            JOIN vehicles v ON v.id = ps.vehicle_id

                                            WHERE v.owner_id = ?

                                            AND ps.status = 'active'

                                            LIMIT 1`,

                                        [ownerId]

                              );



                              if (activeBookings.length) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'You already have an active parking booking.'

                                        });

                              }



            // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [slots] = await connection.query(

                                        `SELECT id, slot_type

                                            FROM parking_slots

                                            WHERE id = ?

                                            AND is_active = 1

                                            FOR UPDATE`,

                                        [slotId]

                              );



                              if (!slots.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Selected parking slot is not available.'

                                        });

                              }



                              const slot = slots[0];



                              if (

                                        slot.slot_type !== 'Any' &&

                                        slot.slot_type !== vehicle.vehicle_type

                              ) {

                                        await connection.rollback();



                                        return res.status(400).json({

                                                  error: 'This parking slot is not suitable for your vehicle.'

                                        });

                              }



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [occupied] = await connection.query(

                                        `SELECT id

                                            FROM parking_sessions

                                            WHERE slot_id = ?

                                            AND status = 'active'

                                            LIMIT 1`,

                                        [slotId]

                              );



                              if (occupied.length) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This parking slot is already occupied.'

                                        });

                              }



            // SQL explanation: parking_sessions table-e notun record insert kore.
                              const [result] = await connection.query(

                                        `INSERT INTO parking_sessions

                                                  (vehicle_id, slot_id, created_by, status, fee)

                                            VALUES (?, ?, ?, 'active', 0.00)`,

                                        [vehicleId, slotId, req.user.id]

                              );



                              await connection.commit();



                              res.status(201).json({

                                        success: true,

                                        id: result.insertId,

                                        message: 'Parking slot successfully booked.'

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);



                              if (

                                        error.code === 'ER_DUP_ENTRY' ||

                                        error.code === 'ER_SIGNAL_EXCEPTION'

                              ) {

                                        return res.status(409).json({

                                                  error: 'This vehicle or parking slot is already in an active session.'

                                        });

                              }



                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.post(

          '/api/owner/bookings/:id/release',

          auth,

          roles('owner'),

          asyncHandler(async (req, res) => {

                    const bookingId = positiveId(req.params.id);



                    if (!bookingId) {

                              return res.status(400).json({

                                        error: 'Invalid booking ID.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: parking_sessions table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [bookings] = await connection.query(

                                        `SELECT ps.id, ps.entry_time

                                            FROM parking_sessions ps

                                            JOIN vehicles v ON v.id = ps.vehicle_id

                                            JOIN vehicle_owners o ON o.id = v.owner_id

                                            WHERE ps.id = ?

                                            AND o.user_id = ?

                                            AND ps.status = 'active'

                                            FOR UPDATE`,

                                        [bookingId, req.user.id]

                              );



                              if (!bookings.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Your active booking was not found.'

                                        });

                              }



            // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [[durationRow]] = await connection.query(

                                        `SELECT GREATEST(

                                                  0,

                                                  TIMESTAMPDIFF(MINUTE, ?, NOW())

                                            ) AS minutes`,

                                        [bookings[0].entry_time]

                              );



                              const minutes = Number(durationRow.minutes || 0);



            // SQL explanation: parking_sessions table-er existing record condition onujayi update kore.
                              await connection.query(

                                        `UPDATE parking_sessions

                                            SET exit_time = NOW(),

                                                      duration_minutes = ?,

                                                      fee = 0.00,

                                                      status = 'completed'

                                            WHERE id = ?`,

                                        [minutes, bookingId]

                              );



                              await connection.commit();



                              res.json({

                                        success: true,

                                        message: 'Parking slot successfully released.',

                                        duration_minutes: minutes

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);

                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.get('/api/sessions', auth, asyncHandler(async (req, res) => {

          let query = `

                    SELECT

                              ps.id,

                              v.plate_number,

                              v.vehicle_type,

                              s.slot_code,

                              z.name AS zone,

                              ps.entry_time,

                              ps.exit_time,

                              ps.duration_minutes,

                              ps.fee,

                              ps.status

                    FROM parking_sessions ps

                    JOIN vehicles v ON v.id = ps.vehicle_id

                    JOIN parking_slots s ON s.id = ps.slot_id

                    JOIN parking_zones z ON z.id = s.zone_id

          `;



          const params = [];



          if (req.user.role === 'owner') {

                    query += `

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                    `;



                    params.push(req.user.id);

          }



          query += ' ORDER BY ps.id DESC LIMIT 100';



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [rows] = await db.query(query, params);



          res.json(rows);

}));





app.get('/api/payments', auth, asyncHandler(async (req, res) => {

          let query = `

                    SELECT

                              p.id,

                              p.amount,

                              p.method,

                              p.status,

                              p.paid_at,

                              v.plate_number,

                              ps.id AS session_id

                    FROM payments p

                    JOIN parking_sessions ps ON ps.id = p.session_id

                    JOIN vehicles v ON v.id = ps.vehicle_id

          `;



          const params = [];



          if (req.user.role === 'owner') {

                    query += `

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                    `;



                    params.push(req.user.id);

          }



          query += ' ORDER BY p.id DESC LIMIT 100';



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [rows] = await db.query(query, params);



          res.json(rows);

}));





app.get('/api/violations', auth, asyncHandler(async (req, res) => {

          let query = `

                    SELECT

                              vi.id,

                              vi.description,

                              vi.fine_amount,

                              vi.status,

                              vi.recorded_at,

                              v.plate_number,

                              s.slot_code

                    FROM violations vi

                    JOIN vehicles v ON v.id = vi.vehicle_id

                    LEFT JOIN parking_slots s ON s.id = vi.slot_id

          `;



          const params = [];



          if (req.user.role === 'owner') {

                    query += `

                              JOIN vehicle_owners o ON o.id = v.owner_id

                              WHERE o.user_id = ?

                    `;



                    params.push(req.user.id);

          }



          query += ' ORDER BY vi.id DESC LIMIT 100';



    // SQL explanation: Ei dynamic SQL query role/user-er upor depend kore data read kore.
          const [rows] = await db.query(query, params);



          res.json(rows);

}));





app.post(

          '/api/violations',

          auth,

          roles('admin', 'guard'),

          asyncHandler(async (req, res) => {

                    const {

                              plate_number,

                              slot_id,

                              description,

                              fine_amount

                    } = req.body;



                    const plate = cleanPlate(plate_number);

                    const cleanDescription = String(description || '').trim();

                    const fine = Number(fine_amount || 0);



                    if (!plate || !cleanDescription) {

                              return res.status(400).json({

                                        error: 'Plate number and description are required.'

                              });

                    }



                    if (!Number.isFinite(fine) || fine < 0) {

                              return res.status(400).json({

                                        error: 'Enter a valid fine amount.'

                              });

                    }



        // SQL explanation: vehicles table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [vehicles] = await db.query(

                              'SELECT id FROM vehicles WHERE plate_number = ? LIMIT 1',

                              [plate]

                    );



                    if (!vehicles.length) {

                              return res.status(404).json({

                                        error: 'Vehicle not found.'

                              });

                    }



                    let slotId = null;



                    if (slot_id !== undefined && slot_id !== null && slot_id !== '') {

                              slotId = positiveId(slot_id);



                              if (!slotId) {

                                        return res.status(400).json({

                                                  error: 'Invalid parking slot.'

                                        });

                              }



            // SQL explanation: parking_slots table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [slots] = await db.query(

                                        'SELECT id FROM parking_slots WHERE id = ?',

                                        [slotId]

                              );



                              if (!slots.length) {

                                        return res.status(404).json({

                                                  error: 'Parking slot not found.'

                                        });

                              }

                    }



        // SQL explanation: violations table-e notun record insert kore.
                    await db.query(

                              `INSERT INTO violations

                                        (vehicle_id, slot_id, description, fine_amount, recorded_by)

                                  VALUES (?, ?, ?, ?, ?)`,

                              [

                                        vehicles[0].id,

                                        slotId,

                                        cleanDescription,

                                        fine,

                                        req.user.id

                              ]

                    );



                    res.status(201).json({

                              message: 'Violation recorded successfully.'

                    });

          })

);



app.patch(

          '/api/violations/:id/status',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

                    const violationId = positiveId(req.params.id);

                    const { status } = req.body;



                    if (!violationId) {

                              return res.status(400).json({

                                        error: 'Invalid violation ID.'

                              });

                    }



                    if (!['resolved', 'closed'].includes(status)) {

                              return res.status(400).json({

                                        error: 'Status must be resolved or closed.'

                              });

                    }



                    const connection = await db.getConnection();



                    try {

                              await connection.beginTransaction();



            // SQL explanation: violations table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                              const [violations] = await connection.query(

                                        `SELECT id, status

                                            FROM violations

                                            WHERE id = ?

                                            FOR UPDATE`,

                                        [violationId]

                              );



                              if (!violations.length) {

                                        await connection.rollback();



                                        return res.status(404).json({

                                                  error: 'Violation not found.'

                                        });

                              }



                              const currentStatus = violations[0].status;



                              if (currentStatus === 'closed') {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This violation is already closed.'

                                        });

                              }



                              if (

                                        currentStatus === 'resolved' &&

                                        status === 'resolved'

                              ) {

                                        await connection.rollback();



                                        return res.status(409).json({

                                                  error: 'This violation is already resolved.'

                                        });

                              }



            // SQL explanation: violations table-er existing record condition onujayi update kore.
                              await connection.query(

                                        `UPDATE violations

                                            SET status = ?

                                            WHERE id = ?`,

                                        [status, violationId]

                              );



                              await connection.commit();



                              res.json({

                                        success: true,

                                        message: `Violation ${status} successfully.`,

                                        status

                              });



                    } catch (error) {

                              await rollbackQuietly(connection);

                              throw error;



                    } finally {

                              connection.release();

                    }

          })

);





app.get(

          '/api/reports',

          auth,

          roles('admin'),

          asyncHandler(async (req, res) => {

        // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [daily] = await db.query(

                              `SELECT

                                        DATE(paid_at) AS day,

                                        COALESCE(SUM(amount), 0) AS revenue,

                                        COUNT(*) AS payments

                                  FROM payments

                                  WHERE status = 'paid'

                                  AND paid_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)

                                  GROUP BY DATE(paid_at)

                                  ORDER BY day`

                    );



        // SQL explanation: database table theke proyojonio data read kore; WHERE/JOIN diye record filter ba related table connect kore.
                    const [zones] = await db.query(

                              `SELECT

                                        z.name,

                                        COUNT(ps.id) AS sessions,

                                        COALESCE(SUM(ps.fee), 0) AS revenue

                                  FROM parking_zones z

                                  LEFT JOIN parking_slots s ON s.zone_id = z.id

                                  LEFT JOIN parking_sessions ps

                                        ON ps.slot_id = s.id

                                        AND ps.status = 'completed'

                                  GROUP BY z.id, z.name

                                  ORDER BY revenue DESC`

                    );



                    res.json({

                              daily,

                              zones

                    });

          })

);





app.use('/api', (req, res) => {

          res.status(404).json({

                    error: 'API route not found.'

          });

});







app.get(/.*/, (req, res, next) => {

          if (req.path.startsWith('/api/')) {

                    return next();

          }



          res.sendFile(

                    path.join(__dirname, '..', 'public', 'index.html')

          );

});





app.use((error, req, res, next) => {

          console.error('Server error:', error);



          if (res.headersSent) {

                    return next(error);

          }



          res.status(500).json({

                    error: 'Internal server error.'

          });

});

app.listen(PORT, () => {

          console.log(`ParkNest running at http://localhost:${PORT}`);

});
Context window full
Start a new chat with an automatic summary of this conversation, or upgrade to continue here with more context available in every chat.




