@echo off
title TOEFL ITP Prep Studio - Yuda Fuji Hermansyah
cd /d "%~dp0"
echo ============================================================
echo   TOEFL ITP PREP STUDIO - YUDA FUJI HERMANSYAH
echo   Menjalankan server lokal agar embed YouTube berjalan lancar
echo ============================================================
echo.
echo Membuka browser di http://localhost:8080 ...
start "" http://localhost:8080
python -m http.server 8080
pause
