require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();

app.use(cors());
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
    console.error("Terjadi error pada database:", error);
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
    // nyari user dari email di db
    const queryUser = 'SELECT * FROM users WHERE email = $1';
    const hasilUser = await pool.query(queryUser, [email]);

    // Peringatan 1: Email gaada
    if (hasilUser.rows.length === 0) {
      return res.status(400).json({ message: "Email tidak terdaftar." });
    }

    const user = hasilUser.rows[0];

    // Peringatan 2: Password salah
    if (user.password !== password) {
      return res.status(400).json({ message: "Password salah!" });
    }

    // Login Sukses
    res.status(200).json({
      message: "Login berhasil!",
      user: {
        id: user.id,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Error login database:", error);
    res.status(500).json({ message: "Terjadi kesalahan pada server database." });
  }
});

// ==========================================
// PEMBUKUAN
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
      RETURNING *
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
        return res.status(400).json({ message: "Gagal: Akun tersebut sudah terdaftar di database." });
      }
      if (error.constraint === 'pembukuan_ref_key') {
        return res.status(400).json({ message: "Gagal: Kode REF tersebut sudah pernah digunakan." });
      }
    }

    res.status(500).json({ message: `Gagal simpan: ${error.message}` });
  }
});

app.get('/api/pembukuan', async (req, res) => {
  try {
    const queryAmbil = 'SELECT * FROM public.pembukuan ORDER BY id DESC';
    const hasil = await pool.query(queryAmbil);
    res.status(200).json(hasil.rows);
  } catch (error) {
    console.error("Error ambil data pembukuan:", error);
    res.status(500).json({ message: "Terjadi kesalahan pada server." });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server backend berjalan aktif di http://localhost:${PORT}`);
});