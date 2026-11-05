@echo off
title VIGO STORE - 24/7 WhatsApp AI Bot
color 0A
:loop
cls
echo ========================================================
echo       VIGO STORE - 24/7 WHATSAPP AI BOT ENGINE
echo ========================================================
echo.
echo [INFO] Starting WhatsApp AI Bot Gateway...
echo [INFO] Access Web Linking & Pairing Code at: http://localhost:3001
echo.
node scripts/whatsapp-web-bridge.mjs
echo.
echo [WARNING] Bot disconnected or crashed. Restarting in 5 seconds...
timeout /t 5
goto loop
