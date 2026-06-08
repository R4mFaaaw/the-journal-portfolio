const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();

// ✨ Dinamis Port: Pakai port dari server production, kalau ga ada baru pakai 3000
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ✨ PERBAIKAN: Menyajikan file statis HTML dari root directory secara aman
app.use(express.static(path.join(__dirname, '..')));

// ✅ SUDAH BENAR: Menyajikan folder uploads untuk gambar cover
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Konfigurasi Penyimpanan Gambar Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'uploads');
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '_' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// 🔄 JALUR 1: Ambil semua artikel LANGSUNG DARI POSTGRESQL via Prisma
// 🔍 JALUR BARU: Ambil SATU artikel spesifik berdasarkan ID
// 1. RUTE UNTUK HALAMAN UTAMA (Ambil SEMUA artikel)
// Jalur ini yang dipanggil oleh index.html
app.get('/api/articles', async (req, res) => {
    try {
        const articles = await prisma.article.findMany({
            orderBy: {
                id: 'desc' // Supaya artikel terbaru muncul di paling atas
            }
        });
        res.json(articles); // Mengirimkan Array berisi semua artikel
    } catch (error) {
        console.error('Error fetching all articles:', error);
        res.status(500).json({ error: 'Gagal mengambil data dari database' });
    }
});

// 2. RUTE UNTUK HALAMAN DETAIL (Ambil SATU artikel berdasarkan ID)
// Jalur ini yang kamu kirim tadi, dipanggil oleh detail.html
app.get('/api/articles/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const article = await prisma.article.findUnique({
            where: { id: parseInt(id) }
        });

        if (!article) {
            return res.status(404).json({ error: 'Artikel tidak ditemukan!' });
        }

        res.json(article);
    } catch (error) {
        console.error('Error fetching detail article:', error);
        res.status(500).json({ error: 'Gagal memuat detail artikel' });
    }
});

// 🔄 JALUR 2: Simpan artikel baru + gambar LANGSUNG KE POSTGRESQL via Prisma
app.post('/api/articles', upload.single('image'), async (req, res) => {
    try {
        const { title, content, category } = req.body; 
        
        // ✨ JIKA FOTO TIDAK DIUNGGAH, BERI PATH KOSONG ATAU GAMBAR DEFAULT
        const imageUrl = req.file ? `/uploads/${req.file.filename}` : ''; 
        // Atau pakai placeholder: const imageUrl = req.file ? `/uploads/${req.file.filename}` : '/uploads/default-placeholder.png';

        const formattedDate = new Date().toLocaleDateString('id-ID', { 
            day: 'numeric', 
            month: 'long', 
            year: 'numeric' 
        });

        const newArticle = await prisma.article.create({
            data: {
                title: title,
                content: content, // Ini nanti akan menampung teks HTML dari Quill Editor
                image: imageUrl,  // Sekarang aman meskipun kosong
                date: formattedDate,
                category: category || "General"
            }
        });

        res.json({ message: "Artikel berhasil disimpan!", data: newArticle });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Gagal menyimpan artikel' });
    }
});

// 🔄 JALUR 3: UPDATE (Mengubah isi artikel berdasarkan ID)
app.put('/api/articles/:id', upload.single('image'), async (req, res) => {
    try {
        const { id } = req.params;
        const { title, content } = req.body;
        
        // Cari data artikel lama untuk mengecek apakah datanya ada
        const oldArticle = await prisma.article.findUnique({
            where: { id: parseInt(id) }
        });

        if (!oldArticle) {
            return res.status(404).json({ error: 'Artikel tidak ditemukan!' });
        }

        // Jika ada gambar baru yang diunggah, pakai yang baru. Jika tidak, tetap pakai gambar lama.
        const imageUrl = req.file ? `/uploads/${req.file.filename}` : oldArticle.image;

        const updatedArticle = await prisma.article.update({
            where: { id: parseInt(id) },
            data: {
                title: title,
                content: content,
                image: imageUrl
            }
        });

        res.json({ message: 'Artikel berhasil diperbarui di PostgreSQL!', data: updatedArticle });
    } catch (error) {
        console.error('Error updating article:', error);
        res.status(500).json({ error: 'Gagal memperbarui artikel' });
    }
});

// 🔄 JALUR 4: DELETE (Menghapus artikel berdasarkan ID)
app.delete('/api/articles/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Proses hapus data di PostgreSQL menggunakan id yang dikirim dari frontend
        await prisma.article.delete({
            where: { id: parseInt(id) }
        });

        res.json({ message: 'Artikel berhasil dihapus secara permanen dari PostgreSQL!' });
    } catch (error) {
        console.error('Error deleting article:', error);
        // Jika id tidak ditemukan di database, Prisma akan melempar error
        res.status(500).json({ error: 'Gagal menghapus artikel. ID mungkin tidak ditemukan.' });
    }
});

// Menjalankan server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));