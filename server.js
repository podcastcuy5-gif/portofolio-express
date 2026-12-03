const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Gunakan path.join(__dirname, ...) agar Vercel selalu menemukan folder views & public
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

// Penyimpanan sementara untuk Rate Limiting (Anti-Spam berdasarkan IP)
const riwayatKirimIP = new Map();

// Data Lengkap Portofolio David
const dataPortofolio = {
  namaLengkap: 'David Victoryous Manullang',
  namaTampilan: 'David',
  role: 'Informatics Engineering Student | Software Developer & Web Developer Enthusiast',
  tentang: 'Saya adalah mahasiswa Teknik Informatika yang memiliki ketertarikan pada pengembangan perangkat lunak, khususnya web development dan application development. Saya senang mempelajari cara kerja teknologi dari dasar, membangun aplikasi, serta menyelesaikan permasalahan melalui pemrograman. Saat ini saya terus mengembangkan kemampuan dalam Java, Python, JavaScript, backend development, dan teknologi lainnya.',
  skills: {
    'Programming Languages': ['Java', 'Python', 'JavaScript', 'Kotlin'],
    'Web Development': ['HTML', 'CSS', 'Node.js', 'Express.js'],
    'Database': ['MySQL', 'SQLite'],
    'Tools & Environment': ['Git', 'Visual Studio Code', 'NetBeans IDE', 'Android Studio', 'Jetpack Compose'],
    'Additional Skills': ['Adobe Photoshop', 'Basic Linux', 'Fundamentals of Cybersecurity']
  },
  proyek: [
    {
      judul: 'LaporWarga — Community Reporting Website',
      status: 'In Development',
      tipeStatus: 'dev',
      tech: ['JavaScript', 'Node.js', 'Express.js', 'MySQL', 'HTML', 'CSS'],
      deskripsi: 'Website untuk membantu masyarakat menyampaikan laporan dan memudahkan administrator mengelola laporan melalui dashboard. Proyek ini mencakup autentikasi pengguna, pengelolaan laporan, session management, dan dashboard administrator.'
    },
    {
      judul: 'QuizKita — Android Learning Application',
      status: 'In Development',
      tipeStatus: 'dev',
      tech: ['Kotlin', 'Jetpack Compose', 'Android Studio', 'SharedPreferences'],
      deskripsi: 'Aplikasi Android untuk membuat, menyimpan, dan mengerjakan kuis pembelajaran. Proyek ini dikembangkan dengan Jetpack Compose dan memiliki fitur pembuatan kuis, kategori, pencarian, serta penyimpanan kuis secara lokal.'
    },
    {
      judul: 'Chad — Discord Bot',
      status: 'In Development',
      tipeStatus: 'dev',
      tech: ['Python', 'discord.py', 'SQLite', 'Docker', 'Linux'],
      deskripsi: 'Proyek pengembangan Discord bot yang dirancang untuk menyediakan berbagai fitur interaktif bagi anggota server. Pengembangan saat ini berfokus pada Profile System dan integrasi database SQLite.'
    },
    {
      judul: 'DVL — David Language',
      status: 'Experimental',
      tipeStatus: 'exp',
      tech: ['Python', 'Compiler Design', 'Lexer & Parser', 'AST', 'Interpreter'],
      deskripsi: 'Proyek eksperimental untuk mengembangkan bahasa pemrograman buatan sendiri bernama David Language. Pengembangan mencakup lexer, parser, abstract syntax tree, semantic checking, type checking, dan interpreter.'
    }
  ],
  kontak: {
    linkedinNama: 'David Victoryous M',
    linkedinUrl: 'https://www.linkedin.com/in/david-victoryous-261a89388/',
    githubUrl: 'https://github.com/podcastcuy5-gif',
    email: 'podcastcuy5@gmail.com'
  }
};

// Route Halaman Utama (GET)
app.get('/', (req, res) => {
  res.render('index', { 
    data: dataPortofolio, 
    statusPesan: null 
  });
});

// Route Pemrosesan Formulir Kontak (POST) + Validasi & Anti-Spam
app.post('/kirim-pesan', (req, res) => {
  const { nama, email, pesan, website_jebakan } = req.body;
  const ipPengirim = req.ip || req.headers['x-forwarded-for'] || 'unknown';

  // 1. Perlindungan Anti-Spam Lapis 1: Honeypot Field
  if (website_jebakan && website_jebakan.trim() !== '') {
    return res.render('index', {
      data: dataPortofolio,
      statusPesan: { tipe: 'sukses', teks: 'Pesan berhasil dikirim! Terima kasih.' }
    });
  }

  // 2. Perlindungan Anti-Spam Lapis 2: Rate Limiting
  const waktuSekarang = Date.now();
  const batasWaktu = 10 * 60 * 1000;
  const catatanIP = riwayatKirimIP.get(ipPengirim) || [];
  const kirimTerbaru = catatanIP.filter(waktu => waktuSekarang - waktu < batasWaktu);

  if (kirimTerbaru.length >= 3) {
    return res.render('index', {
      data: dataPortofolio,
      statusPesan: { tipe: 'error', teks: 'Terlalu banyak pengiriman pesan. Silakan coba lagi dalam 10 menit.' }
    });
  }

  // 3. Validasi Input Sisi Server
  const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!nama || nama.trim().length < 2) {
    return res.render('index', {
      data: dataPortofolio,
      statusPesan: { tipe: 'error', teks: 'Nama wajib diisi minimal 2 karakter.' }
    });
  }
  if (!email || !regexEmail.test(email.trim())) {
    return res.render('index', {
      data: dataPortofolio,
      statusPesan: { tipe: 'error', teks: 'Format alamat email tidak valid.' }
    });
  }
  if (!pesan || pesan.trim().length < 10) {
    return res.render('index', {
      data: dataPortofolio,
      statusPesan: { tipe: 'error', teks: 'Pesan terlalu singkat (minimal 10 karakter).' }
    });
  }

  // 4. Simpan Pesan (Gunakan /tmp saat di Vercel karena folder root bersifat read-only)
  const pesanBaru = {
    waktu: new Date().toISOString(),
    nama: nama.trim(),
    email: email.trim(),
    pesan: pesan.trim()
  };

  try {
    const folderSimpan = process.env.VERCEL ? '/tmp' : __dirname;
    const filePesan = path.join(folderSimpan, 'pesan-masuk.json');
    let daftarPesan = [];
    if (fs.existsSync(filePesan)) {
      daftarPesan = JSON.parse(fs.readFileSync(filePesan, 'utf8'));
    }
    daftarPesan.push(pesanBaru);
    fs.writeFileSync(filePesan, JSON.stringify(daftarPesan, null, 2));
  } catch (err) {
    console.log('Info log pesan:', pesanBaru);
  }

  kirimTerbaru.push(waktuSekarang);
  riwayatKirimIP.set(ipPengirim, kirimTerbaru);

  res.render('index', {
    data: dataPortofolio,
    statusPesan: { tipe: 'sukses', teks: `Terima kasih ${nama.trim()}, pesan Anda telah diterima!` }
  });
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Server portofolio David berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
