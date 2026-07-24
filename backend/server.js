require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();

// Konfigurasi CORS agar mendukung method PUT & DELETE
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json());

// ==========================================
// SIGN UP / DAFTAR AKUN
// ==========================================
app.post('/api/signup', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email dan password wajib diisi." });
  }

  try {
    const queryCek = 'SELECT * FROM users WHERE email = $1';
    const hasilCek = await pool.query(queryCek, [email]);

    if (hasilCek.rows.length > 0) {
      return res.status(400).json({ message: "Email sudah terdaftar. Gunakan email lain." });
    }

    const querySimpan = 'INSERT INTO users (email, password) VALUES ($1, $2) RETURNING id, email';
    const userBaru = await pool.query(querySimpan, [email, password]);

    res.status(201).json({
      message: "Akun sukses didaftarkan!",
      user: userBaru.rows[0]
    });

  } catch (error) {
    console.error("Terjadi error pada server:", error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
});

// ==========================================
// LOG IN
// ==========================================
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email dan password wajib diisi." });
  }

  try {
    const queryUser = 'SELECT * FROM users WHERE email = $1';
    const hasilUser = await pool.query(queryUser, [email]);

    if (hasilUser.rows.length === 0) {
      return res.status(400).json({ message: "Email tidak terdaftar." });
    }

    const user = hasilUser.rows[0];

    if (user.password !== password) {
      return res.status(400).json({ message: "Password salah!" });
    }

    res.status(200).json({
      message: "Login berhasil!",
      user: {
        id: user.id,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Error login database:", error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
});

// ==========================================
// PEMBUKUAN - CREATE (POST)
// ==========================================
app.post('/api/pembukuan', async (req, res) => {
  const { akun, ref, debit, kredit } = req.body;

  if (!akun || !ref) {
    return res.status(400).json({ message: "Kolom akun dan ref wajib diisi." });
  }

  try {
    const nilaiDebit = debit && debit !== "" ? parseFloat(debit) : 0;
    const nilaiKredit = kredit && kredit !== "" ? parseFloat(kredit) : 0;

    const querySimpan = `
      INSERT INTO public.pembukuan (email, ref, debit, kredit, tanggal) 
      VALUES ($1, $2, $3, $4, CURRENT_DATE) 
      RETURNING *, email AS akun
    `;

    const values = [
      String(akun),
      String(ref),
      nilaiDebit,
      nilaiKredit
    ];

    const dataBaru = await pool.query(querySimpan, values);

    res.status(201).json({
      message: "Data pembukuan berhasil disimpan!",
      data: dataBaru.rows[0]
    });
  } catch (error) {
    console.error("DETAIL ERROR POSTGRESQL:", error.message);

    if (error.code === '23505') {
      if (error.constraint === 'pembukuan_email_key') {
        return res.status(400).json({ message: "Gagal: Akun tersebut sudah terdaftar." });
      }
      if (error.constraint === 'pembukuan_ref_key') {
        return res.status(400).json({ message: "Gagal: Kode REF tersebut sudah pernah digunakan." });
      }
    }

    res.status(500).json({ message: `Gagal simpan: ${error.message}` });
  }
});

// ==========================================
// PEMBUKUAN - READ (GET)
// ==========================================
app.get('/api/pembukuan', async (req, res) => {
  try {
    // Aliaskan kolom email sebagai 'akun' agar selaras di Frontend
    const queryAmbil = 'SELECT id, email AS akun, ref, debit, kredit, tanggal FROM public.pembukuan ORDER BY id DESC';
    const hasil = await pool.query(queryAmbil);
    res.status(200).json(hasil.rows);
  } catch (error) {
    console.error("Error ambil data pembukuan:", error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
});

// ==========================================
// PEMBUKUAN - UPDATE (PUT)
// ==========================================
app.put('/api/pembukuan/:id', async (req, res) => {
  const { id } = req.params;
  const { akun, ref, debit, kredit } = req.body;

  if (!akun || !ref) {
    return res.status(400).json({ message: "Kolom akun dan ref wajib diisi." });
  }

  try {
    const nilaiDebit = debit && debit !== "" ? parseFloat(debit) : 0;
    const nilaiKredit = kredit && kredit !== "" ? parseFloat(kredit) : 0;

    const queryUpdate = `
      UPDATE public.pembukuan 
      SET email = $1, ref = $2, debit = $3, kredit = $4 
      WHERE id = $5 
      RETURNING *, email AS akun
    `;

    const values = [
      String(akun),
      String(ref),
      nilaiDebit,
      nilaiKredit,
      id
    ];

    const hasilUpdate = await pool.query(queryUpdate, values);

    if (hasilUpdate.rows.length === 0) {
      return res.status(404).json({ message: "Data pembukuan tidak ditemukan." });
    }

    res.status(200).json({
      message: "Data pembukuan berhasil diperbarui!",
      data: hasilUpdate.rows[0]
    });
  } catch (error) {
    console.error("DETAIL ERROR UPDATE POSTGRESQL:", error.message);

    if (error.code === '23505') {
      if (error.constraint === 'pembukuan_ref_key') {
        return res.status(400).json({ message: "Gagal: Kode REF tersebut sudah pernah digunakan oleh data lain." });
      }
    }

    res.status(500).json({ message: `Gagal memperbarui data: ${error.message}` });
  }
});

const PORT = process.env.PORT || 6767;
app.listen(PORT, () => {
  console.log(`Server backend berjalan aktif di http://localhost:${PORT}`);
});